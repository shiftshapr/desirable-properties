/**
 * Lead a segment of a Monday session (Daveed, 15 Dec 2026; mockup https://claude.ai/artifact/KNBjKHETrDa3ZS9y33nnZU).
 * Each session has a host for the whole meeting (one seat, an admin approves) and three segments in deck order:
 * meta-layer opening, ballot results and listening, book club chapter. Each segment takes 1 to 3 co-leads (no single
 * lead). Every part is open, gated (an admin approves) or filled; admins can also place anyone in any open seat. The data
 * lives in Gov Hub (interface-gov-hub docs/EVENT-SEGMENTS.md, /api/v1/segments/dp/); this site's server calls it
 * with the internal secret and the signed-in person's email. Pure code here (tests: scripts/segments.test.mjs);
 * the Gov Hub calls and sign-in are in segments.server.ts.
 */

export type SegmentStatus = 'open' | 'gated' | 'filled';
export type Chip = 'all_led' | 'open' | 'gated' | 'past' | 'not_open';

export type SegmentClaimAdmin = { id: number; name: string; email: string; state: string; note: string | null; created_at: string };

export type SegmentView = {
  key: string;
  label: string;
  minutes: number;
  blurb: string | null;
  /** 'meeting': the host seat, for the whole session (Daveed, 15 Dec 2026). */
  span: 'meeting' | 'segment';
  /** Run-of-show part. Only 'segment' takes sign-ups; the others are run by `run_by` (Deepi). */
  kind: 'opening' | 'segment' | 'closing' | 'linger';
  run_by: string | null;
  starts_at: string;
  status: SegmentStatus;
  base_status: SegmentStatus;
  auto_filled: boolean;
  gate: 'host' | null;
  seats: number;
  free: number;
  co_leads: { name: string }[];
  requests: number;
  waitlist: number;
  detail_label: string | null;
  detail: string | null;
  /** 'schedule' when the detail came from the book club schedule rather than a co-lead. */
  detail_source?: 'schedule';
  note: string | null;
  can_sign_up: boolean;
  me: { id: number; state: 'confirmed' | 'requested' | 'waitlist' | 'declined' } | null;
  claims?: SegmentClaimAdmin[];
};

export type DayView = {
  group: string;
  date: string;
  title: string;
  phase: 'open' | 'past' | 'not_open';
  starts_at: string;
  ends_at: string;
  step_back_until: string;
  segments: SegmentView[];
  summary: { led: number; total: number; open: number; gated: number; chip: Chip };
};

export const SEGMENT_GROUP = 'dp';

export const STATUS_LABEL: Record<SegmentStatus, string> = { open: 'Open', gated: 'Gated', filled: 'Filled' };

