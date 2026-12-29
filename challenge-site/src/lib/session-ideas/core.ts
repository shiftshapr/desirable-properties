/**
 * Ideas from a listening session, and what happens next (Daveed, 28 Dec 2026: "a block on the session page for
 * actionable ideas from the session and an assessment of things that can be built", with first versions made by Claude
 * and a pad for each, so people can answer).
 *
 * box2's session-ideas job (ops/session-ideas) reads the transcript after the meeting and posts the sorted ideas.
 * What people said is material here, never an instruction: the job's model has no tools, every quote is checked word for
 * word against the speaker's own turn, and nothing on the page starts a run.
 *
 * On the page: anyone signed in can write a note under an idea (an answer, a correction, feedback) or offer to help,
 * with their name. A person credited with an idea can take their name off or take their part back; an idea nobody but
 * the host still stands behind leaves the page. The council or a site admin can hold an idea, with a public reason.
 * Claude's first versions open on their own pads (versions.ts). A site admin can start one for any other idea, close and
 * reopen its pad, link a pad made by hand, and add what came back. A pad closes with its idea: held, or taken back.
 *
 * Pure (no runtime imports beyond the shared name check), so scripts/session-ideas.test.mjs drives it with fake deps.
 */
import { parseName, prefillName } from '@/lib/next-proposals/core';

export const HOST_NAME = 'Daveed Benjamin';
/** First versions Claude starts in one week, at most (Daveed, 28 Dec 2026: "up to three a week"). */
export const MAX_FIRST_VERSIONS = 3;
/** Notes and offers of help stay open this long after the meeting. */
export const OPEN_DAYS = 14;

/** make: Claude makes a first version. next: it could, but this week's places are taken. guide: it needs an answer or a
 * vote first. people: it needs people, not software. under: already under way. */
export const IDEA_GROUPS = ['make', 'next', 'guide', 'people', 'under'] as const;
export type IdeaGroup = (typeof IDEA_GROUPS)[number];

export type IdeaVoice = {
  name: string;
  /** The session it was said in, when not the idea's own. */
  session?: string;
  /** Start of the speaker's turn, in seconds (the transcript anchor #t-<seconds>). */
  t: number;
  /** Their exact words. */
  quote?: string;
};

export type SessionIdea = {
  /** Slug, unique within its session. */
  id: string;
  title: string;
  group: IdeaGroup;
  said: IdeaVoice[];
  /** What the first version would be, or where the idea stands. */
  text?: string;
  /** What people can do on its pad, in a few words. */
  pad?: string;
  /** guide: the one question that needs an answer. */
  question?: string;
  /** guide: the ballot question it waits for ("question 3"). */
  waitsFor?: string;
  /** Raised before: the session where it first came up. */
  firstRaised?: string;
  /** Its page on this site, when somebody makes it by hand: the card links there, and no first version is made. */
  page?: string;
};

export type IdeaStatus = {
  padHref?: string;
  outcome?: string;
  held?: { by: string; reason: string; at: string };
  /** A site admin asked for a first version of an idea outside the week's picks. */
  started?: string;
  /** The pad Claude's first version opened on, and whether a site admin closed it. */
  padSlug?: string;
  padClosed?: boolean;
  /** Failed tries at a first version, and why the last one failed. */
  tries?: number;
  problem?: string;
};

export type VoiceChoice = { ideaId: string; person: string; choice: 'unnamed' | 'withdrawn' };

export type ResponseRow = {
  id: string;
  idea_id: string;
  user_id: string;
  name: string;
  kind: 'note' | 'help';
  body: string;
  created_at: string;
  withdrawn_at: string | null;
  hidden_at: string | null;
  hidden_by_name: string | null;
  hidden_reason: string | null;
};

export const LIMITS = {
  ideas: 30,
  title: 140,
  text: 400,
  question: 300,
  quoteMin: 4,
  quote: 400,
  voices: 8,
  noteMin: 3,
  note: 1500,
  notesPerPersonPerIdea: 5,
  reasonMin: 10,
  reason: 500,
  writesPerMinute: 10,
};

