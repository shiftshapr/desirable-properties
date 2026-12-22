import { isMtpItem } from '@/lib/dp-mtp';
import type { ReviewQueueItem } from '@/lib/workgroup-review-types';

/**
 * What the Review tab asks of the person reading it (owner, 22 Dec 2026): what needs them comes first and open;
 * what they already decided, what others decide and what is finished start closed. Pure, so node tests can load it.
 */

export type ReviewGroup =
  /** Waiting on this person: a decision, a title sign-off, or an answer to a question. */
  | 'needs'
  /** Open for a member's support and comments; the co-editors (or, after a freeze, steering) decide. */
  | 'open'
  /** This person has acted; others still have to. */
  | 'acted'
  /** Open, but not something this person can decide here. */
  | 'elsewhere'
  | 'finished';

export type ReviewViewer = {
  /** May approve and decline now (co-editor, or steering). */
  decides: boolean;
  isSteering: boolean;
  /** After the freeze: Approve and Decline are steering votes. */
  steeringVotes: boolean;
  /** The chapter is in an editorial freeze, so the steering committee decides. */
  frozen: boolean;
  canSignoffTitles: boolean;
  isMember: boolean;
  govhubUserId: string | null;
  approvalsNeeded: number;
};

const statusOf = (item: ReviewQueueItem) => String(item.status).toLowerCase();

/** Who decides this chapter's proposals now. */
export function deciders(viewer: Pick<ReviewViewer, 'frozen'>): string {
  return viewer.frozen ? 'the steering committee' : 'the co-editors';
}

export function decidesItem(item: ReviewQueueItem, viewer: ReviewViewer): boolean {
  return isMtpItem(item) ? viewer.isSteering : viewer.decides;
}

export function hasDecided(item: ReviewQueueItem, viewer: ReviewViewer): boolean {
  // Approvals from before the freeze stay on record but no longer count.
  if (viewer.steeringVotes) return Boolean(item.steering?.votes.some((v) => v.mine));
  return Boolean(viewer.govhubUserId && item.approvals.some((a) => a.userId === viewer.govhubUserId));
}

function needsTitleSignoff(item: ReviewQueueItem, viewer: ReviewViewer): boolean {
  return Boolean(!viewer.decides && viewer.canSignoffTitles && item.titleChange && !item.steeringSignoff);
}

export function groupOf(item: ReviewQueueItem, viewer: ReviewViewer): ReviewGroup {
  const status = statusOf(item);
  if (item.openQuestions && decidesItem(item, viewer)) return 'needs';
  if (status === 'canopi_only' || status === 'filed_elsewhere') return 'elsewhere';
  if (status !== 'pending') return 'finished';
  if (needsTitleSignoff(item, viewer)) return 'needs';
  if (decidesItem(item, viewer)) return hasDecided(item, viewer) ? 'acted' : 'needs';
  if (viewer.decides) return 'elsewhere';
  return viewer.isMember && item.evals.mine ? 'acted' : 'open';
}

export function groupReview(items: ReviewQueueItem[], viewer: ReviewViewer): Record<ReviewGroup, ReviewQueueItem[]> {
  const out: Record<ReviewGroup, ReviewQueueItem[]> = { needs: [], open: [], acted: [], elsewhere: [], finished: [] };
  for (const item of items) out[groupOf(item, viewer)].push(item);
  // Quickest wins first: questions, then passages where somebody already approved. Proposals for the same passage stay
  // together, and the queue's own order decides the rest.
  const rank = new Map<string, number>();
  for (const item of out.needs) {
    const own = item.openQuestions ? 0 : item.approvals.length || item.steering?.votes.length ? 1 : 2;
    const key = item.conflictSetId || item.key;
    rank.set(key, Math.min(rank.get(key) ?? 9, own));
  }
  const order = new Map<string, number>();
  for (const item of out.needs) {
    const key = item.conflictSetId || item.key;
    if (!order.has(key)) order.set(key, order.size);
  }
  out.needs.sort((a, b) => {
    const [ka, kb] = [a.conflictSetId || a.key, b.conflictSetId || b.key];
    return rank.get(ka)! - rank.get(kb)! || order.get(ka)! - order.get(kb)!;
  });
  return out;
}

