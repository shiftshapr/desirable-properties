/**
 * The DP calendar (/calendar, owner 14 Dec 2026): one month of the series, each day showing its session and subject,
 * the book club reading, the verification, council screening and vote windows, and dated deadlines. Clicking an item
 * opens a summary with links to its sources. This file is pure: calendar.server.ts gathers the inputs from the
 * existing stores (session registry, ballot history, book-club.ts, the session plan, calendar-deadlines.json) and the
 * page lays the items out in the reader's own time zone with the helpers below. Nothing here stores dates of its own:
 * a wrong date on the calendar is fixed in its source.
 */

export const CALENDAR_KINDS = ['session', 'club', 'review', 'screen', 'vote', 'deadline'] as const;
export type CalendarKind = (typeof CALENDAR_KINDS)[number];

/** Windows (verification, screening, vote) share one line per week and are placed by their hours. */
export const WINDOW_KINDS: readonly CalendarKind[] = ['review', 'screen', 'vote'];

export const KIND_LABEL: Record<CalendarKind, string> = {
  session: 'Session',
  club: 'Book club',
  review: 'Community verification',
  screen: 'Council screening',
  vote: 'Vote',
  deadline: 'Deadline',
};

/** Shown on a window bar, where there is little room. */
export const KIND_SHORT: Partial<Record<CalendarKind, string>> = { review: 'Verification', screen: 'Screening', vote: 'Vote' };

export type CalendarLink = { label: string; href: string | null };

export type CalendarStatus = 'Planned' | 'Upcoming' | 'Open' | 'Closed' | 'Held' | 'Results published' | 'Done';

export type CalendarItem = {
  /** Stable, hash-safe (letters, digits, hyphens): the item's #id on /calendar. */
  id: string;
  kind: CalendarKind;
  /** ISO start. */
  start: string;
  /** ISO end (exclusive). Equal to start for a point in time. */
  end: string;
  title: string;
  /** Second line in the modal, e.g. the series name. */
  subtitle?: string;
  status: CalendarStatus;
  summary: string;
  links: CalendarLink[];
};

// ---------------------------------------------------------------- inputs (what calendar.server.ts gathers)

export type SessionInput = {
  slug: string;
  title: string;
  meetingTitle: string;
  heldFrom: string;
  heldTo: string;
  /** Subject from the session plan, when it says more than the meeting title. */
  subject?: string | null;
  lumaUrl?: string | null;
  pagePath: string;
  hasTranscript: boolean;
  videoUrl?: string | null;
  deckUrl?: string | null;
  /** Verification and screening times (screening definition), null until the host opens the review. */
  review?: { opensAt: string; closesAt: string } | null;
  screening?: { opensAt: string; closesAt: string } | null;
  /** The vote: times from the ballot store (close times move with outage extensions). */
  ballot?: { slug: string; opensAt: string; closesAt: string; published: boolean } | null;
};

/**
 * A past gathering that is not in the session registry (the DP Roundups from 28 Sep, the V1 launch): from
 * src/lib/dp-roundups.ts. Links only to pages and files that exist.
 */
export type MeetingInput = {
  date: string;
  start: string;
  end: string;
  title: string;
  subtitle: string;
  summary: string;
  pageHref: string;
  lumaUrl?: string | null;
  recordingHref?: string | null;
  deckUrl?: string | null;
};

export type BookClubInput = { id: string; chapter: string; startsAt: string; durationMin: number; featured?: { label: string; href: string }[] };

export type PlannedInput = { date: string; subject: string; status: string };

export type DeadlineInput = { id: string; at: string; title: string; summary: string; links?: CalendarLink[] };

export type CalendarInput = {
  sessions: readonly SessionInput[];
  /** Gatherings outside the registry; a date that has a registry session is skipped. */
  meetings?: readonly MeetingInput[];
  bookClub: readonly BookClubInput[];
  plan: readonly PlannedInput[];
  deadlines: readonly DeadlineInput[];
  now: Date;
  /** Clock time of a planned Monday session, Pacific. */
  plannedStart?: string;
  plannedMinutes?: number;
};

// ---------------------------------------------------------------- time helpers

const MIN = 60_000;
const ms = (iso: string) => new Date(iso).getTime();

/** "2026-12-14" + "10:00" in America/Los_Angeles → ISO UTC, DST-aware. */
export function pacificToIso(date: string, time: string, timeZone = 'America/Los_Angeles'): string {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  // Offset of the zone at that wall time, found by formatting the guess in the zone.
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess));
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asZone = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'));
  return new Date(guess + (guess - asZone)).toISOString().replace('.000Z', 'Z');
}

/** A window's state at `now`. */
function windowStatus(start: string, end: string, now: Date): CalendarStatus {
  const t = now.getTime();
  if (t < ms(start)) return 'Upcoming';
  if (t < ms(end)) return 'Open';
  return 'Closed';
}

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'America/Los_Angeles' });

// ---------------------------------------------------------------- items

