import { BOOK_REVIEW_PATH } from '@/lib/book-review.server';
import { passThrough, requireSteeringSession, steeringFetch } from '@/lib/dp-steering-govhub.server';

type Ctx = { params: Promise<{ id: string }> };

/** Steering records how a comment was handled. {answer, note} */
export async function POST(request: Request, { params }: Ctx) {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  const { id } = await params;
  const body = await request.text();
  return passThrough(
    await steeringFetch(`${BOOK_REVIEW_PATH}comments/${encodeURIComponent(id)}/answer/`, auth.idToken, { method: 'POST', body }),
  );
}