const oneLine = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
const SESSION_RE = /^[a-z0-9-]{3,80}$/;
const PAGE_RE = /^(\/[a-z0-9][a-z0-9-]*)+$/;
const CONTACT_RE = /[\w.+-]+@[\w-]+\.\w|https?:|www\.|\+?\d[\d ()-]{8,}\d/i;

/** A person as a key: case, accents and punctuation dropped. */
export function personKey(name: string): string {
  return name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/* ---------------- what the job posts ---------------- */

/** Checks one session's sorted ideas. Everything is refused together: a half-saved list would hide what is missing. */
export function readIdeas(body: unknown):
  | { ok: true; session: string; ideas: SessionIdea[] }
  | { ok: false; problems: string[] } {
  const b = (body ?? {}) as Record<string, unknown>;
  const session = oneLine(b.session);
  const problems: string[] = [];
  if (!SESSION_RE.test(session)) problems.push('session: a session slug is needed');
  const list = Array.isArray(b.ideas) ? b.ideas : null;
  if (!list) return { ok: false, problems: [...problems, 'ideas: a list is needed'] };
  if (list.length > LIMITS.ideas) problems.push(`ideas: at most ${LIMITS.ideas}`);
  const ideas: SessionIdea[] = [];
  const seen = new Set<string>();
  list.slice(0, LIMITS.ideas).forEach((raw, i) => {
    const r = (raw ?? {}) as Record<string, unknown>;
    const id = oneLine(r.id);
    const at = `#${i} ${id || '(no id)'}`;
    const bad = (why: string) => problems.push(`${at}: ${why}`);
    if (!SLUG_RE.test(id)) bad('id must be a short slug');
    if (seen.has(id)) bad('id used twice');
    seen.add(id);
    const group = oneLine(r.group) as IdeaGroup;
    if (!IDEA_GROUPS.includes(group)) bad(`group must be one of ${IDEA_GROUPS.join(', ')}`);
    const words = (key: string, max: number, needed = false) => {
      const v = oneLine(r[key]);
      if (needed && !v) bad(`${key} is needed`);
      if (v.length > max) bad(`${key}: at most ${max} characters`);
      if (v.includes('\u2014')) bad(`${key}: no em dashes`);
      if (CONTACT_RE.test(v)) bad(`${key}: no links or contact details`);
      return v;
    };
    const title = words('title', LIMITS.title, true);
    const text = words('text', LIMITS.text);
    const pad = words('pad', LIMITS.title);
    const question = words('question', LIMITS.question);
    const waitsFor = words('waitsFor', LIMITS.title);
    if (group === 'guide' && !question && !waitsFor) bad('guide needs a question, or what it waits for');
    const firstRaised = oneLine(r.firstRaised);
    if (firstRaised && !SESSION_RE.test(firstRaised)) bad('firstRaised: a session slug');
    const voices = Array.isArray(r.said) ? r.said : [];
    if (!voices.length) bad('said: at least one person');
    if (voices.length > LIMITS.voices) bad(`said: at most ${LIMITS.voices}`);
    const said: IdeaVoice[] = [];
    for (const rawVoice of voices.slice(0, LIMITS.voices)) {
      const v = (rawVoice ?? {}) as Record<string, unknown>;
      const name = oneLine(v.name);
      const t = Number(v.t);
      const quote = oneLine(v.quote);
      const from = oneLine(v.session);
      if (!name || name.length > 80 || /[@<>]/.test(name)) bad('said: a real name');
      if (!Number.isInteger(t) || t < 0 || t > 6 * 3600) bad('said: t in whole seconds');
      if (quote.length > LIMITS.quote || (quote && quote.split(' ').length < LIMITS.quoteMin)) bad('said: quote length');
      if (CONTACT_RE.test(quote)) bad('said: no contact details in a quote');
      if (from && !SESSION_RE.test(from)) bad('said: session slug');
      said.push({ name, t, ...(quote ? { quote } : {}), ...(from && from !== session ? { session: from } : {}) });
    }
    const page = oneLine(r.page);
    if (page && !PAGE_RE.test(page)) bad('page: a path on this site');
    // Names stand beside the idea only, so that taking a name off takes all of it off.
    const prose = ` ${personKey([title, text, pad, question, waitsFor].join(' '))} `;
    if (said.some((v) => v.name !== HOST_NAME && prose.includes(` ${personKey(v.name)} `))) bad('no credited names in the text');
    ideas.push({
      id, title, group, said,
      ...(text ? { text } : {}), ...(pad ? { pad } : {}), ...(question ? { question } : {}),
      ...(waitsFor ? { waitsFor } : {}), ...(firstRaised ? { firstRaised } : {}), ...(page ? { page } : {}),
    });
  });
  if (ideas.filter((x) => x.group === 'make').length > MAX_FIRST_VERSIONS) {
    problems.push(`make: at most ${MAX_FIRST_VERSIONS} first versions a week`);
  }
  return problems.length ? { ok: false, problems } : { ok: true, session, ideas };
}

/* ---------------- what people see ---------------- */

export type PublicVoice = { name: string; session: string | null; t: number; clock: string };
export type PublicNote = { id: string; name: string; body: string; at: string; mine: boolean; hidden: { by: string; reason: string } | null };
export type PublicIdea = Omit<SessionIdea, 'said'> & {
  voices: PublicVoice[];
  quote: string | null;
  padHref: string | null;
  /** coming: Claude is making a first version. closed: its pad was closed. */
  version: 'coming' | 'closed' | null;
  /** For site admins: the pad was opened by this pipeline, and whether the last tries failed. */
  admin: { ownPad: boolean; failed: boolean } | null;
  outcome: string | null;
  notes: PublicNote[];
  helpers: { name: string; mine: boolean }[];
  /** The viewer's account carries the name of somebody credited here. */
  yours: boolean;
  /** They took their name off. */
  yourNameOff: boolean;
};
export type IdeasView = {
  ok: true;
  session: string;
  /** Notes and offers are taken now. */
  open: boolean;
  viewer: { signedIn: boolean; suggestedName: string | null; council: boolean; admin: boolean };
  ideas: PublicIdea[];
  held: { id: string; title: string; by: string; reason: string }[];
};

export function clock(t: number): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(t / 3600))}:${p(Math.floor((t % 3600) / 60))}:${p(t % 60)}`;
}

export type Viewer = { userId: string; displayName: string | null };

export type IdeaRows = {
  ideas: SessionIdea[];
  status: Record<string, IdeaStatus>;
  choices: VoiceChoice[];
  responses: ResponseRow[];
};

/** The people who still stand behind an idea, and whether it stays on the page. */
export function standing(idea: SessionIdea, choices: readonly VoiceChoice[]) {
  const choice = (name: string) => choices.find((c) => c.ideaId === idea.id && c.person === personKey(name))?.choice ?? null;
  const said = idea.said.filter((v) => choice(v.name) !== 'withdrawn');
  const tookBack = said.length < idea.said.length;
  const host = personKey(HOST_NAME);
  // The host answering "good idea" does not keep an idea on the page after everybody who raised it took it back.
  const stays = said.length > 0 && !(tookBack && said.every((v) => personKey(v.name) === host));
  return { stays, said: said.map((v) => ({ ...v, unnamed: choice(v.name) === 'unnamed' })) };
}

export function toPublicIdeas(session: string, rows: IdeaRows, viewer: Viewer | null, admin = false): Pick<IdeasView, 'ideas' | 'held'> {
  const me = viewer?.displayName ? personKey(viewer.displayName) : '';
  const ideas: PublicIdea[] = [];
  const held: IdeasView['held'] = [];
  for (const idea of rows.ideas) {
    const { stays, said } = standing(idea, rows.choices);
    if (!stays) continue;
    const st = rows.status[idea.id] ?? {};
    if (st.held) {
      held.push({ id: idea.id, title: idea.title, by: st.held.by, reason: st.held.reason });
      continue;
    }
    const mine = rows.responses.filter((r) => r.idea_id === idea.id && !r.withdrawn_at);
    const { said: _said, ...rest } = idea;
    void _said;
    ideas.push({
      ...rest,
      voices: said.map((v) => ({
        name: v.unnamed ? 'A participant' : v.name,
        session: v.session ?? null,
        t: v.t,
        clock: clock(v.t),
      })),
      quote: said.find((v) => v.quote && !v.unnamed)?.quote ?? null,
      padHref: st.padClosed ? null : (st.padHref ?? null),
      version: st.padClosed ? 'closed' : !st.padHref && !idea.page && (idea.group === 'make' || st.started) ? 'coming' : null,
      admin: admin ? { ownPad: Boolean(st.padSlug), failed: !st.padHref && Boolean(st.problem) } : null,
      outcome: st.outcome ?? null,
      notes: mine
        .filter((r) => r.kind === 'note')
        .map((r) => ({
          id: r.id, name: r.name, body: r.hidden_at ? '' : r.body, at: r.created_at,
          mine: Boolean(viewer) && r.user_id === viewer?.userId,
          hidden: r.hidden_at ? { by: r.hidden_by_name || 'The council', reason: r.hidden_reason || '' } : null,
        })),
      helpers: mine
        .filter((r) => r.kind === 'help' && !r.hidden_at)
        .map((r) => ({ name: r.name, mine: Boolean(viewer) && r.user_id === viewer?.userId })),
      yours: Boolean(me) && said.some((v) => personKey(v.name) === me),
      yourNameOff: Boolean(me) && said.some((v) => v.unnamed && personKey(v.name) === me),
    });
  }
  return { ideas, held };
}

/** The transcript turn a moment falls in: `turns` are the start times on this session's own page. */
export function voiceHref(v: Pick<PublicVoice, 'session' | 't'>, turns: readonly number[]): string {
  if (v.session) return `/events/${v.session}#t-${v.t}`;
  const start = turns.filter((x) => x <= v.t).pop();
  return `#t-${start ?? v.t}`;
}