export function joinNames(names: string[]): string {
  const unique = [...new Set(names)];
  if (unique.length < 2) return unique[0] || '';
  return `${unique.slice(0, -1).join(', ')} and ${unique[unique.length - 1]}`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What this person is being asked to do on an item in the "needs" group, and what it leads to. */
export function yourCall(item: ReviewQueueItem, viewer: ReviewViewer): string {
  if (item.openQuestions && statusOf(item) !== 'pending') {
    return 'Somebody questioned this decision. Open “More information” and answer with a reason.';
  }
  if (needsTitleSignoff(item, viewer)) return 'This changes the chapter title, so a steering member has to agree to it.';
  const lines: string[] = [];
  if (item.openQuestions) lines.push('Somebody asked a question about it; see “More information”.');
  if (!item.canPromote) {
    lines.push(
      viewer.steeringVotes
        ? 'The passage it was written for has changed, so it can’t be accepted as it is. Decline it, or accept revised wording.'
        : 'The passage it was written for has changed, so it can’t be approved as it is. Use “Approve with changes” to put it in the right place, or decline it.',
    );
    return lines.join(' ');
  }
  if (viewer.steeringVotes) {
    const votes = item.steering?.votes || [];
    if (item.steering?.state === 'split') lines.push('The steering votes differ, so your vote settles it.');
    else if (votes.length) {
      lines.push(`${joinNames(votes.map((v) => v.voterName))} already voted. If you vote the same way, it is carried out.`);
    } else lines.push('No steering member has voted yet. Two have to agree.');
  } else if (isMtpItem(item)) {
    lines.push('The steering committee decides purposes (MTPs). One steering approval puts it in the next draft.');
  } else {
    const done = item.approvals.length;
    const after = viewer.approvalsNeeded - done - 1;
    if (done && after <= 0) {
      lines.push(`${joinNames(item.approvals.map((a) => a.userName))} already approved. Your approval puts it in the next draft.`);
    } else if (done) {
      lines.push(`${joinNames(item.approvals.map((a) => a.userName))} already approved. After you, it needs ${plural(after, 'more approval')}.`);
    } else if (after > 0) lines.push(`Nobody has approved it yet. After you, it needs ${plural(after, 'more approval')}.`);
    else lines.push('Your approval puts it in the next draft.');
    if (item.titleChange && !item.steeringSignoff) lines.push('It changes the title, so a steering member has to agree too.');
  }
  if (item.conflictCount > 1) lines.push(`It is one of ${item.conflictCount} proposals for the same passage: read them together.`);
  return lines.join(' ');
}

/** What an item this person already acted on is still waiting for. */
export function waitingFor(item: ReviewQueueItem, viewer: ReviewViewer): string {
  if (!decidesItem(item, viewer)) return `${isMtpItem(item) ? 'the steering committee' : deciders(viewer)} to decide`;
  if (viewer.steeringVotes) {
    if (item.steering?.state === 'split') return 'another steering member, because the votes differ';
    if (item.steering?.state === 'ready') return 'nothing: agreed, being carried out';
    return 'a second steering member';
  }
  const left = viewer.approvalsNeeded - item.approvals.length;
  if (left > 0) return plural(left, 'more approval');
  return item.titleChange && !item.steeringSignoff ? 'a steering member to agree to the title' : 'the last check';
}

const VOTE_WORD: Record<string, string> = {
  accept: 'You voted to accept',
  accept_revised: 'You voted to accept with changes',
  decline: 'You voted to decline',
  defer: 'You voted to defer',
};

/** What this person did, in the past tense, with the date when it is known; null when they did nothing. */
export function whatYouDid(item: ReviewQueueItem, viewer: ReviewViewer): { text: string; at: string | null } | null {
  const vote = item.steering?.votes.find((v) => v.mine);
  if (vote) return { text: VOTE_WORD[vote.decision] || 'You voted', at: null };
  const approval = viewer.govhubUserId ? item.approvals.find((a) => a.userId === viewer.govhubUserId) : undefined;
  if (approval) return { text: 'You approved', at: approval.createdAt };
  if (item.evals.mine) return { text: item.evals.mine === 'yes' ? 'You supported it' : 'You did not support it', at: null };
  return null;
}

/** The one line shown without opening anything, only when the section changed after somebody approved. */
export function changedNotice(item: ReviewQueueItem): string | null {
  const change = item.sectionChange;
  if (!change?.changedAfter.length) return null;
  const who = joinNames(change.changedAfter);
  return change.missing
    ? `The section ${who} approved can no longer be found in the chapter.`
    : `This section changed after ${who} approved.`;
}

/** The headline at the top of the tab. */
export function reviewHeadline(count: number, viewer: ReviewViewer): string {
  if (viewer.decides || count) return count ? `${plural(count, 'proposal needs', 'proposals need')} you` : 'You’re all caught up here';
  return viewer.frozen ? 'The steering committee decides these proposals' : 'The co-editors decide these proposals';
}
