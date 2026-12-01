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
  /** Name of this session in the review-doc share text, e.g. "DP listening session, 30 November". */
  reviewDocTitle: string;
  /** Which record sections start open. The transcript also shows every turn when open. */
  open: { summary: boolean; decided: boolean; transcript: boolean };
  lead: SessionRecordLead[];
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
  'summary',
  'decided',
  'followUps',
  'speakers',
  'openQuestions',
  'lead',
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
 *
 * A bullet continues onto following indented lines. Lead blocks (callouts) are JSON only: pass a .json notes file,
 * or keep them in the existing record.
 */
export function parseRecordNotes(md: string): RecordNotes {
  const notes: RecordNotes = {};
  let list: string[] | null = null;
  for (const raw of md.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    const heading = /^#{1,3}\s+(.+)$/.exec(line);
    if (heading) {
      const field = SECTION_FIELDS[heading[1].trim().toLowerCase()];
      if (!field) throw new Error(`notes: unknown section "${heading[1].trim()}"`);
      list = [];
      (notes as Record<string, unknown>)[field] = list;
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
  return notes;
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
    reviewDocTitle: pick('reviewDocTitle', `DP listening session, ${dayMonthLabel(date)}`),
    open: pick('open', { summary: true, decided: true, transcript: true }),
    lead: pick('lead', []),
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
  return record;
}

/** Stable JSON for the record file (field order as in SessionRecord, two-space indent, trailing newline). */
export function serializeSessionRecord(r: SessionRecord): string {
  return `${JSON.stringify(r, null, 2)}\n`;
}
