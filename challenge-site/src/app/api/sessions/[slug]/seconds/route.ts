import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { readSecondingView, setSecond } from '@/lib/sessions/session-seconds-store.server';

/**
 * Seconds during community verification (seconding-core.ts). GET: the questions waiting for a second, who seconded
 * each, and whether the viewer has. POST {question, action: "second" | "withdraw"}: a signed-in participant seconds a
 * question, or withdraws their own second, while the review is open.
 */
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function GET(_request: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  await primeSessionState();
  const view = await readSecondingView(slug);
  return view ? json(view) : json({ ok: false, error: 'Nothing in this session is waiting for a second.' }, 404);
}

export async function POST(request: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  // JSON only: a cross-site form cannot send application/json without a CORS preflight.
  const ctype = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (ctype !== 'application/json') return json({ ok: false, error: 'Send JSON.' }, 415);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const question = typeof body?.question === 'string' ? body.question.slice(0, 10) : '';
  const action = body?.action;
  if (action !== 'second' && action !== 'withdraw') return json({ ok: false, error: 'Send action "second" or "withdraw".' }, 400);
  await primeSessionState();
  const r = await setSecond(slug, question, action === 'second');
  return r.ok ? json(r.view) : json({ ok: false, code: r.code, error: r.error }, r.status);
}
