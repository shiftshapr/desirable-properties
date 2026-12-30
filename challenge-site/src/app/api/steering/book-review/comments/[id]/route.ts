import { BOOK_REVIEW_PATH } from '@/lib/book-review.server';
import { passThrough, requireSteeringSession, steeringFetch } from '@/lib/dp-steering-govhub.server';

type Ctx = { params: Promise<{ id: string }> };

/** Remove your own comment while nobody has answered it. */
export async function DELETE(_request: Request, { params }: Ctx) {
  const auth = await requireSteeringSession();
  if ('response' in auth) return auth.response;
  const { id } = await params;
  return passThrough(
    await steeringFetch(`${BOOK_REVIEW_PATH}comments/${encodeURIComponent(id)}/`, auth.idToken, { method: 'DELETE' }),
  );
}
