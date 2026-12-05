/**
 * Voter participation across the weekly session ballots: which ballots each account voted on and its weekly streak.
 * Pure functions. The rows say only that an account voted on a ballot (any answer, Abstain included), never how:
 * owner ruling 25 Nov 2026 (pad votes D5) dropped the non-abstain counts, which showed part of how someone voted.
 * With PAD_VOTES_BACKEND=govhub, Gov Hub computes the same list (services/pad_votes.public_participation).
 */

/** One row per (ballot, account) that answered at least one question. */
export type ParticipationRow = { ballot_slug: string; user_id: string };

export type ParticipationBallot = { slug: string; closesAt: string };

export type VoterParticipation = {
  /** The account counted (after merging a person's second account into the first). */
  userId: string;
  /** Ballots with at least one answer of any kind, oldest first. */
  ballots: { slug: string }[];
  currentStreak: number;
  longestStreak: number;
};

/**
 * Streaks over the ballots in order (closed ones, plus any open one the voter has already voted on). A ballot counts
 * toward a streak when the voter answered it at all. Weeks with no ballot are not in the list, so they never break a
 * streak. The current streak ends with the last ballot in the list (0 if they did not vote on it).
 */
export function streaks(closedInOrder: readonly string[], counted: ReadonlySet<string>): { current: number; longest: number } {
  let run = 0;
  let longest = 0;
  for (const slug of closedInOrder) {
    run = counted.has(slug) ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return { current: run, longest };
}

/** Per-voter participation. `merge` maps a second account to the account it belongs with (one person, one voter). */
export function participation(
  ballots: readonly ParticipationBallot[],
  rows: readonly ParticipationRow[],
  now: Date,
  merge: Readonly<Record<string, string>> = {},
): VoterParticipation[] {
  const order = [...ballots].sort((a, b) => a.closesAt.localeCompare(b.closesAt));
  const known = new Set(order.map((b) => b.slug));
  const closed = order.filter((b) => new Date(b.closesAt) <= now).map((b) => b.slug);
  const byVoter = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!known.has(r.ballot_slug)) continue;
    const id = merge[r.user_id] ?? r.user_id;
    const set = byVoter.get(id) ?? new Set<string>();
    set.add(r.ballot_slug);
    byVoter.set(id, set);
  }
  const closedSet = new Set(closed);
  return [...byVoter.entries()].map(([userId, voted]) => {
    // Owner, 4 Dec 2026: an open ballot already voted on counts (3 in a row with the last still open is 3); one not
    // voted on yet does not break the streak until it closes.
    const s = streaks(order.map((b) => b.slug).filter((x) => closedSet.has(x) || voted.has(x)), voted);
    return {
      userId,
      ballots: order.filter((b) => voted.has(b.slug)).map((b) => ({ slug: b.slug })),
      currentStreak: s.current,
      longestStreak: s.longest,
    };
  });
}

export type PublicVoter = {
  name: string;
  ballots: number;
  currentStreak: number;
  longestStreak: number;
};

export type PublicParticipation = {
  voters: number;
  listed: PublicVoter[];
  /** Voters not listed: they turned the setting off, or no real name is on record for the account yet. */
  others: number;
  /** Gov Hub did not answer and this is the last good copy (or empty). */
  stale?: boolean;
};

/**
 * The public list: participation only, never a choice. A voter is listed only with a real name on record and the
 * "show my name" setting on (default on). Sorted by current streak, then ballots voted, then name.
 */
export function publicParticipation(
  voters: readonly VoterParticipation[],
  nameFor: (userId: string) => string | null,
  hidden: ReadonlySet<string>,
): PublicParticipation {
  const listed: PublicVoter[] = [];
  for (const v of voters) {
    const name = hidden.has(v.userId) ? null : nameFor(v.userId);
    if (!name) continue;
    listed.push({ name, ballots: v.ballots.length, currentStreak: v.currentStreak, longestStreak: v.longestStreak });
  }
  listed.sort((a, b) => b.currentStreak - a.currentStreak || b.ballots - a.ballots || a.name.localeCompare(b.name));
  return { voters: voters.length, listed, others: voters.length - listed.length };
}

/** "Voted on 2 ballots · weekly streak 1 (longest 2)". */
export function participationLine(v: Pick<PublicVoter, 'ballots' | 'currentStreak' | 'longestStreak'>): string {
  return `Voted on ${v.ballots} ${v.ballots === 1 ? 'ballot' : 'ballots'} · weekly streak ${v.currentStreak} (longest ${v.longestStreak})`;
}

export type BallotStreak = {
  /** The ballot just voted on. */
  slug: string;
  /** Ballots in a row up to and including this one (0 if the voter has not voted on it). */
  streak: number;
  /** The longest run so far, this ballot included. */
  longest: number;
  /** Ballots voted on in all, this one included. */
  ballots: number;
  /** This is the first ballot the voter has voted on. */
  first: boolean;
};

/**
 * The streak to show right after someone saves their vote (owner, 4 Dec 2026: "tell them their streak in a modal").
 * Unlike `streaks`, the ballot just voted on counts while it is still open: the run is the ballots that close before it
 * plus this one. Ballots that close after it are left out. Weeks with no ballot never break a streak.
 */
export function streakThrough(ballots: readonly ParticipationBallot[], voted: ReadonlySet<string>, slug: string): BallotStreak | null {
  const order = [...ballots].sort((a, b) => new Date(a.closesAt).getTime() - new Date(b.closesAt).getTime());
  const target = order.find((b) => b.slug === slug);
  if (!target) return null;
  const end = new Date(target.closesAt).getTime();
  const upTo = order.filter((b) => b.slug === slug || new Date(b.closesAt).getTime() < end).map((b) => b.slug);
  const s = streaks(upTo, voted);
  const known = new Set(order.map((b) => b.slug));
  const count = [...voted].filter((x) => known.has(x)).length;
  return { slug, streak: s.current, longest: s.longest, ballots: count, first: voted.has(slug) && count === 1 };
}

/** The modal's headline and line for a BallotStreak. */
export function streakMessage(s: Pick<BallotStreak, 'streak' | 'longest' | 'ballots' | 'first'>): { title: string; text: string } {
  if (s.streak <= 0) return { title: 'Your votes are saved', text: 'You can change them until the ballot closes.' };
  if (s.first) {
    return {
      title: 'Your first ballot is in',
      text: 'Thanks for voting. Vote on next week’s ballot to start a streak.',
    };
  }
  if (s.streak === 1) {
    return {
      title: 'Welcome back',
      text: `That’s ${s.ballots} ballots you’ve voted on. Vote next week to start a new streak (your longest is ${s.longest}).`,
    };
  }
  const best = s.streak >= s.longest ? ' That’s your longest yet.' : ` Your longest is ${s.longest}.`;
  return { title: `${s.streak} ballots in a row`, text: `You’ve voted on ${s.streak} weekly ballots in a row.${best}` };
}
