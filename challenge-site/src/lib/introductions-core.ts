// Member introductions (/people): who comes to the weekly DP listening sessions, in what they said about themselves.
// Each entry is a short summary of a person's own introduction in an open session, with the verbatim words it rests
// on and the moment in the transcript. Nothing else is added: no email addresses, no details the person did not say.
// Pure rules only (no database, no Next.js) so node --test and box2's job can share them.

export type IntroUpdate = {
  /** Session slug, e.g. "listening-2026-12-14". */
  session: string;
  /** Seconds into the session transcript where the person said it. */
  t: number;
  /** One or two sentences: what has changed for them, in plain words. */
  text: string;
  /** Their own words that the text rests on, each found verbatim in the transcript. */
  quotes: string[];
};

export type Introduction = {
  slug: string;
  name: string;
  /** Where they said they are, or empty. */
  place: string;
  /** Short labels they named themselves (e.g. "ISOC Kenya"), or empty. */
  tags: string[];
  /** Two to four sentences, third person, only what they said. */
  intro: string;
  /** Their own words that the intro rests on, each found verbatim in the transcript. */
  quotes: string[];
  /** The session where they introduced themselves, and the second they started. */
  session: string;
  t: number;
  updates: IntroUpdate[];
  /** Taken off the page (they asked, or an admin did). */
  hidden?: boolean;
};

export const INTRO_LIMITS = { name: 120, place: 120, tag: 60, tags: 6, intro: 900, quote: 400, quotes: 8, update: 500 } as const;

export const INTRO_REQUEST_KINDS = ['correct', 'remove'] as const;
export type IntroRequestKind = (typeof INTRO_REQUEST_KINDS)[number];
export const INTRO_REQUEST_STATUSES = ['new', 'applied', 'dismissed'] as const;
export type IntroRequestStatus = (typeof INTRO_REQUEST_STATUSES)[number];

export type IntroRequestInput = {
  slug: string;
  kind: IntroRequestKind;
  /** What they would like it to say (correct only). */
  proposed: string;
  note: string;
  /** How to reach them about it. Never shown on the page. */
  contact: string;
};

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const sessionDate = (session: string): string => session.replace(/^listening-/, '');
export const sessionHref = (session: string, t?: number): string =>
  `/events/${session}${typeof t === 'number' && t >= 0 ? `#t-${Math.floor(t)}` : ''}`;

export function clock(t: number): string {
  const s = Math.max(0, Math.floor(t));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export function introSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Lower case, curly quotes and dashes flattened, punctuation and runs of space folded: how quotes are matched. */
export function normalizeForQuote(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—…]/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, ' ')
    .trim();
}

/** True when the quote appears, word for word, in the text (ignoring case, punctuation and spacing). */
export function quoteFound(text: string, quote: string): boolean {
  const q = normalizeForQuote(quote);
  return q.length >= 8 && normalizeForQuote(text).includes(q);
}

export const hasEmail = (s: string): boolean => EMAIL_RE.test(s);

const clean = (value: unknown, max: number) =>
  String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, max);

/**
 * Problems with one entry. `spoken(session, name)` returns what that person said in that session (all their turns),
 * or null when the transcript is not available; when it is, every quote must be in their own words.
 */
export function introProblems(e: Introduction, spoken?: (session: string, name: string) => string | null): string[] {
  const p: string[] = [];
  const where = e.slug || e.name || '(entry)';
  if (!SLUG_RE.test(e.slug)) p.push(`${where}: bad slug`);
  if (!e.name?.trim()) p.push(`${where}: no name`);
  if (!e.intro?.trim()) p.push(`${where}: no intro`);
  if (e.intro.length > INTRO_LIMITS.intro) p.push(`${where}: intro too long`);
  if (!/^listening-\d{4}-\d{2}-\d{2}$/.test(e.session)) p.push(`${where}: bad session`);
  if (!Number.isFinite(e.t) || e.t < 0) p.push(`${where}: bad time`);
  if (!e.quotes?.length) p.push(`${where}: an intro needs the person's own words behind it`);
  const texts = [e.name, e.place, e.intro, ...e.tags, ...e.updates.map((u) => u.text)];
  if (texts.some(hasEmail)) p.push(`${where}: contains an email address`);
  if (/—/.test(texts.join(' '))) p.push(`${where}: em dash`);
  if (spoken) {
    const said = spoken(e.session, e.name);
    if (said !== null) {
      for (const q of e.quotes) if (!quoteFound(said, q)) p.push(`${where}: quote not in their own words: "${q}"`);
    }
    for (const u of e.updates) {
      const s = spoken(u.session, e.name);
      if (!u.quotes.length) p.push(`${where}: update without their own words`);
      if (s !== null) for (const q of u.quotes) if (!quoteFound(s, q)) p.push(`${where}: update quote not found: "${q}"`);
    }
  }
  return p;
}

