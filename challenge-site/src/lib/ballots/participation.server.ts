import 'server-only';
import { sessionBallots } from '@/data/sessions/registry';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { streakThrough, type BallotStreak, type ParticipationBallot, type PublicParticipation, type VoterParticipation } from '@/lib/ballots/participation-core';
import { PAD_VOTES_SCOPE, padVotesFetch, padVotesPublic } from '@/lib/pad-votes/govhub.server';

/**
 * Voter participation, from Gov Hub (the store of record for votes; handoff/specs/pad-votes-govhub-api.md). Gov Hub
 * lists only which accounts voted on which ballot, never a choice, and keeps whether an account's name shows on the
 * public list. Real names come from Gov Hub accounts; the site keeps no voter-name list of its own.
 */

const ballots = (): ParticipationBallot[] => Object.values(sessionBallots()).map((b) => ({ slug: b.slug, closesAt: b.closesAt }));

/** The public list (names only where on record and not hidden; never a choice). Empty and stale when Gov Hub is down. */
export async function readPublicParticipation(): Promise<PublicParticipation> {
  type Gh = { voters: number; listed: { name: string; ballots: number; current_streak: number; longest_streak: number }[]; others: number };
  const r = await padVotesPublic<Gh>(`/participation/${PAD_VOTES_SCOPE}`);
  if (!r.ok) return { voters: 0, listed: [], others: 0, stale: true };
  return {
    voters: r.data.voters,
    listed: r.data.listed.map((v) => ({ name: v.name, ballots: v.ballots, currentStreak: v.current_streak, longestStreak: v.longest_streak })),
    others: r.data.others,
    ...(r.stale ? { stale: true } : {}),
  };
}

/** One account's own stats and setting (account page). */
type GhMine = {
  stats: { ballots: string[]; current_streak: number; longest_streak: number } | null;
  show_name: boolean;
  name_on_record: boolean;
};

function fromGhMine(userId: string, d: GhMine): { stats: VoterParticipation | null; showName: boolean; nameOnRecord: boolean } {
  return {
    stats: d.stats
      ? { userId, ballots: d.stats.ballots.map((slug) => ({ slug })), currentStreak: d.stats.current_streak, longestStreak: d.stats.longest_streak }
      : null,
    showName: d.show_name,
    nameOnRecord: d.name_on_record,
  };
}

export async function readMyParticipation(userId: string): Promise<{ stats: VoterParticipation | null; showName: boolean; nameOnRecord: boolean }> {
  const r = await padVotesFetch<GhMine>(`/participation/${PAD_VOTES_SCOPE}/me`, { as: 'user' });
  if (!r.ok) throw new Error(`Gov Hub participation: ${r.status}`);
  return fromGhMine(userId, r.data);
}

/**
 * The streak through a ballot the account just voted on (the save modal). Read fresh from Gov Hub, so the vote just
 * saved is in it. Null when the account has no participation record or the ballot is unknown.
 */
export async function readMyBallotStreak(userId: string, slug: string): Promise<BallotStreak | null> {
  const me = await readMyParticipation(userId);
  if (!me.stats) return null;
  await primeSessionState();
  return streakThrough(ballots(), new Set(me.stats.ballots.map((b) => b.slug)), slug);
}

export async function saveShowName(_userId: string, showName: boolean): Promise<void> {
  const r = await padVotesFetch(`/participation/${PAD_VOTES_SCOPE}/me`, { as: 'user', method: 'POST', body: { show_name: showName } });
  if (!r.ok) throw new Error(`Gov Hub participation setting: ${r.status}`);
}
