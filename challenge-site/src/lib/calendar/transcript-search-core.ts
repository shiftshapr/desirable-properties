/**
 * Transcript search for /calendar (owner, 14 Dec 2026): find words in every published session transcript, optionally
 * only what one speaker said; each hit opens the session page at that moment (#t-<seconds>, SessionTranscript).
 *
 * Privacy rules (design, 14 Dec):
 * 1. Only transcripts already published on session pages are searched (the caller passes those, nothing else).
 * 2. No email addresses, phone numbers or links come back: scrubText removes them from every snippet and speaker list.
 * 3. People whose /people introduction was taken down at their request (`hidden`) leave the speaker list and the
 *    results. Their words stay in the published transcript; search does not surface them.
 * Pure: transcript-search.server.ts loads the transcripts and the removal list.
 */

export type SearchTurn = { t: number; speaker: string; text: string };

export type SearchDoc = {
  /** Session slug, e.g. listening-2026-12-14. */
  slug: string;
  title: string;
  /** yyyy-mm-dd, Pacific. */
  date: string;
  /** Session page; a hit links to `${href}#t-<seconds>`. */
  href: string;
  turns: readonly SearchTurn[];
};

export type SearchHit = {
  slug: string;
  title: string;
  date: string;
  href: string;
  t: number;
  speaker: string;
  /** Scrubbed excerpt around the first match (or the start of the turn when there is no query). */
  snippet: string;
};

export type SearchResult = { hits: SearchHit[]; total: number; truncated: boolean };

export const SEARCH_LIMITS = { query: 120, hits: 200, snippet: 280 } as const;

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const URL_RE = /\b(?:https?:\/\/|www\.)\S+/gi;
// Seven or more digits, allowing spaces, dots, dashes and brackets between them (phone numbers, meeting ids).
const PHONE = /\+?\(?\d(?:[\s.\-()]*\d){6,}/g;

/** Removes email addresses, links and phone numbers or long digit runs. */
export function scrubText(text: string): string {
  return text.replace(EMAIL, '[address removed]').replace(URL_RE, '[link removed]').replace(PHONE, '[number removed]');
}

/** Case-, accent- and spacing-insensitive form for matching names and words. */
export function fold(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Words of the query; a "quoted phrase" stays one term. */
export function queryTerms(q: string): string[] {
  const out: string[] = [];
  const s = q.slice(0, SEARCH_LIMITS.query);
  for (const m of s.matchAll(/"([^"]+)"|(\S+)/g)) {
    const term = fold(m[1] ?? m[2] ?? '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (term.length >= 2) out.push(term);
  }
  return [...new Set(out)];
}

function excerpt(text: string, term: string | undefined): string {
  const max = SEARCH_LIMITS.snippet;
  if (!term) return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
  const i = fold(text).indexOf(term);
  if (i < 0) return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
  const from = Math.max(0, i - 100);
  const to = Math.min(text.length, from + max);
  return `${from > 0 ? '…' : ''}${text.slice(from, to).trim()}${to < text.length ? '…' : ''}`;
}

/**
 * Every turn whose (scrubbed) text holds all the query terms, said by `speaker` when given, newest session first and
 * in transcript order within a session. A speaker on `excluded` (folded names) is never returned. An empty query with
 * a speaker lists that speaker's turns.
 */
export function searchTranscripts(
  docs: readonly SearchDoc[],
  opts: { q?: string; speaker?: string; excluded?: ReadonlySet<string> },
): SearchResult {
  const terms = queryTerms(opts.q ?? '');
  const speaker = opts.speaker ? fold(opts.speaker) : '';
  const excluded = opts.excluded ?? new Set<string>();
  if (!terms.length && !speaker) return { hits: [], total: 0, truncated: false };
  const sorted = [...docs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const hits: SearchHit[] = [];
  let total = 0;
  for (const d of sorted) {
    for (const turn of d.turns) {
      const who = fold(turn.speaker);
      if (excluded.has(who)) continue;
      if (speaker && who !== speaker) continue;
      const text = scrubText(turn.text);
      const hay = fold(text);
      if (!terms.every((t) => hay.includes(t))) continue;
      total += 1;
      if (hits.length < SEARCH_LIMITS.hits) {
        hits.push({ slug: d.slug, title: d.title, date: d.date, href: d.href, t: Math.floor(turn.t), speaker: turn.speaker, snippet: excerpt(text, terms[0]) });
      }
    }
  }
  return { hits, total, truncated: total > hits.length };
}

/** Speakers with their number of turns, most first, without excluded people. Names pass through scrubText too. */
export function speakerList(docs: readonly SearchDoc[], excluded: ReadonlySet<string> = new Set()): { name: string; turns: number }[] {
  const counts = new Map<string, { name: string; turns: number }>();
  for (const d of docs) {
    for (const t of d.turns) {
      const key = fold(t.speaker);
      if (!key || excluded.has(key)) continue;
      const row = counts.get(key) ?? { name: scrubText(t.speaker), turns: 0 };
      row.turns += 1;
      counts.set(key, row);
    }
  }
  return [...counts.values()].sort((a, b) => b.turns - a.turns || a.name.localeCompare(b.name));
}
