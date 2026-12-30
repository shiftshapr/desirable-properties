import { BOOK_REVIEW_PATH } from '@/lib/book-review.server';
import { passThrough, requireSteeringSession, steeringFetch } from '@/lib/dp-steering-govhub.server';

/** Every edit to the drafts since the first review PDF, for anyone signed in. */
export async function GET() {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  return passThrough(await steeringFetch(`${BOOK_REVIEW_PATH}changes/`, auth.idToken));
}
