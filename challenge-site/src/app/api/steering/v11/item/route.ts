import { NextResponse } from 'next/server';
import { readSession } from '@/lib/auth-session';
import { signInTokenStale } from '@/lib/signin-token';
import { loadV11Todo } from '@/lib/v11-steering.server';

/** One proposal as the signed-in viewer sees it on the Version 1.1 list, for the steering panel on its pad. ?id= */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  const id = new URL(request.url).searchParams.get('id') || '';
  const session = await readSession();
  if (!session?.idToken || !id) return NextResponse.json({ isSteering: false, item: null, held: null }, { headers });
  // Gov Hub reads an expired sign-in as signed out, which would hide the vote buttons: 401 makes the page renew it.
  if (signInTokenStale(session.idToken)) return NextResponse.json({ error: 'Your sign-in has expired. Reload to renew it.' }, { status: 401, headers });
  const todo = await loadV11Todo(session.idToken);
  if (!todo) return NextResponse.json({ error: 'Gov Hub did not answer. Reload to try again.' }, { status: 502, headers });
  if (!todo.viewerIsSteering) return NextResponse.json({ isSteering: false, item: null, held: null }, { headers });
  return NextResponse.json(
    {
      isSteering: true,
      version: todo.version,
      item: todo.documents.flatMap((d) => d.items).find((i) => i.id === id) ?? null,
      held: todo.held.find((h) => h.id === id) ?? null,
    },
    { headers },
  );
}
