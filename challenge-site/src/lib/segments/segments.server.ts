import { publicName } from '@/lib/public-name';
import 'server-only';
import { readSession } from '@/lib/auth-session';
import { isEmailAdmin } from '@/lib/dp-admin-auth';
import { getGovHubProxyBaseUrl } from '@/lib/web3auth-config';
import { SEGMENT_GROUP, type SegmentDeps, type Viewer } from '@/lib/segments/segments-core';
import { BOOK_CLUB } from '@/data/book-club';

/**
 * Gov Hub calls and sign-in for "Lead a segment" (segments-core.ts). Gov Hub holds the data (/api/v1/segments/dp/);
 * this server sends METAWEB_GOVHUB_INTERNAL_SECRET with the signed-in person's email. Hosts are DP admins.
 */
const BASE = () => `${getGovHubProxyBaseUrl()}/api/v1/segments/${SEGMENT_GROUP}`;

function headers(): Record<string, string> {
  const secret = String(process.env.METAWEB_GOVHUB_INTERNAL_SECRET || '').trim();
  return { 'Content-Type': 'application/json', ...(secret ? { 'X-Metaweb-Govhub-Secret': secret } : {}) };
}

async function call(path: string, init?: RequestInit): Promise<{ status: number; body: unknown }> {
  try {
    const res = await fetch(`${BASE()}${path}`, { ...init, headers: headers(), cache: 'no-store', signal: AbortSignal.timeout(10000) });
    const body = await res.json().catch(() => ({ ok: false, error: 'bad_gateway' }));
    return { status: res.status, body };
  } catch {
    return { status: 502, body: { ok: false, error: 'govhub_unreachable' } };
  }
}

async function viewer(): Promise<Viewer> {
  const s = await readSession();
  if (!s?.userId) return null;
  const email = s.email?.trim().toLowerCase() || null;
  const name = publicName([s.displayName, s.username]);
  return { email, name, host: email ? await isEmailAdmin(email).catch(() => false) : false };
}

export const segmentDeps: SegmentDeps = {
  viewer,
  day: (date, email, admin) => {
    const q = new URLSearchParams();
    if (email) q.set('email', email);
    if (admin) q.set('admin', '1');
    return call(`/${date}/?${q}`);
  },
  range: (from, to, email) => {
    const q = new URLSearchParams({ from, to });
    if (email) q.set('email', email);
    return call(`/?${q}`);
  },
  act: (date, key, body) => call(`/${date}/${key}/`, { method: 'POST', body: JSON.stringify(body) }),
  scheduledDetail: (date, key) =>
    key === 'book_club' ? ((BOOK_CLUB.meetings as { id: string; chapter: string }[]).find((m) => m.id === date)?.chapter ?? null) : null,
  notifyHost: async (n) => {
    // Host notices and co-lead reminders go out from box2 (Zoho), which reads Gov Hub; this log is the fallback.
    console.warn(`[segments] ${n.name} stepped back from ${n.key} on ${n.date}${n.late ? ' (late)' : ''}${n.uncovered ? ' (no co-lead left)' : ''}`);
  },
};

/** What the prep kit needs for one date: the subject from the session plan, learning pads, the last session, the reading. */
export async function prepInputsFor(dates: readonly string[]): Promise<Record<string, import('@/lib/segments/segments-core').PrepInput>> {
  const [{ listSessionPlan }, planSeed, { learningPadHref }, { listLearningPads }, { BOOK_CLUB, BOOK_CLUB_PATH }, { DP_ROUNDUP_EVENTS }, { DP_BOOK_ORIGIN }, core] = await Promise.all([
    import('@/lib/sessions/session-plan-store.server'),
    import('@/data/session-plan.json'),
    import('@/data/learning-pads'),
    import('@/lib/pads/site-pads.server'),
    import('@/data/book-club'),
    import('@/lib/dp-roundups'),
    import('@/lib/govhub'),
    import('@/lib/segments/segments-core'),
  ]);
  const rows = (await listSessionPlan().catch(() => null)) ?? (planSeed.default as { sessions?: { date: string; subject: string; status: string; notes?: string }[] }).sessions?.map((s) => ({ ...s, notes: s.notes ?? null })) ?? [];
  const learningPads = await listLearningPads();
  const out: Record<string, import('@/lib/segments/segments-core').PrepInput> = {};
  for (const date of dates) {
    const plan = rows.find((r) => r.date === date);
    const prevDate = core.addDays(date, -7);
    const prev = DP_ROUNDUP_EVENTS.find((e) => e.date === prevDate) as { date: string; pageHref?: string } | undefined;
    const club = (BOOK_CLUB.meetings as { id: string; chapter: string }[]).find((m) => m.id === date);
    out[date] = {
      date,
      subject: plan?.subject ?? null,
      subjectNotes: plan ? `${plan.status === 'confirmed' ? 'Confirmed' : 'Not confirmed yet'}${plan.notes ? `. ${plan.notes}` : ''}` : null,
      learningPads: learningPads.filter((p) => p.forSessions?.includes(date)).map((p) => ({ title: p.title, href: learningPadHref(p.slug) })),
      previousSession: { date: prevDate, href: prev?.pageHref ?? null },
      bookClub: club ? { chapter: club.chapter, href: `${BOOK_CLUB_PATH}?m=${club.id}` } : null,
      bookContentsHref: `${DP_BOOK_ORIGIN}/viewer/contents`,
    };
  }
  return out;
}