function sessionItems(s: SessionInput, clubOnDay: BookClubInput | undefined, now: Date): CalendarItem[] {
  const out: CalendarItem[] = [];
  const day = shortDate(s.heldFrom);
  const t = now.getTime();
  const held = t >= ms(s.heldTo);
  const sessionStatus: CalendarStatus = s.ballot?.published ? 'Results published' : held ? 'Held' : 'Upcoming';
  const subject = s.subject && s.subject !== s.meetingTitle ? s.subject : null;
  out.push({
    id: `session-${s.slug}`,
    kind: 'session',
    start: s.heldFrom,
    end: s.heldTo,
    title: s.meetingTitle,
    subtitle: s.title,
    status: sessionStatus,
    summary: subject ?? `The ${day} session of the series.`,
    links: [
      { label: 'Session page', href: s.pagePath },
      { label: 'Transcript', href: s.hasTranscript ? `${s.pagePath}#transcript` : null },
      { label: 'Video', href: s.videoUrl ?? null },
      ...(s.deckUrl ? [{ label: 'Slides', href: s.deckUrl }] : []),
      { label: 'Ballot results', href: s.ballot?.published ? `/ballots#${s.ballot.slug}` : null },
      ...(s.lumaUrl ? [{ label: 'Luma', href: s.lumaUrl }] : []),
      ...(clubOnDay ? [{ label: 'Book club reading', href: `/pads/book-club?m=${clubOnDay.id}` }] : []),
      ...(held ? [{ label: "Who's here", href: '/people' }] : []),
    ],
  });
  if (s.review) {
    out.push({
      id: `review-${s.slug}`,
      kind: 'review',
      start: s.review.opensAt,
      end: s.review.closesAt,
      title: `Verification: ${day} session`,
      status: windowStatus(s.review.opensAt, s.review.closesAt, now),
      summary: 'Anyone can correct the draft summary and draft ballot of this session before it goes to the council and the vote.',
      links: [{ label: 'Verify the draft', href: `${s.pagePath}#review` }, { label: 'Session page', href: s.pagePath }],
    });
  }
  if (s.screening) {
    out.push({
      id: `screen-${s.slug}`,
      kind: 'screen',
      start: s.screening.opensAt,
      end: s.screening.closesAt,
      title: `Council screening: ${day} ballot`,
      status: windowStatus(s.screening.opensAt, s.screening.closesAt, now),
      summary: 'The interim council can object to draft questions. A question held back is shown with the objections and reasons, and is not voted on.',
      links: [{ label: 'Screening', href: `${s.pagePath}#screening` }, { label: 'Council', href: '/council' }],
    });
  }
  if (s.ballot) {
    const st = s.ballot.published ? 'Results published' : windowStatus(s.ballot.opensAt, s.ballot.closesAt, now);
    out.push({
      id: `vote-${s.slug}`,
      kind: 'vote',
      start: s.ballot.opensAt,
      end: s.ballot.closesAt,
      title: `Vote: ${day} ballot`,
      status: st,
      summary:
        st === 'Results published'
          ? 'Voting has closed and the results are published.'
          : 'Everyone who took part can vote on the questions that passed council screening.',
      links: [
        { label: st === 'Open' ? 'Vote now' : 'Ballot', href: `${s.pagePath}#ballot` },
        { label: 'All ballots and results', href: `/ballots#${s.ballot.slug}` },
        ...(s.ballot.published ? [{ label: 'Rules of the series', href: '/rules' }] : []),
      ],
    });
  }
  return out;
}

function clubItem(m: BookClubInput, now: Date): CalendarItem {
  const end = new Date(ms(m.startsAt) + m.durationMin * MIN).toISOString().replace('.000Z', 'Z');
  return {
    id: `club-${m.id}`,
    kind: 'club',
    start: new Date(m.startsAt).toISOString().replace('.000Z', 'Z'),
    end,
    title: `Book club: ${m.chapter}`,
    status: now.getTime() >= ms(end) ? 'Held' : 'Upcoming',
    summary: `The reading for this meeting: ${m.chapter}.`,
    links: [{ label: 'Book club pad', href: `/pads/book-club?m=${m.id}` }, ...(m.featured ?? []).slice(0, 3).map((f) => ({ label: f.label, href: f.href }))],
  };
}

/**
 * Every item, in start order. Planned sessions come from the session plan: only confirmed subjects, and only for dates
 * that have no session in the registry yet (a session in the registry always wins).
 */
