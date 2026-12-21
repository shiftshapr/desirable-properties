import { stopReplyEmails } from '@/lib/meeting-notes/store.server';

/** The stop link in a reply email (GET from the link, POST for one-click unsubscribe). Forgets the address. */
export const dynamic = 'force-dynamic';

async function stop(request: Request) {
  const token = new URL(request.url).searchParams.get('t') || '';
  const ok = await stopReplyEmails(token).catch(() => false);
  const msg = ok
    ? 'Done. You will get no more emails about replies to this note.'
    : 'That link did not match a note. If you still get emails, reply to one and we will stop them.';
  return new Response(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reply emails</title></head><body style="font-family:sans-serif;max-width:36rem;margin:3rem auto;padding:0 1rem;line-height:1.5"><h1 style="font-size:1.3rem">Reply emails</h1><p>${msg}</p><p><a href="/send-a-note">Desirable Properties: send a note</a></p></body></html>`,
    { status: ok ? 200 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
}

export const GET = stop;
export const POST = stop;
