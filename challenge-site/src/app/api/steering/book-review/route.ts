import { readSession } from '@/lib/auth-session';
import { BOOK_REVIEW_PATH } from '@/lib/book-review.server';
import { passThrough, steeringFetch } from '@/lib/dp-steering-govhub.server';

/** The review round as it stands: comments and approvals for people who are signed in, counts for everyone. */
export async function GET() {
  const session = await readSession();
  return passThrough(await steeringFetch(BOOK_REVIEW_PATH, session?.idToken ?? null));
}