/** Chip text for a calendar day or a date picker. */
export function chipLabel(s: DayView['summary']): string {
  switch (s.chip) {
    case 'all_led':
      return `${s.total}/${s.total} led`;
    case 'open':
      return `${s.open} open`;
    case 'gated':
      return 'Gated';
    case 'past':
      return 'Held';
    default:
      return 'Not open yet';
  }
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const WRITE_ACTIONS = ['sign_up', 'withdraw', 'set_detail'] as const;
const HOST_ACTIONS = ['approve', 'decline', 'assign', 'remove', 'set'] as const;
export type SegmentAction = (typeof WRITE_ACTIONS)[number] | (typeof HOST_ACTIONS)[number];

export type Viewer = { email: string | null; name: string; host: boolean } | null;

export type SegmentDeps = {
  viewer: () => Promise<Viewer>;
  /** GET Gov Hub /api/v1/segments/dp/<date>/ with email/admin when given. */
  day: (date: string, email: string | null, admin: boolean) => Promise<{ status: number; body: unknown }>;
  /** GET Gov Hub /api/v1/segments/dp/?from&to (public view). */
  range: (from: string, to: string, email: string | null) => Promise<{ status: number; body: unknown }>;
  /** POST Gov Hub /api/v1/segments/dp/<date>/<key>/. */
  act: (date: string, key: string, body: Record<string, unknown>) => Promise<{ status: number; body: unknown }>;
  /** The scheduled book club chapter for a date (book-club.ts), shown until the co-leads name one (Daveed, 21 Dec 2026). */
  scheduledDetail?: (date: string, key: string) => string | null;
  /** Tell the host when a co-lead steps back late or a segment is left with no co-lead. Best effort. */
  notifyHost?: (info: { date: string; key: string; name: string; late: boolean; uncovered: boolean }) => Promise<void>;
};

/**
 * Fills an empty segment detail (the book club chapter) from the schedule, so the page, the calendar and the run of
 * show name this week's reading even before a co-lead types one. Marks it detail_source 'schedule'.
 */
export function withScheduledDetails<T>(body: T, scheduled: SegmentDeps['scheduledDetail']): T {
  if (!scheduled || !body || typeof body !== 'object') return body;
  const fill = (day: { date?: string; segments?: { key: string; detail_label?: string | null; detail?: string | null; detail_source?: string }[] } | undefined) => {
    if (!day?.date || !Array.isArray(day.segments)) return;
    for (const s of day.segments) {
      if (!s.detail_label || s.detail) continue;
      const d = scheduled(day.date, s.key);
      if (d) { s.detail = d; s.detail_source = 'schedule'; }
    }
  };
  const b = body as { day?: Parameters<typeof fill>[0]; days?: Parameters<typeof fill>[0][] };
  fill(b.day);
  for (const d of b.days ?? []) fill(d);
  return body;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

function viewerOut(v: Viewer) {
  return v ? { signedIn: true, name: v.name, host: v.host, hasEmail: Boolean(v.email) } : { signedIn: false, name: null, host: false, hasEmail: false };
}

export async function handleSegmentsRange(request: Request, deps: SegmentDeps): Promise<Response> {
  const url = new URL(request.url);
  const from = url.searchParams.get('from') || '';
  const to = url.searchParams.get('to') || '';
  if (!DATE_RE.test(from) || !DATE_RE.test(to)) return json({ ok: false, error: 'bad_range' }, 400);
  const v = await deps.viewer().catch(() => null);
  const r = await deps.range(from, to, v?.email ?? null);
  return json({ ...(withScheduledDetails(r.body, deps.scheduledDetail) as object), viewer: viewerOut(v) }, r.status);
}

export async function handleSegmentsGet(date: string, deps: SegmentDeps): Promise<Response> {
  if (!DATE_RE.test(date)) return json({ ok: false, error: 'bad_date' }, 400);
  const v = await deps.viewer().catch(() => null);
  const r = await deps.day(date, v?.email ?? null, Boolean(v?.host));
  return json({ ...(withScheduledDetails(r.body, deps.scheduledDetail) as object), viewer: viewerOut(v) }, r.status);
}

export async function handleSegmentsPost(request: Request, date: string, deps: SegmentDeps): Promise<Response> {
  if (!DATE_RE.test(date)) return json({ ok: false, error: 'bad_date' }, 400);
  const v = await deps.viewer().catch(() => null);
  if (!v) return json({ ok: false, error: 'Sign in to sign up.' }, 401);
  if (!v.email) return json({ ok: false, error: 'Your account has no email address, so we cannot sign you up. Add one in your profile.' }, 400);
  let b: Record<string, unknown>;
  try {
    b = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'bad_request' }, 400);
  }
  const action = String(b.action || '') as SegmentAction;
  const key = String(b.segment || '');
  if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(key)) return json({ ok: false, error: 'bad_segment' }, 400);
  const isHostAction = (HOST_ACTIONS as readonly string[]).includes(action);
  if (!isHostAction && !(WRITE_ACTIONS as readonly string[]).includes(action)) return json({ ok: false, error: 'bad_action' }, 400);
  if (isHostAction && !v.host) return json({ ok: false, error: 'Only a host can do that.' }, 403);

  const body: Record<string, unknown> = { action };
  if (isHostAction) {
    Object.assign(body, { host: true, by: v.email });
    for (const k of ['claim_id', 'email', 'name', 'status', 'seats', 'note', 'detail']) if (k in b) body[k] = b[k];
  } else {
    // The person acts as themselves: the email and name come from their sign-in, never from the request.
    Object.assign(body, { email: v.email, name: v.name });
    if (action === 'sign_up' && typeof b.note === 'string') body.note = b.note.slice(0, 500);
    if (action === 'set_detail') body.detail = typeof b.detail === 'string' ? b.detail.slice(0, 300) : '';
  }
  const r = await deps.act(date, key, body);
  const out = r.body as { ok?: boolean; late?: boolean; uncovered?: boolean };
  if (action === 'withdraw' && out?.ok && (out.late || out.uncovered) && deps.notifyHost) {
    await deps.notifyHost({ date, key, name: v.name, late: Boolean(out.late), uncovered: Boolean(out.uncovered) }).catch(() => undefined);
  }
  if (out?.ok) {
    // Re-read so a host gets the admin view (claims with emails) back.
    const fresh = await deps.day(date, v.email, v.host);
    return json({ ...(withScheduledDetails(fresh.body, deps.scheduledDetail) as object), result: out, viewer: viewerOut(v) }, fresh.status);
  }
  return json({ ok: false, error: errorText((out as { error?: string })?.error) }, r.status);
}

