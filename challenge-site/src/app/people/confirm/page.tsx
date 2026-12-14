import type { Metadata } from 'next';
import Link from 'next/link';
import { peekConfirm } from '@/lib/introductions-store.server';

export const metadata: Metadata = { title: 'Confirm your introduction change – Desirable Properties', robots: { index: false } };
export const dynamic = 'force-dynamic';

const DONE: Record<string, string> = {
  applied: 'Done. The introductions page now shows your change.',
  review: 'Thank you, that is confirmed. Your text needs a quick look before it goes on the page; it will be soon.',
  invalid: 'This link has already been used or has expired. You can send a new request from the introductions page.',
  no_database: 'This could not be saved right now. Please try the link again later.',
};

export default async function ConfirmIntroPage({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token = '', done = '' } = await searchParams;
  const pending = done ? null : await peekConfirm(token.slice(0, 200));
  return (
    <main className="mx-auto w-full min-w-0 max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="text-2xl font-bold text-white">Your introduction</h1>
      {done ? (
        <p className="mt-4 text-lg text-slate-300">{DONE[done] || DONE.invalid}</p>
      ) : pending ? (
        <form method="post" action="/api/introductions/confirm" className="mt-4 space-y-4">
          <input type="hidden" name="token" value={token} />
          <p className="text-lg text-slate-300">
            {pending.kind === 'remove'
              ? `Take ${pending.name}'s introduction off the page?`
              : `Change ${pending.name}'s introduction to this?`}
          </p>
          {pending.kind === 'correct' && pending.proposed ? (
            <p className="whitespace-pre-wrap rounded-lg border border-slate-700 bg-slate-900/50 p-4 text-slate-200">{pending.proposed}</p>
          ) : null}
          <button type="submit" className="rounded-lg bg-cyan-700 px-5 py-2.5 font-medium text-white hover:bg-cyan-600">
            Confirm
          </button>
        </form>
      ) : (
        <p className="mt-4 text-lg text-slate-300">{DONE.invalid}</p>
      )}
      <p className="mt-8">
        <Link href="/people" className="text-cyan-300 hover:text-cyan-200">
          ← Back to the introductions
        </Link>
      </p>
    </main>
  );
}
