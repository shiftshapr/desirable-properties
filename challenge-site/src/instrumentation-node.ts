/** Run the Review tab's automatic checks on a timer (see review-checks-sweep.server). Node runtime only. */
import { sweepAllReviewChecks, SWEEP_INTERVAL_MS } from '@/lib/review-checks-sweep.server';
import { PAD_FOLLOW_SWEEP_INTERVAL_MS, sweepPadFollows } from '@/lib/pads/pad-follow-sweep.server';
import { padFollowEmailsOn } from '@/lib/pads/pad-settings';

if (process.env.NODE_ENV === 'production' && process.env.REVIEW_CHECKS_SWEEP !== 'off') {
  const tick = () =>
    sweepAllReviewChecks().catch((err) =>
      console.warn('[review-checks] sweep failed', err instanceof Error ? err.message : err),
    );
  setTimeout(tick, 60_000);
  setInterval(tick, SWEEP_INTERVAL_MS);
}

/** Email followers of proposal pads when a status changes (pad-follow-sweep.server). Off unless PAD_FOLLOW_EMAILS=on. */
if (process.env.NODE_ENV === 'production' && padFollowEmailsOn(process.env.PAD_FOLLOW_EMAILS)) {
  const padTick = () =>
    sweepPadFollows().catch((err) =>
      console.warn('[pad-follow] sweep failed', err instanceof Error ? err.message : err),
    );
  setTimeout(padTick, 90_000);
  setInterval(padTick, PAD_FOLLOW_SWEEP_INTERVAL_MS);
}

/**
 * Warm the in-memory caches of slow Gov Hub / Canopi reads (swr-cache) at start and keep them fresh, so the first
 * visitors after a deploy don't wait on them (Daveed, 20 Dec 2026: /workgroups took 10 s on production). Off with
 * PAGE_CACHE_WARM=off.
 */
if (process.env.NODE_ENV === 'production' && process.env.PAGE_CACHE_WARM !== 'off') {
  const warm = async () => {
    const { fetchChallengeWorkgroups } = await import('@/lib/govhub');
    const { fetchReadinessBoard } = await import('@/lib/v1-readiness.server');
    const { openProposalCountsByDp } = await import('@/lib/open-proposals.server');
    const { coEditorStatus } = await import('@/lib/co-editor-status.server');
    const { loadOpenItems } = await import('@/lib/dp-v11-open-items.server');
    const results = await Promise.allSettled([
      fetchChallengeWorkgroups(),
      fetchReadinessBoard().then((board) => openProposalCountsByDp(board.dps)).then(() => coEditorStatus()),
      loadOpenItems(),
    ]);
    const failed = results.filter((r) => r.status === 'rejected').length;
    if (failed) console.warn(`[page-cache] warm-up: ${failed} of ${results.length} failed`);
  };
  setTimeout(() => void warm().catch(() => undefined), 3_000);
  setInterval(() => void warm().catch(() => undefined), 4 * 60_000);
}
