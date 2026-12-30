import { BOOK_REVIEW_PATH } from '@/lib/book-review.server';
import { passThrough, requireSteeringSession, steeringFetch } from '@/lib/dp-steering-govhub.server';

const path = `${BOOK_REVIEW_PATH}approval/`;

/** A steering member approves the whole edition, with a note if they like. {note?} */
export async function POST(request: Request) {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  const body = await request.text();
  return passThrough(await steeringFetch(path, auth.idToken, { method: 'POST', body }));
}

export async function DELETE() {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  return passThrough(await steeringFetch(path, auth.idToken, { method: 'DELETE' }));
}
