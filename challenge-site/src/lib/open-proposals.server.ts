/**
 * Open proposals per DP, for the /workgroups cards: Gov Hub proposals still pending a
 * co-editor decision, plus book Discuss patches/inserts not yet filed to Gov Hub (the same
 * items the Review tab lists as "Canopi only"). Cached in memory (see openProposalCountsByDp).
 */
import { classifyDiscussPost } from '@/lib/discuss-patch';
import { skippedCanopiPostIds } from '@/lib/canopi-filing-skips.server';
import { DP_BOOK_COMMUNITY_IDS, canopiBookPageIdsForDp } from '@/lib/dp-canopi-chapters';
import { searchCanopiPosts } from '@/lib/dp-canopi-search';
import { fetchDraftProposalsFresh } from '@/lib/workgroup-review-govhub';
import { swr } from '@/lib/swr-cache';

const TTL_MS = 5 * 60_000;

async function openForDp(dpId: string, draftRef: string | null): Promise<number> {
  const [proposals, canopi] = await Promise.all([
    draftRef ? fetchDraftProposalsFresh(draftRef, { light: true }) : Promise.resolve([]),
    searchCanopiPosts({
      pageIds: canopiBookPageIdsForDp(dpId),
      communityIds: DP_BOOK_COMMUNITY_IDS,
      limit: 200,
      maxContentLength: 4000,
    }),
  ]);
  const filed = new Set(
    proposals
      .filter((p) => String(p.source_channel || '').toLowerCase() === 'canopi' && p.external_id)
      .map((p) => String(p.external_id)),
  );
  const pending = proposals.filter((p) => String(p.status || '').toLowerCase() === 'pending').length;
  const skipped = await skippedCanopiPostIds();
  const unfiled = (canopi.ok ? canopi.posts : []).filter((post) => {
    if (post.parentId || filed.has(post.id) || skipped.has(post.id)) return false;
    const kind = classifyDiscussPost({ body: post.content, tagType: post.tagType }).kind;
    return kind === 'patch' || kind === 'insert';
  }).length;
  return pending + unfiled;
}

/**
 * DP id ("DP4") → open proposal count. DPs whose lookup fails are left out. One Gov Hub + Canopi read per DP, which
 * took close to a minute cold on production (19 Dec 2026), so it is cached (fresh 5 min, then stale while one refresh
 * runs). `waitMs` caps the wait when nothing is cached yet: the caller gets an empty map and the counts arrive for
 * the next visit.
 */
export async function openProposalCountsByDp(
  dps: Array<{ dp: string; draft_ref: string | null }>,
  opts: { waitMs?: number } = {},
): Promise<Map<string, number>> {
  if (!dps.length) return new Map();
  return swr(
    'open-proposals-by-dp',
    async () => {
      const counts = new Map<string, number>();
      await Promise.all(
        dps.map(async ({ dp, draft_ref }) => {
          try {
            counts.set(dp, await openForDp(dp, draft_ref));
          } catch {
            /* leave this DP out */
          }
        }),
      );
      return counts;
    },
    { freshMs: TTL_MS, waitMs: opts.waitMs, fallback: new Map(), isBad: (m) => m.size === 0 },
  );
}
