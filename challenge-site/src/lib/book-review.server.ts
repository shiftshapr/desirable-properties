import 'server-only';
import { readBookReview, type BookReview } from '@/lib/book-review-core';
import { steeringFetch } from '@/lib/dp-steering-govhub.server';

export const BOOK_REVIEW_PATH = '/api/doc/steering/book-review/';

export async function loadBookReview(idToken: string | null): Promise<BookReview | null> {
  const res = await steeringFetch(BOOK_REVIEW_PATH, idToken, { signal: AbortSignal.timeout(20_000) });
  return res.ok ? readBookReview(res.data) : null;
}