export function buildCalendarItems(input: CalendarInput): CalendarItem[] {
  const { now } = input;
  const clubByDate = new Map(input.bookClub.map((m) => [m.id, m]));
  const items: CalendarItem[] = [];
  const sessionDates = new Set<string>();
  for (const s of input.sessions) {
    const date = s.heldFrom ? pacificDate(s.heldFrom) : '';
    sessionDates.add(date);
    items.push(...sessionItems(s, clubByDate.get(date), now));
  }
  for (const m of input.meetings ?? []) {
    if (sessionDates.has(m.date)) continue;
    sessionDates.add(m.date);
    const held = now.getTime() >= ms(m.end);
    items.push({
      id: `meeting-${m.date}`,
      kind: 'session',
      start: new Date(m.start).toISOString().replace('.000Z', 'Z'),
      end: new Date(m.end).toISOString().replace('.000Z', 'Z'),
      title: m.title,
      subtitle: m.subtitle,
      status: held ? 'Held' : 'Upcoming',
      summary: m.summary,
      links: [
        { label: 'Meeting page', href: m.pageHref },
        ...(m.recordingHref ? [{ label: 'Recording', href: m.recordingHref }] : []),
        ...(m.deckUrl ? [{ label: 'Slides', href: m.deckUrl }] : []),
        ...(m.lumaUrl ? [{ label: 'Luma', href: m.lumaUrl }] : []),
      ],
    });
  }
  for (const m of input.bookClub) items.push(clubItem(m, now));
  const start = input.plannedStart ?? '10:00';
  const minutes = input.plannedMinutes ?? 90;
  for (const p of input.plan) {
    if (p.status !== 'confirmed' || !/^\d{4}-\d{2}-\d{2}$/.test(p.date) || sessionDates.has(p.date)) continue;
    const from = pacificToIso(p.date, start);
    const to = new Date(ms(from) + minutes * MIN).toISOString().replace('.000Z', 'Z');
    items.push({
      id: `planned-${p.date}`,
      kind: 'session',
      start: from,
      end: to,
      title: p.subject,
      subtitle: 'Planned session',
      status: 'Planned',
      summary: `Planned subject: ${p.subject}. The session page, Luma link and draft appear here once the session is set up.`,
      links: [{ label: 'All events', href: '/events' }],
    });
  }
  for (const d of input.deadlines) {
    items.push({
      id: `deadline-${d.id}`,
      kind: 'deadline',
      start: d.at,
      end: d.at,
      title: d.title,
      status: now.getTime() >= ms(d.at) ? 'Done' : 'Upcoming',
      summary: d.summary,
      links: d.links ?? [],
    });
  }
  return items.sort((a, b) => ms(a.start) - ms(b.start) || CALENDAR_KINDS.indexOf(a.kind) - CALENDAR_KINDS.indexOf(b.kind));
}

/** yyyy-mm-dd of an instant in Pacific Time. */
export function pacificDate(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}

// ---------------------------------------------------------------- layout (runs in the reader's browser)

/** "2026-12" → the Monday-first weeks covering it, as local Date objects at midnight. */
export function monthWeeks(month: string): Date[][] {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const lead = (first.getDay() + 6) % 7; // days since Monday
  const start = new Date(y, m - 1, 1 - lead);
  const weeks: Date[][] = [];
  for (let w = 0; w < 6; w++) {
    const row = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + i));
    if (w > 0 && row[0].getMonth() !== m - 1) break;
    weeks.push(row);
  }
  return weeks;
}

/** Local yyyy-mm-dd of a Date. */
export function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export type Segment = { left: number; width: number; isStart: boolean; isEnd: boolean };

/**
 * Where a window sits inside one day, as fractions of the day (0..1), or null when it does not touch the day.
 * `dayStart` is local midnight; the day ends at the next local midnight (23 or 25 hours on a DST change).
 */
export function daySegment(item: Pick<CalendarItem, 'start' | 'end'>, dayStart: Date): Segment | null {
  const ds = dayStart.getTime();
  const de = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() + 1).getTime();
  const s = ms(item.start);
  const e = ms(item.end);
  if (e <= ds || s >= de) return null;
  const left = Math.max(0, (s - ds) / (de - ds));
  const right = Math.min(1, (e - ds) / (de - ds));
  return { left, width: right - left, isStart: s >= ds, isEnd: e <= de };
}

/** Point items and sessions that start on this local day (windows are laid out with daySegment). */
export function pointItemsOn(items: readonly CalendarItem[], dayStart: Date): CalendarItem[] {
  const ds = dayStart.getTime();
  const de = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() + 1).getTime();
  return items.filter((it) => !WINDOW_KINDS.includes(it.kind) && ms(it.start) >= ds && ms(it.start) < de);
}

/** Everything that touches this local day, windows included (the day modal). */
export function itemsTouching(items: readonly CalendarItem[], dayStart: Date): CalendarItem[] {
  return items.filter((it) => (WINDOW_KINDS.includes(it.kind) ? daySegment(it, dayStart) !== null : pointItemsOn([it], dayStart).length > 0));
}

/**
 * Which day piece of a window carries its label: the first piece when it has at least `min` of the day, else the
 * next day's piece; and the first piece of every week row (Monday) it continues into.
 */
export function labelOnSegment(seg: Segment, item: Pick<CalendarItem, 'start'>, dayStart: Date, isWeekStart: boolean, min = 0.45): boolean {
  if (seg.isStart) return seg.width >= min;
  if (isWeekStart) return true;
  const prev = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() - 1);
  const p = daySegment({ start: item.start, end: dayStart.toISOString() }, prev);
  return Boolean(p && p.isStart && p.width < min);
}