/** Seed entries with the stored ones laid over them (same slug: stored wins), hidden ones dropped, by first session. */
export function mergeIntroductions(seed: Introduction[], stored: Introduction[], opts: { includeHidden?: boolean } = {}): Introduction[] {
  const bySlug = new Map<string, Introduction>();
  for (const e of seed) bySlug.set(e.slug, e);
  for (const e of stored) bySlug.set(e.slug, e);
  return [...bySlug.values()]
    .filter((e) => opts.includeHidden || !e.hidden)
    .sort((a, b) => (a.session === b.session ? a.t - b.t : a.session < b.session ? -1 : 1));
}

/** Latest activity of an entry: its newest update's session, else the session it was introduced in. */
export function lastSession(e: Introduction): string {
  return e.updates.reduce((m, u) => (u.session > m ? u.session : m), e.session);
}

/** Clean a correction or removal request from the page. `website` is a honeypot: a value there means a bot. */
export function readIntroRequest(
  body: unknown,
  knownSlugs: string[],
): { ok: true; value: IntroRequestInput; bot: boolean } | { ok: false; error: string; message: string } {
  const o = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const slug = String(o.slug ?? '').trim().toLowerCase();
  if (!SLUG_RE.test(slug) || !knownSlugs.includes(slug)) {
    return { ok: false, error: 'bad_slug', message: 'That introduction was not found.' };
  }
  const kind = String(o.kind ?? '') as IntroRequestKind;
  if (!INTRO_REQUEST_KINDS.includes(kind)) return { ok: false, error: 'bad_kind', message: 'Choose correct or remove.' };
  const proposed = kind === 'correct' ? clean(o.proposed, INTRO_LIMITS.intro + 300) : '';
  const note = clean(o.note, 1500);
  const contact = clean(o.contact, 200);
  if (kind === 'correct' && !proposed && !note) {
    return { ok: false, error: 'no_change', message: 'Write what it should say, or add a note, before sending.' };
  }
  return { ok: true, value: { slug, kind, proposed, note, contact }, bot: Boolean(String(o.website ?? '').trim()) };
}

/**
 * What box2's job (or an admin) may post to /api/internal/introductions:
 *   { action: "add", entry: Introduction }            a new person's introduction
 *   { action: "update", slug, update: IntroUpdate }   a change someone shared at a later session
 * Quotes are checked against the transcript by the job before it posts; here only the shape and the rules.
 */
export function readOpsIntroInput(
  body: unknown,
  knownSlugs: string[],
): { ok: true; action: 'add'; entry: Introduction } | { ok: true; action: 'update'; slug: string; update: IntroUpdate } | { ok: false; problems: string[] } {
  const o = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const quotes = (v: unknown) =>
    (Array.isArray(v) ? v : []).map((q) => clean(q, INTRO_LIMITS.quote)).filter(Boolean).slice(0, INTRO_LIMITS.quotes);
  if (o.action === 'add') {
    const r = (o.entry && typeof o.entry === 'object' ? o.entry : {}) as Record<string, unknown>;
    const name = clean(r.name, INTRO_LIMITS.name);
    const entry: Introduction = {
      slug: clean(r.slug, 80) || introSlug(name),
      name,
      place: clean(r.place, INTRO_LIMITS.place),
      tags: (Array.isArray(r.tags) ? r.tags : []).map((x) => clean(x, INTRO_LIMITS.tag)).filter(Boolean).slice(0, INTRO_LIMITS.tags),
      intro: clean(r.intro, INTRO_LIMITS.intro),
      quotes: quotes(r.quotes),
      session: clean(r.session, 40),
      t: Number(r.t),
      updates: [],
    };
    const problems = introProblems(entry);
    if (knownSlugs.includes(entry.slug)) problems.push(`${entry.slug}: already on the page; post an update instead`);
    return problems.length ? { ok: false, problems } : { ok: true, action: 'add', entry };
  }
  if (o.action === 'update') {
    const slug = clean(o.slug, 80);
    const r = (o.update && typeof o.update === 'object' ? o.update : {}) as Record<string, unknown>;
    const update: IntroUpdate = { session: clean(r.session, 40), t: Number(r.t), text: clean(r.text, INTRO_LIMITS.update), quotes: quotes(r.quotes) };
    const problems: string[] = [];
    if (!knownSlugs.includes(slug)) problems.push('Unknown introduction.');
    if (!/^listening-\d{4}-\d{2}-\d{2}$/.test(update.session)) problems.push('Bad session.');
    if (!Number.isFinite(update.t) || update.t < 0) problems.push('Bad time.');
    if (!update.text) problems.push('No text.');
    if (!update.quotes.length) problems.push("An update needs the person's own words behind it.");
    if (hasEmail(update.text)) problems.push('Contains an email address.');
    return problems.length ? { ok: false, problems } : { ok: true, action: 'update', slug, update };
  }
  return { ok: false, problems: ['action must be "add" or "update".'] };
}

