/**
 * Session record: everything a listening-session page (/events/<slug>) shows that is not the session's lifecycle
 * (src/data/sessions/<date>.ts), its ballot (<date>-ballot.ts) or its screening (<date>-screening.ts).
 *
 * One JSON file per session, src/data/sessions/<date>-record.json, written by scripts/generate-session-record.mjs
 * from the transcript (src/data/listening-<date>-transcript.json), the draft (src/data/sessions/<date>-draft.json)
 * and the authored notes (summary, decisions in the room, follow-ups, open questions). The one page
 * src/app/events/[slug]/page.tsx renders every record listed in src/data/sessions/records.ts.
 *
 * Plain TypeScript with no "@/" imports, so the generator and the tests can load it with node --experimental-strip-types.
 */

/** A link in a lead block. `style`: primary and secondary are buttons; text is an inline link. */
export type SessionRecordLink = { label: string; href: string; style: 'primary' | 'secondary' | 'text'; external?: boolean };

/**
 * A block at the top of the page, above "Propose for next session".
 * - component: a shared component, by name (see LEAD_COMPONENTS in the page).
 * - callout: a boxed notice. `body` uses the draft's inline markup (*italic*, **bold**, hh:mm:ss timestamps, URLs).
 */
export type SessionRecordLead =
  | { kind: 'component'; name: 'book-club-starts-decided' }
  | { kind: 'callout'; id: string; navLabel?: string; eyebrow: string; heading: string; body: string; links: SessionRecordLink[] };

/**
 * Concept figures: small diagrams that make one important idea from the meeting easier to grasp, drawn in the
 * visual lexicon of the RegenWorld Catalysis 1 (food-1) page: a pale field card, leaf / seed / soil / tomato / sky
 * colours, heavy rounded labels, and one simple form per idea. See docs/SESSION-PAD-VISUALS.md for when to add one
 * and which form fits.
 * - growth: how one thing multiplies (1 → ~100 → ~10,000), optionally set against something that does not (contrast).
 * - rings: concentric circles from the centre outward (you → family → community → city). Innermost first.
 * - ladder: rungs from hardest (top) to easiest (bottom), 1–3 difficulty bars, one rung marked "Start here".
 * - flow: a chain of steps joined by arrows; the first and last are highlighted.
 * - timeline: dated steps along a line; state colours the dot (done, now, next, later).
 * - contrast: two panels side by side, e.g. today versus what is proposed.
 */
export type ConceptFigure =
  | { form: 'growth'; stages: { count: number; label: string }[]; contrast?: { count: number; label: string } }
  | { form: 'rings'; rings: { label: string; note?: string }[] }
  | { form: 'ladder'; rungs: { level: string; bars: 1 | 2 | 3; items: string[]; note?: string; start?: boolean }[] }
  | { form: 'flow'; steps: string[] }
  | { form: 'timeline'; steps: { when: string; title: string; text?: string; state: 'done' | 'now' | 'next' | 'later' }[] }
  | { form: 'contrast'; left: { title: string; items: string[] }; right: { title: string; items: string[] } };

/**
 * A concept visual on the session pad. It sits in the meeting summary right after summary item `afterSummary`
 * (1-based), so it illustrates the idea that item describes. `alt` is the figure's text alternative (one or two
 * sentences that carry the idea without the picture); `caption` is shown under it and may use the draft's inline
 * markup (hh:mm:ss timestamps link into the transcript).
 */
export type SessionRecordVisual = {
  id: string;
  afterSummary: number;
  eyebrow: string;
  heading: string;
  caption: string;
  alt: string;
  figure: ConceptFigure;
};

/**
 * One channel a session record was built from: the Zoom transcript, the Zoom chat, written inputs sent in, each
 * breakout room's notes. `read`: used for the record. `not-read`: open during the session but not used, so a reader
 * knows what the record leaves out. `added-later`: not in the first draft, added afterwards (say when in `note`).
 * Proposed by Jiahui Miao for the 21 December retrospective; adopted by the owner, 21 Dec 2026.
 */
export type SessionRecordChannel = { channel: string; status: 'read' | 'not-read' | 'added-later'; note?: string };

export const CHANNEL_STATUSES = ['read', 'not-read', 'added-later'] as const;

/** Records from this date on must say which channels they were built from (the generator refuses an empty list). */
export const BUILT_FROM_REQUIRED_FROM = '2026-12-21';