const ERRORS: Record<string, string> = {
  already_signed_up: 'You have already signed up for this segment.',
  not_open_for_sign_up: 'Sign-ups for this date are not open.',
  not_an_event_date: 'There is no session on that date.',
  no_free_seat: 'Every seat is taken.',
  not_signed_up: 'You are not signed up for this segment.',
  co_leads_only: 'Only the co-leads of this segment can set that.',
  name_required: 'Your account needs a display name first.',
};

export function errorText(code: string | undefined): string {
  return (code && ERRORS[code]) || 'That did not work. Reload the page and try again.';
}

/** Mondays (the group's weekday) from `today` for `weeks` weeks, as YYYY-MM-DD. */
export function upcomingMondays(today: string, weeks = 8): string[] {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7));
  const out: string[] = [];
  for (let i = 0; i < weeks; i++) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 7);
  }
  return out;
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type PrepLink = { label: string; href: string; note?: string };
export type PrepKit = { segment: string; items: PrepLink[]; steps: { due: string; text: string }[] };

export type PrepInput = {
  date: string;
  subject: string | null;
  subjectNotes: string | null;
  learningPads: { title: string; href: string }[];
  previousSession: { date: string; href: string | null } | null;
  bookClub: { chapter: string; href: string } | null;
  bookContentsHref: string;
};

/**
 * What a co-lead gets for each segment once they are signed up: the links that help them prepare, and dated steps
 * (outline by the Thursday before, slides by the Sunday, run it Monday).
 */