/** Adds an update to an entry, replacing one from the same session (a re-run of the job is harmless). */
export function withUpdate(e: Introduction, u: IntroUpdate): Introduction {
  return { ...e, updates: [...e.updates.filter((x) => x.session !== u.session), u].sort((a, b) => (a.session < b.session ? -1 : 1)) };
}

/** A usable address for confirming a person's own requests (kept private, never on the page). */
export function cleanContactEmail(value: unknown): string | null {
  const s = String(value ?? '').trim().toLowerCase();
  return s.length <= 200 && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(s) ? s : null;
}

/**
 * What a confirmed request does to the entry. A removal hides it. A correction takes the person's own text, unless it
 * is empty or holds an email address: then nothing changes and the request waits for an admin.
 */
export function applyConfirmedRequest(e: Introduction, r: { kind: IntroRequestKind; proposed: string }): Introduction | null {
  if (r.kind === 'remove') return { ...e, hidden: true };
  const text = r.proposed.trim().slice(0, INTRO_LIMITS.intro);
  if (!text || hasEmail(text) || /—/.test(text)) return null;
  return { ...e, intro: text };
}

// ---------- "For newcomers" notes (/people#newcomers) ----------

export const NEWCOMER_GROUPS = [
  { id: 'now', heading: 'What you can do now' },
  { id: 'asked', heading: 'What newcomers asked for' },
  { id: 'building', heading: 'What is being built for newcomers' },
] as const;
export type NewcomerGroupId = (typeof NEWCOMER_GROUPS)[number]['id'];

export type NewcomerNote = {
  group: NewcomerGroupId;
  session: string;
  t: number;
  speaker: string;
  /** One or two plain sentences: what the person said that a newcomer should know. */
  text: string;
  /** Their own words, found verbatim in their turn at t. */
  quote: string;
  link?: { label: string; href: string };
  hidden?: boolean;
};

export const newcomerNoteId = (n: Pick<NewcomerNote, 'session' | 't'>) => `${n.session}-${Math.floor(n.t)}`;

/** Seed notes with stored ones laid over them (same session and time: stored wins), hidden dropped, newest session first. */
export function mergeNewcomerNotes(seed: NewcomerNote[], stored: NewcomerNote[], opts: { includeHidden?: boolean } = {}): NewcomerNote[] {
  const byId = new Map<string, NewcomerNote>();
  for (const n of seed) byId.set(newcomerNoteId(n), n);
  for (const n of stored) byId.set(newcomerNoteId(n), n);
  return [...byId.values()]
    .filter((n) => opts.includeHidden || !n.hidden)
    .sort((a, b) => (a.session === b.session ? a.t - b.t : a.session < b.session ? 1 : -1));
}

/** Body of { action: "newcomer", note } from box2's job: shape and rules (the job checks the quote first). */
export function readOpsNewcomerNote(body: unknown): { ok: true; note: NewcomerNote } | { ok: false; problems: string[] } {
  const o = (body && typeof body === 'object' ? (body as Record<string, unknown>).note : null) as Record<string, unknown> | null;
  const r = o && typeof o === 'object' ? o : {};
  const note: NewcomerNote = {
    group: String(r.group ?? '') as NewcomerGroupId,
    session: clean(r.session, 40),
    t: Number(r.t),
    speaker: clean(r.speaker, INTRO_LIMITS.name),
    text: clean(r.text, INTRO_LIMITS.update),
    quote: clean(r.quote, INTRO_LIMITS.quote),
  };
  const problems: string[] = [];
  if (!NEWCOMER_GROUPS.some((g) => g.id === note.group)) problems.push('Bad group.');
  if (!/^listening-\d{4}-\d{2}-\d{2}$/.test(note.session)) problems.push('Bad session.');
  if (!Number.isFinite(note.t) || note.t < 0) problems.push('Bad time.');
  if (!note.speaker || !note.text) problems.push('Speaker and text are required.');
  if (normalizeForQuote(note.quote).split(' ').length < 4) problems.push('A note needs the speaker\'s own words (4+ words).');
  if (hasEmail(note.text) || hasEmail(note.quote)) problems.push('Contains an email address.');
  if (/—/.test(note.text)) problems.push('Em dash.');
  return problems.length ? { ok: false, problems } : { ok: true, note };
}

// ---------- Who comes: attendance, most frequent first ----------
// Zoom's attendee list is not available to us, so a person counts as having come to a session when they spoke in its
// transcript. People who only listened are not counted. Session agents and unnamed speakers are left out.