export type SessionRecord = {
  /** Page slug, the same as the occurrence's (src/data/sessions/<date>.ts): the page lives at /events/<slug>. */
  slug: string;
  /** Meeting date, YYYY-MM-DD. */
  date: string;
  /** Meta description and Open Graph description. */
  description: string;
  /** "Monday 30 November 2026". */
  dateLabel: string;
  /** "10:00–11:30 a.m. Pacific Time". */
  timeLabel: string;
  lumaUrl: string;
  /** First line under the header, before "Corrections: post in the session chat." */
  transcriptSource: string;
  /** The note above the transcript. */
  transcriptNote: string;
  /** Which channels this record was built from, and any that were open but not read (shown under the header). */
  builtFrom?: SessionRecordChannel[];
  /** Name of this session in the review-doc share text, e.g. "DP listening session, 30 November". */
  reviewDocTitle: string;
  /** Which record sections start open. The transcript also shows every turn when open. */
  open: { summary: boolean; decided: boolean; transcript: boolean };
  lead: SessionRecordLead[];
  /** Concept visuals placed inside the meeting summary (may be empty). */
  visuals: SessionRecordVisual[];
  /** Summary drafted from the transcript; hh:mm:ss timestamps link into it. */
  summary: string[];
  /** Decisions taken in the room (not by ballot). */
  decided: string[];
  followUps: string[];
  /** Who spoke, in order of first contribution. */
  speakers: string[];
  /** Titles of the draft ballot questions (the draft's `decisions[].title`). */
  decisions: string[];
  /** Questions raised and not resolved, with who raised them. */
  openQuestions: string[];
};

export type TranscriptTurn = { id: string; t: number; speaker: string; text: string };
export type TranscriptFile = { source?: string; duration?: number; sections: { t: number; title: string }[]; turns: TranscriptTurn[] };
export type DraftFile = { decisions: Array<{ n: number; title: string }>; ballot: { questions: Array<{ n: number; question: string }> } };

/** The fields the authored notes supply (everything else is derived). */
export const AUTHORED_FIELDS = [
  'description',
  'transcriptSource',
  'transcriptNote',
  'builtFrom',
  'summary',
  'decided',
  'followUps',
  'speakers',
  'openQuestions',
  'lead',
  'visuals',
  'open',
] as const;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "2026-11-30" → "Monday 30 November 2026". */
export function longDateLabel(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "2026-11-30" → "30 November". */
export function dayMonthLabel(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** Speakers in order of first contribution, from the transcript. The host is marked; "Speaker unclear" turns are folded into one line. */
export function speakersFromTranscript(turns: readonly TranscriptTurn[], host = 'Daveed Benjamin'): string[] {
  const seen: string[] = [];
  let unclear = false;
  for (const t of turns) {
    if (/^Speaker unclear/.test(t.speaker)) {
      unclear = true;
      continue;
    }
    if (!seen.includes(t.speaker)) seen.push(t.speaker);
  }
  const out = seen.map((s) => (s === host ? `${s} (host)` : s));
  const hostAt = out.indexOf(`${host} (host)`);
  if (hostAt > 0) out.unshift(...out.splice(hostAt, 1));
  if (unclear) out.push('speakers not identified (marked “Speaker unclear”)');
  return out;
}

/** hh:mm:ss timestamps in a text that point at no turn at or before them (an Inline link would silently drop). */
export function danglingTimestamps(text: string, turns: readonly TranscriptTurn[]): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\b(\d{2}):(\d{2}):(\d{2})\b/g)) {
    const s = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
    if (!turns.some((t) => t.t <= s)) out.push(m[0]);
  }
  return out;
}

export type RecordNotes = Partial<Pick<SessionRecord, (typeof AUTHORED_FIELDS)[number] | 'reviewDocTitle' | 'timeLabel' | 'lumaUrl' | 'dateLabel'>>;

const SECTION_FIELDS: Record<string, keyof SessionRecord> = {
  summary: 'summary',
  decided: 'decided',
  'decided in the meeting': 'decided',
  'follow-ups': 'followUps',
  followups: 'followUps',
  speakers: 'speakers',
  'open questions': 'openQuestions',
  'built from': 'builtFrom',
};

const SCALAR_FIELDS: Record<string, keyof SessionRecord> = {
  description: 'description',
  'transcript source': 'transcriptSource',
  transcriptsource: 'transcriptSource',
  'transcript note': 'transcriptNote',
  transcriptnote: 'transcriptNote',
  'review doc title': 'reviewDocTitle',
  reviewdoctitle: 'reviewDocTitle',
  'time label': 'timeLabel',
  timelabel: 'timeLabel',
  'luma url': 'lumaUrl',
  lumaurl: 'lumaUrl',
};

