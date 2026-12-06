import type { BallotResults, BallotStatus, HeldBackQuestion, QuestionResult } from '@/lib/ballots/ballot-core';

/**
 * The ballot history page (/ballots): every session ballot to date, newest first, with its status, vote totals and
 * outcomes, the questions the council held back (with the objections), and what the meeting decided in the room.
 *
 * Pure (type imports only), so scripts/ballot-history.test.mjs can drive it. The page reads each ballot through the
 * same handler as /api/ballots/<slug> with no viewer, so the rules are the ballot page's own: counts only once a
 * ballot is published, no endpoint ever shows anyone's choices. When the live store cannot be read, a published
 * snapshot checked into the repo (src/data/sessions/<date>-results.json) is shown instead, and says so.
 */

export type HistoryInput = {
  slug: string;
  title: string;
  meetingTitle: string;
  /** Meeting date, YYYY-MM-DD. */
  date: string;
  pagePath: string;
  status: BallotStatus;
  opensAt: string;
  closesAt: string;
  publishedAt: string | null;
  /** The vote store or the screening record could not be read. */
  unavailable: boolean;
  /** Live published results, or null. */
  results: BallotResults | null;
  /** A checked-in snapshot of the published results, used only when live results cannot be read. */
  snapshot?: { results: BallotResults; publishedAt: string | null } | null;
  heldBack: HeldBackQuestion[];
  /** Decisions taken in the room (session record `decided`), not by ballot. */
  decided: string[];
};

export type HistoryEntry = Omit<HistoryInput, 'snapshot'> & {
  /** Where `results` came from. */
  source: 'live' | 'snapshot' | null;
};

export function historyEntry(input: HistoryInput): HistoryEntry {
  const { snapshot, ...rest } = input;
  if (input.results) return { ...rest, source: 'live' };
  // A snapshot is only ever of published results, so it may stand in whenever live results are missing after the
  // close (store unreachable, or the record not readable), never while a ballot is still open or not yet open.
  if (snapshot && (input.status === 'published' || input.status === 'closed' || input.unavailable)) {
    return {
      ...rest,
      status: 'published',
      publishedAt: input.publishedAt ?? snapshot.publishedAt,
      results: snapshot.results,
      source: 'snapshot',
    };
  }
  return { ...rest, results: null, source: null };
}

/** Newest meeting first. */
export function sortHistory(entries: HistoryEntry[]): HistoryEntry[] {
  return [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export type OutcomeTone = 'passed' | 'not_passed' | 'open' | 'neutral';

/** Colour family for an outcome: passed and winners green, not passed red, ties, review and quorum amber. */
export function outcomeTone(q: QuestionResult): OutcomeTone {
  switch (q.outcome.result) {
    case 'passed':
    case 'winner':
      return 'passed';
    case 'not_passed':
      return 'not_passed';
    case 'approval':
      // Passed when at least one option passed; open when none passed but one is kept open for review.
      if (q.outcome.options.some((o) => o.result === 'passed')) return 'passed';
      return q.outcome.options.some((o) => o.result === 'open_for_review') ? 'open' : 'not_passed';
    case 'tie':
    case 'open_for_review':
    case 'below_quorum':
      return 'open';
    default:
      return 'neutral';
  }
}

export type HistoryTotals = {
  ballots: number;
  published: number;
  questionsDecided: number;
  /** Sum over published ballots of the accounts that voted (one account on two ballots counts twice). */
  ballotsCast: number;
  passed: number;
  notPassed: number;
  /** Ties, kept open for review, and carried on below quorum. */
  unresolved: number;
  heldBack: number;
  decidedInRoom: number;
};

export function historyTotals(entries: readonly HistoryEntry[]): HistoryTotals {
  const t: HistoryTotals = {
    ballots: entries.length,
    published: 0,
    questionsDecided: 0,
    ballotsCast: 0,
    passed: 0,
    notPassed: 0,
    unresolved: 0,
    heldBack: 0,
    decidedInRoom: 0,
  };
  for (const e of entries) {
    t.heldBack += e.heldBack.length;
    t.decidedInRoom += e.decided.length;
    if (!e.results) continue;
    t.published += 1;
    t.ballotsCast += e.results.voters;
    for (const q of e.results.questions) {
      const tone = outcomeTone(q);
      if (tone === 'neutral') continue;
      t.questionsDecided += 1;
      if (tone === 'passed') t.passed += 1;
      else if (tone === 'not_passed') t.notPassed += 1;
      else t.unresolved += 1;
    }
  }
  return t;
}

/** Share of the answers to one question, in whole percent (abstentions included in the base). */
export function optionPercent(votes: number, ballots: number): number {
  return ballots > 0 ? Math.round((100 * votes) / ballots) : 0;
}
