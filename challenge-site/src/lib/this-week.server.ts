import 'server-only';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { thisWeek, type ThisWeekStatus } from '@/lib/this-week';

/**
 * thisWeek() after refreshing the session store, waiting at most `waitMs`. Every page's header reads this, so a slow
 * database or Gov Hub never holds a page up (15 Dec 2026: slow clicks with no sign of loading). On a timeout the last
 * snapshot is used; the refresh finishes in the background for the next request.
 */
export async function thisWeekNow(waitMs = 800): Promise<ThisWeekStatus> {
  const prime = primeSessionState().catch(() => undefined);
  await Promise.race([prime, new Promise((resolve) => setTimeout(resolve, waitMs))]);
  return thisWeek(new Date());
}
