import { BOOK_REVIEW_PATH } from '@/lib/book-review.server';
import { passThrough, requireSteeringSession, steeringFetch } from '@/lib/dp-steering-govhub.server';

/** A steering member releases the edition: {confirm: 'release'}. Gov Hub answers {released, next, draftsLeft}. */
export async function POST(request: Request) {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  const body = await request.text();
  return passThrough(
    await steeringFetch(`${BOOK_REVIEW_PATH}release/`, auth.idToken, { method: 'POST', body, signal: AbortSignal.timeout(90_000) }),
  );
}
