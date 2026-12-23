/**
 * Seconds during community verification. The 23 Nov ballot (question 2, passed) made the rule: an option needs a
 * second from another participant before it goes into the draft ballot. A proposal that nobody seconded in the meeting
 * is drafted with `needsSecond: true` (and its proposer's name); the session page lists it during verification, and
 * any signed-in participant other than the proposer can second it there. Seconded before the review closes, it goes
 * to council screening and then the ballot like every other question; not seconded by then, it stays off the ballot.
 *
 * Seconds are Gov Hub signals (pad_kind session_second, pad_ref = the ballot slug, question_key = q2…). This module
 * is pure: the page, the API route, the session registry and the tests share it.
 */

export type SecondableQuestion = {
  n: number;
  question: string;
  /** True when nobody seconded it in the meeting. */
  needsSecond?: boolean;
  /** Who proposed it (real name, as in the option provenance); they cannot second their own proposal. */
  proposer?: string;
};

/** One second as Gov Hub stores it (signal rows; ended = withdrawn or replaced). */
export type SecondRow = {
  id: string;
  questionKey: string;
  userId: string;
  name: string;
  createdAt: string;
  /** When the second stopped standing (withdrawn), or null. */
  endedAt: string | null;
};

export type SecondingWindow = { opensAt: string; closesAt: string };

export type CountedSecond = { name: string; at: string; userId: string };

const t = (iso: string) => new Date(iso).getTime();
const norm = (s: string) => s.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

export const questionKey = (n: number) => `q${n}`;

/** The questions that wait for a second, in draft order. */
export function needingSecond<Q extends SecondableQuestion>(questions: readonly Q[] | undefined): Q[] {
  return (questions ?? []).filter((q) => q.needsSecond);
}

export function windowState(w: SecondingWindow, now: Date): 'before' | 'open' | 'closed' {
  if (now.getTime() < t(w.opensAt)) return 'before';
  return now.getTime() < t(w.closesAt) ? 'open' : 'closed';
}

/**
 * Seconds that count, per question key: made inside the window and still standing at its close (or now, if earlier),
 * one per person, never the proposer's own.
 */
export function countedSeconds(
  questions: readonly SecondableQuestion[],
  rows: readonly SecondRow[],
  w: SecondingWindow,
  now: Date = new Date(),
): Record<string, CountedSecond[]> {
  const cutoff = Math.min(now.getTime(), t(w.closesAt));
  const out: Record<string, CountedSecond[]> = {};
  for (const q of needingSecond(questions)) {
    const key = questionKey(q.n);
    const seen = new Set<string>();
    const list: CountedSecond[] = [];
    for (const r of [...rows].sort((a, b) => t(a.createdAt) - t(b.createdAt))) {
      if (r.questionKey !== key) continue;
      const made = t(r.createdAt);
      if (made < t(w.opensAt) || made >= t(w.closesAt) || made > cutoff) continue;
      if (r.endedAt && t(r.endedAt) <= cutoff) continue;
      if (q.proposer && norm(r.name) === norm(q.proposer)) continue;
      if (seen.has(r.userId)) continue;
      seen.add(r.userId);
      list.push({ name: r.name, at: r.createdAt, userId: r.userId });
    }
    out[key] = list;
  }
  return out;
}

/**
 * Question keys that may go to screening and the ballot: every question that was seconded in the meeting, plus each
 * one that waited for a second and got one in the window. Before the window closes this is the list so far.
 */
export function keysOnBallot(
  questions: readonly SecondableQuestion[],
  rows: readonly SecondRow[],
  w: SecondingWindow,
  now: Date = new Date(),
): Set<string> {
  const seconds = countedSeconds(questions, rows, w, now);
  return new Set(
    questions.filter((q) => !q.needsSecond || (seconds[questionKey(q.n)]?.length ?? 0) > 0).map((q) => questionKey(q.n)),
  );
}

/** A name safe to show: accounts made by phone sign-in can carry the number as their name, which is never shown. */
export function shownName(name: string): string {
  const s = name.trim();
  const phoneLike = /^\+?[\d\s().-]+$/.test(s) && s.replace(/\D/g, '').length >= 7;
  return !s || phoneLike ? 'Member' : s;
}

/** Split a view's questions: still waiting for a second (listed at the top of the page) and seconded (on the draft ballot). */
export function splitBySecond(view: SecondingView): { waiting: SecondingView['questions']; seconded: SecondingView['questions'] } {
  return {
    waiting: view.questions.filter((q) => !q.seconders.length),
    seconded: view.questions.filter((q) => q.seconders.length > 0),
  };
}

/** Public view of one session's seconding, for the page and GET /api/sessions/<slug>/seconds. */
export type SecondingView = {
  slug: string;
  state: 'before' | 'open' | 'closed';
  closesAt: string;
  questions: Array<{
    key: string;
    n: number;
    question: string;
    proposer: string | null;
    seconders: Array<{ name: string; at: string }>;
    /** The signed-in viewer's own second stands on this question. */
    mine: boolean;
    /** The viewer is the proposer (cannot second it). */
    ownProposal: boolean;
  }>;
  viewer: { signedIn: boolean };
};

export function secondingView(
  slug: string,
  questions: readonly SecondableQuestion[],
  rows: readonly SecondRow[],
  w: SecondingWindow,
  viewer: { userId: string; name: string | null } | null,
  now: Date = new Date(),
): SecondingView {
  const seconds = countedSeconds(questions, rows, w, now);
  return {
    slug,
    state: windowState(w, now),
    closesAt: new Date(w.closesAt).toISOString(),
    questions: needingSecond(questions).map((q) => {
      const key = questionKey(q.n);
      const list = seconds[key] ?? [];
      return {
        key,
        n: q.n,
        question: q.question,
        proposer: q.proposer ?? null,
        seconders: list.map(({ name, at }) => ({ name: shownName(name), at })),
        mine: !!viewer && list.some((s) => s.userId === viewer.userId),
        ownProposal: !!viewer?.name && !!q.proposer && norm(viewer.name) === norm(q.proposer),
      };
    }),
    viewer: { signedIn: !!viewer },
  };
}