/**
 * Notes in Markdown, the way a draft is written after a meeting:
 *
 *   description: One line for search and link previews.
 *   transcript source: Transcript from the meeting recording, lightly cleaned.
 *   transcript note: From the meeting recording (87 minutes): …
 *   open: summary, decided, transcript
 *
 *   ## Summary
 *   - Opening statement (00:00:52 to 00:05:11): …
 *   ## Decided
 *   - …
 *   ## Follow-ups
 *   ## Speakers            (optional: derived from the transcript when left out)
 *   ## Open questions
 *   ## Built from          (one bullet per channel: "Zoom chat | read", "Written input (name) | added-later | note")
 *   ## Visuals             (optional: concept figures, one ```json fenced array of SessionRecordVisual)
 *
 * A bullet continues onto following indented lines. Lead blocks (callouts) are JSON only: pass a .json notes file,
 * or keep them in the existing record. Visuals follow docs/SESSION-PAD-VISUALS.md.
 */
export function parseRecordNotes(md: string): RecordNotes {
  const notes: RecordNotes = {};
  let list: string[] | null = null;
  /** Inside "## Visuals": null before the fence opens, then the JSON lines until it closes. */
  let visuals: { json: string[] | null; done: boolean } | null = null;
  for (const raw of md.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (visuals && !visuals.done) {
      if (visuals.json === null) {
        if (/^```(json)?$/.test(line.trim())) visuals.json = [];
        else if (line.trim()) throw new Error('notes: "## Visuals" takes one ```json fenced array');
        continue;
      }
      if (line.trim() === '```') {
        const parsed = JSON.parse(visuals.json.join('\n'));
        if (!Array.isArray(parsed)) throw new Error('notes: "## Visuals" must be a JSON array');
        notes.visuals = parsed as SessionRecordVisual[];
        visuals.done = true;
      } else visuals.json.push(raw);
      continue;
    }
    const heading = /^#{1,3}\s+(.+)$/.exec(line);
    if (heading && heading[1].trim().toLowerCase() === 'visuals') {
      list = null;
      visuals = { json: null, done: false };
      continue;
    }
    if (heading) {
      visuals = null;
      const field = SECTION_FIELDS[heading[1].trim().toLowerCase()];
      if (!field) throw new Error(`notes: unknown section "${heading[1].trim()}"`);
      list = [];
      (notes as Record<string, unknown>)[field] = list;
      continue;
    }
    if (visuals?.done) {
      if (line.trim()) throw new Error('notes: nothing may follow the Visuals JSON in its section');
      continue;
    }
    if (list) {
      const bullet = /^[-*]\s+(.+)$/.exec(line);
      if (bullet) list.push(bullet[1].trim());
      else if (/^\s+\S/.test(line) && list.length) list[list.length - 1] += ` ${line.trim()}`;
      else if (line.trim()) throw new Error(`notes: a line in a section must be a "- " bullet: ${line.slice(0, 60)}`);
      continue;
    }
    const kv = /^([A-Za-z][A-Za-z ]*?):\s*(.*)$/.exec(line);
    if (!kv) {
      if (line.trim() && line.trim() !== '---') throw new Error(`notes: expected "key: value" before the first section: ${line.slice(0, 60)}`);
      continue;
    }
    const key = kv[1].trim().toLowerCase();
    if (key === 'open') {
      const parts = kv[2].split(',').map((p) => p.trim().toLowerCase()).filter(Boolean);
      notes.open = { summary: parts.includes('summary'), decided: parts.includes('decided'), transcript: parts.includes('transcript') };
      continue;
    }
    const field = SCALAR_FIELDS[key];
    if (!field) throw new Error(`notes: unknown key "${kv[1]}"`);
    (notes as Record<string, unknown>)[field] = kv[2].trim();
  }
  if (notes.builtFrom) notes.builtFrom = (notes.builtFrom as unknown as string[]).map(parseChannelLine);
  return notes;
}

/** "Zoom chat | read" or "Written input (Jiahui Miao) | added-later | added 16 December at their request". */
export function parseChannelLine(line: string): SessionRecordChannel {
  const [channel, status, ...rest] = line.split('|').map((p) => p.trim());
  const c: SessionRecordChannel = { channel, status: status as SessionRecordChannel['status'] };
  if (rest.length && rest.join(' | ')) c.note = rest.join(' | ');
  const problems = channelProblems(c);
  if (problems.length) throw new Error(`notes: Built from: ${problems.join('; ')}`);
  return c;
}

/** What is wrong with one channel entry (empty when it is fine). */
export function channelProblems(c: SessionRecordChannel): string[] {
  const out: string[] = [];
  if (!c?.channel?.trim()) out.push('a channel needs a name');
  if (!CHANNEL_STATUSES.includes(c?.status)) out.push(`${c?.channel ?? '?'}: status must be ${CHANNEL_STATUSES.join(', ')}`);
  for (const v of [c?.channel, c?.note]) if (String(v ?? '').includes('\u2014')) out.push(`${c.channel}: em dash`);
  return out;
}

/** "Zoom transcript, Zoom chat and Room 1 notes. Open but not read: written inputs. Added later: …" */
export function builtFromLine(channels: readonly SessionRecordChannel[]): string {
  const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const label = (c: SessionRecordChannel) => (c.note ? `${c.channel} (${c.note})` : c.channel);
  const parts: string[] = [];
  const read = channels.filter((c) => c.status === 'read').map(label);
  const notRead = channels.filter((c) => c.status === 'not-read').map(label);
  const later = channels.filter((c) => c.status === 'added-later').map(label);
  if (read.length) parts.push(`Built from ${list(read)}.`);
  if (notRead.length) parts.push(`Open but not read: ${list(notRead)}.`);
  if (later.length) parts.push(`Added after the first draft: ${list(later)}.`);
  return parts.join(' ');
}

export type BuildInputs = {
  slug: string;
  date: string;
  transcript: TranscriptFile;
  draft: DraftFile | null;
  /** The record already on disk, if any: authored fields the notes leave out are kept from it. */
  existing?: SessionRecord | null;
  notes?: RecordNotes;
  /** From the schedule entry (src/lib/dp-roundups.ts). */
  schedule?: { lumaUrl?: string; timeLabel?: string } | null;
};

/**
 * The record for one session. Derived from the inputs: slug, date, dateLabel, decisions (the draft's titles) and,
 * when the notes and the existing record have none, speakers (from the transcript). Authored fields come from the
 * notes, else the existing record, else a placeholder. Throws when a timestamp points at no transcript turn.
 */
export function buildSessionRecord(inputs: BuildInputs): SessionRecord {
  const { slug, date, transcript, draft, existing, notes = {}, schedule } = inputs;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`date must be YYYY-MM-DD: ${date}`);
  const pick = <K extends keyof SessionRecord>(k: K, fallback: SessionRecord[K]): SessionRecord[K] =>
    ((notes as Partial<SessionRecord>)[k] ?? existing?.[k] ?? fallback) as SessionRecord[K];
  const minutes = transcript.duration ? Math.round(transcript.duration / 60) : null;
  const record: SessionRecord = {
    slug,
    date,
    description: pick('description', ''),
    dateLabel: pick('dateLabel', longDateLabel(date)),
    timeLabel: pick('timeLabel', schedule?.timeLabel ?? '10:00–11:30 a.m. Pacific Time'),
    lumaUrl: pick('lumaUrl', schedule?.lumaUrl ?? ''),
    transcriptSource: pick('transcriptSource', 'Transcript from the meeting recording, lightly cleaned.'),
    transcriptNote: pick(
      'transcriptNote',
      `From the meeting recording${minutes ? ` (${minutes} minutes)` : ''}: speech recognition, lightly cleaned. One entry per speaker turn; personal check-ins and a few asides left out; section titles added.`,
    ),
    builtFrom: pick('builtFrom', []),
    reviewDocTitle: pick('reviewDocTitle', `DP listening session, ${dayMonthLabel(date)}`),
    open: pick('open', { summary: true, decided: true, transcript: true }),
    lead: pick('lead', []),
    visuals: pick('visuals', []),
    summary: pick('summary', []),
    decided: pick('decided', []),
    followUps: pick('followUps', []),
    speakers: pick('speakers', speakersFromTranscript(transcript.turns)),
    decisions: draft ? draft.decisions.map((d) => d.title) : pick('decisions', []),
    openQuestions: pick('openQuestions', []),
  };
  const texts = [...record.summary, ...record.decided, ...record.followUps, ...record.openQuestions];
  const dangling = texts.flatMap((t) => danglingTimestamps(t, transcript.turns));
  if (dangling.length) throw new Error(`timestamps before the first transcript turn: ${dangling.join(', ')}`);
  for (const l of record.lead) {
    if (l.kind === 'callout' && !/^[a-z][a-z0-9-]*$/.test(l.id)) throw new Error(`lead callout id must be a slug: ${l.id}`);
  }
  const channelErrors = (record.builtFrom ?? []).flatMap(channelProblems);
  if (channelErrors.length) throw new Error(`built from: ${channelErrors.join('; ')}`);
  if (date >= BUILT_FROM_REQUIRED_FROM && !record.builtFrom?.length)
    throw new Error('built from: say which channels this record was built from (## Built from in the notes)');
  const visualProblems = record.visuals.flatMap((v) => conceptVisualProblems(v, record.summary.length));
  if (visualProblems.length) throw new Error(`visuals: ${visualProblems.join('; ')}`);
  const captions = record.visuals.flatMap((v) => danglingTimestamps(v.caption, transcript.turns));
  if (captions.length) throw new Error(`visual captions: timestamps before the first transcript turn: ${captions.join(', ')}`);
  return record;
}

