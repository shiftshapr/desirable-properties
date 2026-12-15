import 'server-only';
import { createSubstackCache, type SubstackLatest, type SubstackPubKey } from '@/lib/estate-substack';

/**
 * One cache per server process: 10 minutes fresh, then the next request refetches the feed.
 * Substack failures serve the last good copy (see estate-substack.ts).
 */
const cache = createSubstackCache({ ttlMs: 10 * 60_000 });

export function latestSubstackPost(pub: SubstackPubKey): Promise<SubstackLatest> {
  return cache.get(pub);
}