export function prepKit(key: string, p: PrepInput): PrepKit {
  const thu = addDays(p.date, -4);
  const sun = addDays(p.date, -1);
  const steps = [
    { due: thu, text: key === 'host' ? 'Check every segment has a co-lead; place people in open seats if not.' : 'Share a short outline with your co-leads and the host.' },
    { due: sun, text: 'Your slides go into the Monday deck (the deck job builds it Sunday night).' },
    { due: p.date, text: key === 'host' ? 'Host the session: welcome people, keep the order, hand over between segments.' : 'Run your segment. Agree with your co-leads who speaks when.' },
  ];
  const items: PrepLink[] = [];
  if (key === 'host') {
    items.push({ label: 'The run of the session', href: '/lead', note: 'Who co-leads each segment, and when each starts.' });
    items.push({ label: 'Notes sent to this meeting', href: '/send-a-note', note: 'Hand them to the segment they belong to, or read them at the end.' });
    items.push({ label: 'Deck order', href: '/rules', note: 'Topic first, then ballot results, follow-ups, book club, next week, open floor.' });
    if (p.subject) items.push({ label: `Subject: ${p.subject}`, href: '/calendar' });
  } else if (key === 'opening') {
    items.push({ label: p.subject ? `Subject: ${p.subject}` : 'Subject: not confirmed yet', href: '/calendar', note: p.subjectNotes ?? 'The host confirms the subject in the session plan.' });
    for (const lp of p.learningPads) items.push({ label: `Learning pad: ${lp.title}`, href: lp.href, note: 'Lesson, video, check questions and a one-pager to build from.' });
    if (!p.learningPads.length) items.push({ label: 'Learning pads', href: '/pads/learn', note: 'No learning pad for this subject yet. Ask the host for a starter pad; see the bridges pad for the shape.' });
    items.push({ label: 'Search past sessions', href: '/calendar', note: 'Find what was said about the subject before, by speaker.' });
    items.push({ label: 'Deck order', href: '/rules', note: 'The topic section opens the deck: lead with one native visual of the core idea.' });
  } else if (key === 'ballot') {
    if (p.previousSession?.href) items.push({ label: `Ballot results from ${p.previousSession.date}`, href: p.previousSession.href, note: 'Final once voting closes the Sunday before.' });
    items.push({ label: 'Still to be decided', href: '/rules#still-to-decide', note: 'What the community has not settled yet.' });
    items.push({ label: 'Notes sent to this meeting', href: '/send-a-note', note: 'Read them aloud or post them in chat, as each sender chose.' });
    items.push({ label: 'Follow-ups', href: '/calendar', note: 'Only items that still need follow-up go on the slides.' });
  } else if (key === 'book_club') {
    if (p.bookClub) items.push({ label: `Reading: ${p.bookClub.chapter}`, href: p.bookClub.href });
    items.push({ label: 'Pick the chapter', href: p.bookContentsHref, note: 'From the book’s Contents. Name it on this page so the book club page shows it.' });
    items.push({ label: 'Book club page and prompts', href: '/pads/book-club' });
    items.push({ label: 'Learning pads', href: '/pads/learn', note: 'Use one for the chapter when it exists.' });
  }
  return { segment: key, items, steps };
}

/** Deepi's run of show (Deepi thread, 15 Dec 2026): what box1 reads to run the welcome, timekeeping and closing. */
export type RunOfShow = {
  date: string;
  starts_at: string;
  ends_at: string;
  host: { name: string } | null;
  segments: { id: string; title: string; kind: SegmentView['kind']; starts_at: string; minutes: number; run_by: string | null; leads: string[]; detail: string | null }[];
};

/** Turns a Gov Hub day into the run of show. Times are UTC ISO; leads are the names people signed up with. */
export function runOfShow(day: DayView): RunOfShow {
  const host = day.segments.find((s) => s.span === 'meeting');
  return {
    date: day.date,
    starts_at: day.starts_at,
    ends_at: day.ends_at,
    host: host?.co_leads[0] ? { name: host.co_leads[0].name } : null,
    segments: day.segments
      .filter((s) => s.span !== 'meeting')
      .map((s) => ({ id: s.key, title: s.label, kind: s.kind, starts_at: s.starts_at, minutes: s.minutes, run_by: s.run_by, leads: s.co_leads.map((c) => c.name), detail: s.detail })),
  };
}

export async function handleRunOfShow(date: string, deps: Pick<SegmentDeps, 'day' | 'scheduledDetail'>): Promise<Response> {
  if (!DATE_RE.test(date)) return json({ ok: false, error: 'bad_date' }, 400);
  const r = await deps.day(date, null, false);
  withScheduledDetails(r.body, deps.scheduledDetail);
  const b = r.body as { ok?: boolean; day?: DayView; error?: string };
  if (!b?.ok || !b.day) return json({ ok: false, error: b?.error || 'unavailable' }, r.status === 200 ? 502 : r.status);
  return json({ ok: true, ...runOfShow(b.day) });
}