const CONCEPT_FORMS = ['growth', 'rings', 'ladder', 'flow', 'timeline', 'contrast'] as const;

/** What is wrong with one visual (empty when it is fine). Kept small on purpose: a figure carries one idea. */
export function conceptVisualProblems(v: SessionRecordVisual, summaryLength: number): string[] {
  const out: string[] = [];
  const at = v?.id ?? '(no id)';
  const bad = (msg: string) => out.push(`${at}: ${msg}`);
  if (!v || typeof v !== 'object') return ['a visual must be an object'];
  if (!/^[a-z][a-z0-9-]*$/.test(v.id ?? '')) bad('id must be a slug');
  if (!Number.isInteger(v.afterSummary) || v.afterSummary < 1 || v.afterSummary > summaryLength)
    bad(`afterSummary must be a summary item number from 1 to ${summaryLength}`);
  for (const k of ['eyebrow', 'heading', 'caption', 'alt'] as const) if (!String(v[k] ?? '').trim()) bad(`${k} is required`);
  for (const k of ['eyebrow', 'heading', 'caption', 'alt'] as const) if (String(v[k] ?? '').includes('\u2014')) bad(`${k} has an em dash`);
  const f = v.figure as ConceptFigure | undefined;
  if (!f || !CONCEPT_FORMS.includes(f.form as (typeof CONCEPT_FORMS)[number])) {
    bad(`figure.form must be one of ${CONCEPT_FORMS.join(', ')}`);
    return out;
  }
  const between = (n: number, lo: number, hi: number, what: string) => {
    if (!(n >= lo && n <= hi)) bad(`${f.form} needs ${lo} to ${hi} ${what} (has ${n})`);
  };
  switch (f.form) {
    case 'growth':
      between(f.stages?.length ?? 0, 2, 4, 'stages');
      if (f.stages?.some((s, i) => !(s.count > 0) || (i > 0 && s.count <= f.stages[i - 1].count))) bad('growth counts must be positive and rising');
      break;
    case 'rings':
      between(f.rings?.length ?? 0, 2, 5, 'rings');
      break;
    case 'ladder':
      between(f.rungs?.length ?? 0, 2, 5, 'rungs');
      if (f.rungs?.some((r) => ![1, 2, 3].includes(r.bars) || !r.items?.length)) bad('each rung needs bars 1, 2 or 3 and at least one item');
      if ((f.rungs ?? []).filter((r) => r.start).length > 1) bad('at most one rung is "Start here"');
      break;
    case 'flow':
      between(f.steps?.length ?? 0, 2, 9, 'steps');
      break;
    case 'timeline':
      between(f.steps?.length ?? 0, 2, 6, 'steps');
      if (f.steps?.some((s) => !['done', 'now', 'next', 'later'].includes(s.state))) bad('timeline state must be done, now, next or later');
      break;
    case 'contrast':
      for (const side of [f.left, f.right]) if (!side?.title || !side.items?.length || side.items.length > 5) bad('each side needs a title and 1 to 5 items');
      break;
  }
  return out;
}

/** Stable JSON for the record file (field order as in SessionRecord, two-space indent, trailing newline). */
export function serializeSessionRecord(r: SessionRecord): string {
  return `${JSON.stringify(r, null, 2)}\n`;
}