export type SessionAttendance = {
  session: string;
  names: string[];
  /** Where the names came from, e.g. "transcript speakers". */
  source?: string;
};

export type Attendee = {
  slug: string;
  name: string;
  /** Sessions they came to, of `total`. */
  count: number;
  total: number;
  /** Sessions in a row they came to, ending at the latest session (0 if they missed the latest). */
  streak: number;
  /** The last session they came to. */
  last: string;
  /** They have an introduction card on the page. */
  hasIntro: boolean;
};

const NOT_A_PERSON = /^(deepi\b|speaker unclear|\(unknown\)|unknown\b)/i;

/** A transcript speaker label that names a person (not the session agent, not "Speaker unclear"). */
export function isAttendeeName(name: string): boolean {
  const n = String(name || '').trim();
  return n.length > 0 && n.length <= INTRO_LIMITS.name && !NOT_A_PERSON.test(n) && !hasEmail(n);
}

/**
 * Seed sessions and stored ones, oldest first. For the same session the names are joined: the seed holds who spoke
 * (transcript), the store adds Zoom's attendee list, and someone may appear under a different name in each.
 */
export function mergeAttendance(seed: SessionAttendance[], stored: SessionAttendance[]): SessionAttendance[] {
  const by = new Map<string, SessionAttendance>();
  for (const s of [...seed, ...stored]) {
    const had = by.get(s.session);
    by.set(s.session, had ? { ...s, names: [...new Set([...had.names, ...s.names])].sort() } : { ...s, names: [...s.names] });
  }
  return [...by.values()].sort((a, b) => (a.session < b.session ? -1 : a.session > b.session ? 1 : 0));
}

/** Hand-kept fixes to Zoom names: another name the same person joined under, and names that are not a person. */
export type AttendanceFixes = { aliases?: Record<string, string>; notPeople?: string[] };

/**
 * Everyone who came, most frequent first; ties go to the longer current streak, then the most recent, then the name.
 * People are matched across sessions and to their introduction by introSlug(name).
 */
export function computeAttendance(
  sessions: SessionAttendance[],
  entries: Pick<Introduction, 'slug' | 'name'>[] = [],
  fixes: AttendanceFixes = {},
): Attendee[] {
  const order = [...new Set(sessions.map((s) => s.session))].sort();
  const intro = new Map(entries.map((e) => [e.slug, e.name]));
  const alias = new Map(Object.entries(fixes.aliases ?? {}).map(([from, to]) => [introSlug(from), to]));
  const skip = new Set((fixes.notPeople ?? []).map(introSlug));
  const seen = new Map<string, { name: string; sessions: Set<string> }>();
  for (const s of sessions) {
    for (const given of s.names) {
      if (!isAttendeeName(given) || skip.has(introSlug(given))) continue;
      const raw = alias.get(introSlug(given)) ?? given;
      const slug = introSlug(raw);
      if (!slug) continue;
      const row = seen.get(slug) ?? { name: intro.get(slug) ?? raw.trim(), sessions: new Set<string>() };
      row.sessions.add(s.session);
      seen.set(slug, row);
    }
  }
  const out: Attendee[] = [];
  for (const [slug, row] of seen) {
    let streak = 0;
    for (let i = order.length - 1; i >= 0 && row.sessions.has(order[i]); i--) streak++;
    const last = order.filter((x) => row.sessions.has(x)).pop() ?? '';
    out.push({ slug, name: row.name, count: row.sessions.size, total: order.length, streak, last, hasIntro: intro.has(slug) });
  }
  return out.sort(
    (a, b) => b.count - a.count || b.streak - a.streak || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0) || a.name.localeCompare(b.name),
  );
}

/** Body of { action: "attendance", session, names } from box2's job: who spoke in that session's transcript. */
export function readOpsAttendance(body: unknown): { ok: true; attendance: SessionAttendance } | { ok: false; problems: string[] } {
  const o = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const session = clean(o.session, 40);
  const names = Array.isArray(o.names) ? [...new Set(o.names.map((n) => clean(n, INTRO_LIMITS.name)).filter(isAttendeeName))] : [];
  const problems: string[] = [];
  if (!/^listening-\d{4}-\d{2}-\d{2}$/.test(session)) problems.push('Bad session.');
  if (!names.length) problems.push('No names.');
  if (names.length > 200) problems.push('Too many names.');
  return problems.length ? { ok: false, problems } : { ok: true, attendance: { session, names: names.sort(), source: clean(o.source, 80) || 'transcript speakers' } };
}

/** "Who comes" chips on the home and Community pages: only people who have come to two or more sessions, most frequent first. */
export function repeatAttendees(attendees: Attendee[], limit = 12): Attendee[] {
  return attendees.filter((a) => a.count >= 2).slice(0, limit);
}