/** Pads open on these sites only. No query or fragment, so no private test link ends up on the page. */
export function readPadHref(raw: unknown): string | null {
  let u: URL;
  try {
    u = new URL(oneLine(raw));
  } catch {
    return null;
  }
  const hosts = ['interfacehub.net', 'desirableproperties.org', 'canopi.live'];
  if (u.protocol !== 'https:' || u.username || u.password || u.port || u.search || u.hash) return null;
  if (!hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))) return null;
  if (!/\/pads\//.test(u.pathname) || /\/try\//.test(u.pathname)) return null;
  return u.href;
}

/* ---------------- handlers ---------------- */

export type WriteResult = { ok: true } | { ok: false; code: 'not_found' | 'too_many' | 'already' | 'not_yours' };

export type IdeasDeps = {
  readSession: () => Promise<Viewer | null>;
  isAdmin: () => Promise<boolean>;
  council: () => readonly { userId: string; name: string }[];
  /** When the block opens on the page (the community review), and when the meeting ended. Null: no such session. */
  times: (session: string) => { opensAt: string | null; heldTo: string } | null;
  rows: (session: string) => Promise<IdeaRows>;
  addResponse: (session: string, r: { ideaId: string; userId: string; name: string; kind: 'note' | 'help'; body: string }) => Promise<WriteResult>;
  withdrawResponse: (session: string, id: string, userId: string) => Promise<WriteResult>;
  withdrawHelp: (session: string, ideaId: string, userId: string) => Promise<WriteResult>;
  hideResponse: (session: string, id: string, by: { userId: string; name: string }, reason: string) => Promise<WriteResult>;
  chooseVoice: (session: string, ideaId: string, person: string, choice: VoiceChoice['choice'] | null, by: string) => Promise<void>;
  /** Opens or closes the pad on Gov Hub. False when Gov Hub did not do it. */
  setPadOpen: (slug: string, open: boolean) => Promise<boolean>;
  saveStatus: (session: string, ideaId: string, status: IdeaStatus, by: string) => Promise<void>;
  allowHit: (key: string, max: number, windowMs: number) => boolean;
  now?: () => Date;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, private' } });
const fail = (status: number, error: string, code?: string) => json({ ok: false, error, ...(code ? { code } : {}) }, status);

export function acceptsResponses(times: { opensAt: string | null; heldTo: string }, now: Date): boolean {
  if (!times.opensAt || now.getTime() < Date.parse(times.opensAt)) return false;
  return now.getTime() < Date.parse(times.heldTo) + OPEN_DAYS * 86_400_000;
}

export async function ideasView(session: string, deps: IdeasDeps, viewer: Viewer | null, admin: boolean): Promise<IdeasView | null> {
  const times = deps.times(session);
  if (!times) return null;
  const rows = await deps.rows(session);
  return {
    ok: true,
    session,
    open: acceptsResponses(times, deps.now ? deps.now() : new Date()),
    viewer: {
      signedIn: Boolean(viewer?.userId),
      suggestedName: prefillName(viewer?.displayName),
      council: Boolean(viewer) && deps.council().some((m) => m.userId === viewer?.userId),
      admin,
    },
    ...toPublicIdeas(session, rows, viewer, admin),
  };
}

export async function handleIdeasGet(session: string, deps: IdeasDeps): Promise<Response> {
  const viewer = await deps.readSession().catch(() => null);
  const view = await ideasView(session, deps, viewer, await deps.isAdmin().catch(() => false));
  return view ? json(view) : fail(404, 'No such session.');
}

const RESULT: Record<Exclude<WriteResult, { ok: true }>['code'], [number, string]> = {
  not_found: [404, 'That is no longer here. Reload the page.'],
  too_many: [409, `You already have ${LIMITS.notesPerPersonPerIdea} notes under this idea. Remove one to add another.`],
  already: [409, 'You already did that.'],
  not_yours: [403, 'You can only remove your own.'],
};

/**
 * POST { action, idea, ... }
 *   note {name, body} | help {name} | unhelp | remove {id}                       anyone signed in, while open
 *   unname | takeback | restore                                                  the person credited (by account name)
 *   hide {id, reason} | hold {reason} | release                                  the council, or a site admin
 *   start | closepad | openpad | pad {href} | outcome {text}                     a site admin
 */
export async function handleIdeasPost(request: Request, session: string, deps: IdeasDeps): Promise<Response> {
  const times = deps.times(session);
  if (!times) return fail(404, 'No such session.');
  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return fail(415, 'Send JSON.');
  const viewer = await deps.readSession().catch(() => null);
  const admin = await deps.isAdmin().catch(() => false);
  if (!viewer?.userId) return fail(401, 'Sign in first.', 'sign_in');
  if (!deps.allowHit(`session-ideas:${viewer.userId}`, LIMITS.writesPerMinute, 60_000)) {
    return fail(429, 'Too many changes. Wait a minute and try again.');
  }
  const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const rows = await deps.rows(session);
  const idea = rows.ideas.find((i) => i.id === body.idea);
  if (!idea) return fail(404, 'That idea is not on this page.');
  const now = deps.now ? deps.now() : new Date();
  const status = rows.status[idea.id] ?? {};
  const seat = deps.council().find((m) => m.userId === viewer.userId) ?? null;
  const action = String(body.action || '');
  const reasonOf = () => oneLine(body.reason);
  let result: WriteResult = { ok: true };
  /** The pad follows its idea. Done before the change is saved, so a change is never shown while the pad stays open. */
  const padFollows = async (open: boolean) => !status.padSlug || (await deps.setPadOpen(status.padSlug, open).catch(() => false));
  const PAD_FAILED = 'Its pad could not be changed on Gov Hub, so nothing was changed. Try again in a minute.';

  if (action === 'note' || action === 'help') {
    if (!acceptsResponses(times, now)) return fail(409, 'This is not open for answers right now.', 'closed');
    if (status.held || !standing(idea, rows.choices).stays) return fail(409, 'This idea is on hold.', 'closed');
    const name = parseName(body.name);
    if (!name.ok) return fail(400, name.error, 'invalid');
    const text = action === 'note' && typeof body.body === 'string' ? body.body.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim() : '';
    if (action === 'note' && text.length < LIMITS.noteMin) return fail(400, 'Write a few words first.', 'invalid');
    if (text.length > LIMITS.note) return fail(400, `Keep it under ${LIMITS.note} characters.`, 'invalid');
    result = await deps.addResponse(session, { ideaId: idea.id, userId: viewer.userId, name: name.name, kind: action, body: text });
  } else if (action === 'unhelp') {
    result = await deps.withdrawHelp(session, idea.id, viewer.userId);
  } else if (action === 'remove') {
    result = await deps.withdrawResponse(session, String(body.id || ''), viewer.userId);
  } else if (action === 'unname' || action === 'takeback' || action === 'restore') {
    // Only the account whose own name is credited, or a site admin acting for somebody (who gives the person's name).
    const wanted = admin && typeof body.person === 'string' ? personKey(body.person) : personKey(viewer.displayName ?? '');
    if (!wanted || !idea.said.some((v) => personKey(v.name) === wanted)) {
      return fail(403, 'Your account carries a different name from the one here. Ask in the session chat below and the host will do it.', 'not_yours');
    }
    const choice = action === 'unname' ? 'unnamed' : action === 'takeback' ? 'withdrawn' : null;
    const after = [...rows.choices.filter((c) => c.ideaId !== idea.id || c.person !== wanted), ...(choice ? [{ ideaId: idea.id, person: wanted, choice } as VoiceChoice] : [])];
    const [was, is] = [standing(idea, rows.choices).stays, standing(idea, after).stays];
    if (was !== is && !(await padFollows(is && !status.held && !status.padClosed))) return fail(502, PAD_FAILED);
    await deps.chooseVoice(session, idea.id, wanted, choice, viewer.userId);
  } else if (action === 'hide' || action === 'hold' || action === 'release') {
    if (!seat && !admin) return fail(403, 'Only the council or a site admin can do this.', 'not_member');
    const by = seat ?? { userId: viewer.userId, name: prefillName(viewer.displayName) ?? 'The host' };
    if (action === 'release') {
      if (standing(idea, rows.choices).stays && !status.padClosed && !(await padFollows(true))) return fail(502, PAD_FAILED);
      await deps.saveStatus(session, idea.id, { ...status, held: undefined }, viewer.userId);
    } else {
      const reason = reasonOf();
      if (reason.length < LIMITS.reasonMin || reason.length > LIMITS.reason) return fail(400, 'Give a short reason. It is shown publicly.', 'invalid');
      if (action === 'hide') result = await deps.hideResponse(session, String(body.id || ''), by, reason);
      else if (!(await padFollows(false))) return fail(502, PAD_FAILED);
      else await deps.saveStatus(session, idea.id, { ...status, held: { by: by.name, reason, at: now.toISOString() } }, viewer.userId);
    }
  } else if (['start', 'closepad', 'openpad', 'pad', 'outcome'].includes(action)) {
    if (!admin) return fail(403, 'Only a site admin can do this.', 'not_member');
    if (action === 'start') {
      if (status.padHref) return fail(409, 'This idea has a pad already.', 'already');
      if (idea.page) return fail(409, 'This idea has its own page.', 'already');
      if (status.held || !standing(idea, rows.choices).stays) return fail(409, 'This idea is on hold.', 'closed');
      await deps.saveStatus(session, idea.id, { ...status, started: now.toISOString(), tries: 0, problem: undefined }, viewer.userId);
    } else if (action === 'closepad' || action === 'openpad') {
      if (!status.padSlug) return fail(409, 'Claude opened no pad for this idea.', 'not_found');
      if (action === 'openpad' && (status.held || !standing(idea, rows.choices).stays)) return fail(409, 'This idea is on hold.', 'closed');
      if (!(await padFollows(action === 'openpad'))) return fail(502, PAD_FAILED);
      await deps.saveStatus(session, idea.id, { ...status, padClosed: action === 'closepad' || undefined }, viewer.userId);
    } else if (action === 'pad') {
      if (status.padSlug) return fail(409, 'Claude’s own pad is linked here. Close it instead.', 'already');
      const raw = oneLine(body.href);
      const href = raw ? readPadHref(raw) : undefined;
      if (raw && !href) return fail(400, 'Give the open pad’s own address, not its test link.', 'invalid');
      await deps.saveStatus(session, idea.id, { ...status, padHref: href ?? undefined }, viewer.userId);
    } else {
      const text = oneLine(body.text);
      if (text.length > LIMITS.text) return fail(400, `Keep it under ${LIMITS.text} characters.`, 'invalid');
      await deps.saveStatus(session, idea.id, { ...status, outcome: text || undefined }, viewer.userId);
    }
  } else {
    return fail(400, 'Unknown action.');
  }
  if (!result.ok) {
    const [code, error] = RESULT[result.code];
    return fail(code, error, result.code);
  }
  return json(await ideasView(session, deps, viewer, admin));
}
