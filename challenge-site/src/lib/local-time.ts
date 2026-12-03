/**
 * Times in the reader's own time zone (owner, 3 Dec 2026: every time on a session pad shows in the browser's local
 * time, with the zone named). The server cannot know the reader's zone, so pages render Pacific time with UTC (the
 * old text) and the browser swaps in local time after hydration (components/time/LocalTime.tsx).
 *
 * Two entry points:
 * - formatLocal(iso, …): a known instant in a given zone.
 * - localizeSegments(text, …): finds Pacific times already written into a sentence ("Thursday 3 December, 8:40 PM PT
 *   (Friday 04:40 UTC)", "Thu, Dec 3, 8:40 PM PT", "Monday 7 December, 10:00 a.m. Pacific (6:00 p.m. UTC)") and
 *   returns the instant for each, so phase notes, banners and session data need no new format. A match is replaced
 *   only when it checks out: the weekday (if written) matches the date, and the UTC time (if written) matches.
 */

export const PACIFIC = 'America/Los_Angeles';

export type LocalStyle = 'long' | 'short' | 'time' | 'date';

export type LocalOpts = {
  /** IANA zone; undefined = the runtime's own zone (the browser's). */
  zone?: string;
  style?: LocalStyle;
  /** Include the weekday (long and short styles). Default true. */
  weekday?: boolean;
  /** 12-hour clock; undefined = 12-hour. */
  hour12?: boolean;
  /** Name the zone (default true). */
  zoneName?: boolean;
};

function parts(d: Date, o: Intl.DateTimeFormatOptions): Record<string, string> {
  return Object.fromEntries(new Intl.DateTimeFormat('en-US', o).formatToParts(d).map((p) => [p.type, p.value]));
}

/** The reader's 12/24-hour preference, from the browser's own locale. */
export function prefersHour12(): boolean {
  try {
    const hc = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle;
    return hc === 'h12' || hc === 'h11';
  } catch {
    return true;
  }
}

/**
 * "Thursday 3 December, 8:40 PM PST" (long), "Thu 3 Dec, 8:40 PM PST" (short), "8:40 PM PST" (time),
 * "Thu 3 Dec" (date). The zone is always named, except in the date style.
 */
export function formatLocal(iso: string | Date, opts: LocalOpts = {}): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return typeof iso === 'string' ? iso : '';
  const { zone, style = 'short', weekday = true } = opts;
  const hour12 = opts.hour12 ?? true;
  const long = style === 'long';
  const p = parts(d, {
    timeZone: zone,
    weekday: long ? 'long' : 'short',
    day: 'numeric',
    month: long ? 'long' : 'short',
    hour: hour12 ? 'numeric' : '2-digit',
    minute: '2-digit',
    hour12,
    timeZoneName: 'short',
  });
  const hour = hour12 ? p.hour : p.hour === '24' ? '00' : p.hour;
  const time = `${hour}:${p.minute}${hour12 ? ` ${p.dayPeriod}` : ''}${opts.zoneName === false ? '' : ` ${p.timeZoneName}`}`;
  const date = `${weekday ? `${p.weekday} ` : ''}${p.day} ${p.month}`;
  if (style === 'time') return time;
  if (style === 'date') return date;
  return `${date}, ${time}`;
}

/** "Monday 30 November, 10:00 AM–11:30 AM PST" (one zone name, at the end). */
export function formatLocalRange(fromIso: string, toIso: string, opts: Omit<LocalOpts, 'style' | 'zoneName'> & { style?: 'long' | 'short' } = {}): string {
  const start = formatLocal(fromIso, { ...opts, zoneName: false });
  return `${start}–${formatLocal(toIso, { ...opts, style: 'time' })}`;
}

// ---------- finding Pacific times in text ----------

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const WD = '(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\\.?';
const MON = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?';
const AMPM = '(?:AM|PM|am|pm|a\\.m\\.|p\\.m\\.)';

