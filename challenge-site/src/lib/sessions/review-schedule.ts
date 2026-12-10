import type { PhaseEntry } from '@/lib/sessions/session-phases';
import { setting } from '@/lib/process-settings';

/**
 * The clock after the host opens a session's review, all counted from the opening time (owner, 1 Dec 2026: when a
 * review opens late, the review close, the interim council's screening and the vote all move with it).
 * Review: REVIEW_WINDOW_HOURS from opening. Council screening: SCREENING_HOURS from the review close. Vote:
 * VOTING_PERIOD_HOURS from the screening close. A session sets only `draftVisibleAt` and spreads
 * `reviewSchedule(draftVisibleAt)` into its phaseHistory.
 */
const H = 3_600_000;

function addHours(iso: string, hours: number): string {
  return new Date(new Date(iso).getTime() + hours * H).toISOString().replace('.000Z', 'Z');
}

/** "Wednesday 2 December, 8:40 PM PT (Thursday 04:40 UTC)" */
export function pacificWithUtc(iso: string): string {
  const d = new Date(iso);
  const pt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).formatToParts(d);
  const p = (t: string) => pt.find((x) => x.type === t)?.value ?? '';
  const utcDay = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long' }).format(d);
  const ptDay = p('weekday');
  const utcTime = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
  return `${ptDay} ${p('day')} ${p('month')}, ${p('hour')}:${p('minute')} ${p('dayPeriod')} PT (${utcDay === ptDay ? '' : `${utcDay} `}${utcTime})`;
}

export type ReviewTimes = { opens: string; reviewCloses: string; screeningCloses: string; votingCloses: string };

/** The review, screening and voting hours in force when the review opened (process-settings.json). */
export function reviewHours(draftVisibleAt: string) {
  return {
    REVIEW_WINDOW_HOURS: setting('reviewWindowHours', draftVisibleAt),
    SCREENING_HOURS: setting('screeningHours', draftVisibleAt),
    VOTING_PERIOD_HOURS: setting('votingPeriodHours', draftVisibleAt),
  };
}

/** Wall-clock parts of an instant in a time zone. */
function zoned(ms: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(ms));
  const n = (t: string) => Number(parts.find((x) => x.type === t)?.value ?? 0);
  return { y: n('year'), mo: n('month'), d: n('day'), h: n('hour'), mi: n('minute'), s: n('second') };
}

/** The instant of a wall-clock time on a calendar day in a time zone (handles daylight saving). */
function atZoned(y: number, mo: number, d: number, h: number, mi: number, timeZone: string): number {
  let guess = Date.UTC(y, mo - 1, d, h, mi);
  for (let i = 0; i < 3; i++) {
    const z = zoned(guess, timeZone);
    const diff = Date.UTC(z.y, z.mo - 1, z.d, z.h, z.mi) - Date.UTC(y, mo - 1, d, h, mi);
    if (!diff) break;
    guess -= diff;
  }
  return guess;
}

/**
 * When a session's phase clock starts (process setting phaseClock, as in force at the opening): the opening itself, or
 * the first daily `time` in `timeZone` at or after it, so every close lands on that hour and no window is shortened.
 */
export function clockStart(draftVisibleAt: string): string {
  const clock = setting('phaseClock', draftVisibleAt);
  if (clock.kind !== 'daily') return draftVisibleAt;
  const open = Date.parse(draftVisibleAt);
  const [hh, mm] = clock.time.split(':').map(Number);
  const z = zoned(open, clock.timeZone);
  let at = atZoned(z.y, z.mo, z.d, hh, mm, clock.timeZone);
  if (at < open) {
    const next = new Date(Date.UTC(z.y, z.mo - 1, z.d + 1));
    at = atZoned(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), hh, mm, clock.timeZone);
  }
  return new Date(at).toISOString().replace('.000Z', 'Z');
}

export function reviewTimes(draftVisibleAt: string): ReviewTimes {
  const { REVIEW_WINDOW_HOURS, SCREENING_HOURS, VOTING_PERIOD_HOURS } = reviewHours(draftVisibleAt);
  const reviewCloses = addHours(clockStart(draftVisibleAt), REVIEW_WINDOW_HOURS);
  const screeningCloses = addHours(reviewCloses, SCREENING_HOURS);
  return { opens: draftVisibleAt, reviewCloses, screeningCloses, votingCloses: addHours(screeningCloses, VOTING_PERIOD_HOURS) };
}

export function reviewSchedule(draftVisibleAt: string, openedBy = 'Daveed Benjamin'): PhaseEntry[] {
  const t = reviewTimes(draftVisibleAt);
  const { REVIEW_WINDOW_HOURS, SCREENING_HOURS, VOTING_PERIOD_HOURS } = reviewHours(draftVisibleAt);
  return [
    {
      phase: 'Community verification open',
      by: openedBy,
      at: t.opens,
      scheduled: true,
      note: `Approved by the host. The ${REVIEW_WINDOW_HOURS}-hour review${t.opens === clockStart(t.opens) ? '' : ` (counted from ${pacificWithUtc(clockStart(t.opens))})`} closes ${pacificWithUtc(t.reviewCloses)}. Then the interim council screens the ballot for ${SCREENING_HOURS} hours, and voting runs ${VOTING_PERIOD_HOURS} hours, to ${pacificWithUtc(t.votingCloses)}.`,
    },
    {
      phase: 'Community verification closed',
      by: `Clock (${REVIEW_WINDOW_HOURS} hours after opening)`,
      at: t.reviewCloses,
      scheduled: true,
      note: 'Expiry of the clock does not mean approval. Corrections are reconciled into the ballot before the interim council screens it.',
    },
    {
      phase: 'Council screening',
      by: `Clock (interim council, ${SCREENING_HOURS} hours from the review closing)`,
      at: t.reviewCloses,
      scheduled: true,
      note: `The interim council screens each draft question until ${pacificWithUtc(t.screeningCloses)}. A question goes to the ballot unless a member objects to it, with a reason. Then the community votes for ${VOTING_PERIOD_HOURS} hours.`,
    },
    {
      phase: 'Ready for voting',
      by: 'Clock (council screening closed)',
      at: t.screeningCloses,
      scheduled: true,
      note: 'Every draft question with no standing objection at the close goes to the ballot as drafted. A question the council held back is shown on the ballot with the objections and reasons.',
    },
    {
      phase: 'Voting open',
      by: `Clock (${VOTING_PERIOD_HOURS} hours from the screening close)`,
      at: t.screeningCloses,
      scheduled: true,
      note: `Voting runs ${VOTING_PERIOD_HOURS} hours, until ${pacificWithUtc(t.votingCloses)}. Anyone signed in can vote, one vote per account.`,
    },
  ];
}
