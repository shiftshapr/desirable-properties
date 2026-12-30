import { BOOK_REVIEW_PATH } from '@/lib/book-review.server';
import { passThrough, requireSteeringSession, steeringFetch } from '@/lib/dp-steering-govhub.server';

/** Ask for the review PDF. Gov Hub allows it to steering members once nothing is open. */
export async function POST() {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  return passThrough(await steeringFetch(`${BOOK_REVIEW_PATH}request/`, auth.idToken, { method: 'POST', body: '{}' }));
}