/**
 * [weekday[,]] (D Month | Month D)[, YYYY](, | at )H:MM am/pm (PT|Pacific)[ ([weekday ]HH:MM[ am/pm] UTC)]
 * Groups: 1 weekday, 2 day, 3 month, 4 month, 5 day, 6 year, 7 hour, 8 minute, 9 am/pm, 10 utc hour, 11 utc minute, 12 utc am/pm.
 */
const PATTERN = new RegExp(
  `(?:(${WD}),?\\s+)?(?:(\\d{1,2})\\s+(${MON})|(${MON})\\s+(\\d{1,2}))(?:,?\\s+(\\d{4}))?(?:,\\s*|\\s+at\\s+)` +
    `(\\d{1,2}):(\\d{2})\\s*(${AMPM})\\s+(?:PT|Pacific(?:\\s+time)?)\\b` +
    `(?:\\s*\\((?:${WD}\\s+)?(\\d{1,2}):(\\d{2})(?:\\s*(${AMPM}))?\\s+UTC\\))?`,
  'g',
);

const indexOfName = (list: string[], name: string) => list.findIndex((x) => x.startsWith(name.toLowerCase().replace('.', '').slice(0, 3)));

function to24(h: number, ampm: string | undefined): number {
  if (!ampm) return h;
  const pm = ampm.toLowerCase().startsWith('p');
  return (h % 12) + (pm ? 12 : 0);
}

/** The UTC instant of a Pacific wall-clock time (PST or PDT, whichever was in force). */
export function pacificWallToUtc(y: number, m: number, d: number, h: number, min: number): Date | null {
  for (const offset of [8, 7]) {
    const guess = new Date(Date.UTC(y, m, d, h + offset, min));
    const p = parts(guess, { timeZone: PACIFIC, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
    if (+p.year === y && +p.month === m + 1 && +p.day === d && (+p.hour % 24) === h && +p.minute === min) return guess;
  }
  return null;
}

export type TimeSegment = { iso: string; original: string; long: boolean; weekday: boolean };
export type Segment = string | TimeSegment;

/**
 * Split text into plain strings and the Pacific times found in it. `ref` picks the year when the text has none
 * (the year that puts the date nearest to it).
 */
export function localizeSegments(text: string, ref: Date = new Date()): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    const [whole, wd, d1, mo1, mo2, d2, yr, hh, mm, ap, uh, um, uap] = m;
    const month = indexOfName(MONTHS, mo1 || mo2);
    const day = Number(d1 || d2);
    const hour = to24(Number(hh), ap);
    const minute = Number(mm);
    if (month < 0 || Number(hh) > 12 || minute > 59) continue;
    const years = yr ? [Number(yr)] : [ref.getUTCFullYear(), ref.getUTCFullYear() - 1, ref.getUTCFullYear() + 1];
    // The year nearest to `ref`; then the weekday and UTC time, if written, must agree with it.
    const at = years
      .map((y) => pacificWallToUtc(y, month, day, hour, minute))
      .filter((x): x is Date => !!x)
      .sort((a, b) => Math.abs(a.getTime() - ref.getTime()) - Math.abs(b.getTime() - ref.getTime()))[0];
    if (!at || m.index === undefined) continue;
    if (wd && parts(at, { timeZone: PACIFIC, weekday: 'long' }).weekday.toLowerCase() !== WEEKDAYS[indexOfName(WEEKDAYS, wd)]) continue;
    if (uh !== undefined && (at.getUTCHours() !== to24(Number(uh), uap) || at.getUTCMinutes() !== Number(um))) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({
      iso: at.toISOString().replace('.000Z', 'Z'),
      original: whole,
      long: (mo1 || mo2).replace('.', '').length > 3,
      weekday: !!wd,
    });
    last = m.index + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** The text with every Pacific time it names rewritten in `zone` (for tests and plain-text uses). */
export function localizeText(text: string, opts: { zone?: string; hour12?: boolean; ref?: Date } = {}): string {
  return localizeSegments(text, opts.ref)
    .map((s) => (typeof s === 'string' ? s : formatLocal(s.iso, { zone: opts.zone, hour12: opts.hour12, style: s.long ? 'long' : 'short', weekday: s.weekday })))
    .join('');
}
