import type { ResolvedSession } from '@/lib/sessions/session-state-core';
import { reviewTimes, type ReviewTimes } from '@/lib/sessions/review-schedule';

/**
 * Public review state of every listening session, for the review-open email job on box #2 (owner, 1 Dec 2026: the
 * email goes out automatically once the host opens the review from /admin). Store-aware: reads the resolved sessions,
 * so a review opened from the admin shows here within the store's refresh, with no release.
 * Times come only from reviewTimes(opensAt), never from hard-coded values.
 */
export type ReviewFeedItem = {
  slug: string;
  date: string;
  title: string;
  meetingTitle: string;
  /** Null until the host opens the review (or a future opening is scheduled: see `state`). */
  times: ReviewTimes | null;
  state: 'not_opened' | 'scheduled' | 'open' | 'closed';
  openedFrom: ResolvedSession['openedFrom'];
  /** Draft ballot questions; empty until the review has an opening time. */
  questions: { n: number; question: string }[];
};

export function reviewFeed(sessions: readonly ResolvedSession[], now: Date): ReviewFeedItem[] {
  return sessions.map((s) => {
    const opensAt = s.occurrence.draftVisibleAt ?? null;
    const times = opensAt ? reviewTimes(opensAt) : null;
    const ms = now.getTime();
    const state: ReviewFeedItem['state'] = !times
      ? 'not_opened'
      : ms < Date.parse(times.opens)
        ? 'scheduled'
        : ms < Date.parse(times.reviewCloses)
          ? 'open'
          : 'closed';
    return {
      slug: s.occurrence.slug,
      date: s.occurrence.date,
      title: s.occurrence.title,
      meetingTitle: s.occurrence.meetingTitle,
      times,
      state,
      openedFrom: s.openedFrom,
      questions: times && s.screening ? s.screening.questions.map((q) => ({ n: q.n, question: q.question })) : [],
    };
  });
}
