import { BOOK_REVIEW_PATH } from '@/lib/book-review.server';
import { passThrough, requireSteeringSession, steeringFetch } from '@/lib/dp-steering-govhub.server';

/** Comment on the review PDF: anyone signed in, until the deadline. {body, rail_key?, page?} */
export async function POST(request: Request) {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  const body = await request.text();
  return passThrough(await steeringFetch(`${BOOK_REVIEW_PATH}comments/`, auth.idToken, { method: 'POST', body }));
}
