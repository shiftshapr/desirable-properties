import { NextResponse } from 'next/server';
import { readSession } from '@/lib/auth-session';
import { BOOK_REVIEW_PATH } from '@/lib/book-review.server';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';

/** The review PDF, for anyone signed in. HEAD answers whether the sign-in is good, so the page can renew it first. */
async function serve(method: 'GET' | 'HEAD') {
  const session = await readSession();
  if (!session?.idToken) return NextResponse.json({ error: 'Sign in to download the review PDF.' }, { status: 401 });
  const res = await fetch(`${GOVHUB_PUBLIC_BASE_URL}${BOOK_REVIEW_PATH}pdf/`, {
    method,
    headers: { Authorization: `Bearer ${session.idToken}` },
    cache: 'no-store',
  }).catch(() => null);
  if (!res) return NextResponse.json({ error: 'Gov Hub could not be reached. Try again.' }, { status: 502 });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return NextResponse.json({ error: data.error || 'The review PDF is not available.' }, { status: res.status });
  }
  const headers = new Headers({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  for (const h of ['Content-Type', 'Content-Length', 'Content-Disposition']) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(method === 'HEAD' ? null : res.body, { status: 200, headers });
}

export const GET = () => serve('GET');
export const HEAD = () => serve('HEAD');
