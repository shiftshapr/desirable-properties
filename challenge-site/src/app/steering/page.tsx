import type { Metadata } from 'next';
import { pageOpenGraph } from '@/lib/site-metadata';
import SteeringNotes from '@/components/steering/SteeringNotes';
import SteeringOverview from '@/components/steering/SteeringOverview';
import Link from 'next/link';
import { readSession } from '@/lib/auth-session';
import { viewerIsSteering } from '@/lib/steering-notes.server';
import { fetchAckRequestSummary } from '@/lib/ack-request.server';
import { loadAckRequests } from '@/lib/v11-front-matter.server';
import BookReviewPanel from '@/components/steering/BookReviewPanel';
import { loadBookReview } from '@/lib/book-review.server';
import V11SteeringTodo from '@/components/steering/V11SteeringTodo';
import { storedTitles } from '@/lib/pads/proposal-pad.server';
import { openingFilter } from '@/lib/v11-steering-core';
import { loadV11Todo } from '@/lib/v11-steering.server';
import V11SignInRefresh from '@/components/steering/V11SignInRefresh';
import { signInTokenStale } from '@/lib/signin-token';

export const metadata: Metadata = {
  title: 'Steering – Desirable Properties',
  description:
    'What is still open for the next version of The Layered Web, and the open record of how Version 1.0 was decided.',
  openGraph: pageOpenGraph({
    title: 'Steering the Desirable Properties',
    description:
      'What is still open for the next version of The Layered Web, and the open record of how Version 1.0 was decided.',
    path: '/steering',
  }),
};

type SearchParams = Promise<{ version?: string; stage?: string; show?: string | string[] }>;

/** The version in progress by default (owner, 17 Dec 2026); ?version=1.0, or a ?stage= link into the record, opens Version 1.0. */
function VersionSwitch({ version, current }: { version: string; current: string | null }) {
  const tab = (v: string, label: string) => (
    <Link
      href={v === '1.0' ? '/steering?version=1.0' : '/steering'}
      aria-current={version === v ? 'page' : undefined}
      className={`rounded-md px-3 py-1.5 text-sm font-medium ${
        version === v ? 'bg-violet-600 text-white' : 'text-slate-300 hover:text-white'
      }`}
    >
      {label}
    </Link>
  );
  return (
    <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900/60 p-1" role="navigation" aria-label="Version">
      {current ? tab(current, `Version ${current} · in progress`) : tab('', 'In progress')}
      {tab('1.0', 'Version 1.0 · decided')}
    </div>
  );
}

async function InProgressPage({ show }: { show: string | string[] | undefined }) {
  const session = await readSession();
  const [todo, titleOf, ackRequests, bookReview] = await Promise.all([
    loadV11Todo(session?.idToken ?? null),
    storedTitles().catch(() => () => null),
    loadAckRequests(session?.idToken ?? null),
    loadBookReview(session?.idToken ?? null).catch(() => null),
  ]);
  const version = todo?.version || bookReview?.edition.id || null;
  const name = version ? `Version ${version}` : 'the next version';
  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <VersionSwitch version={version || ''} current={version} />
      <header className="mt-6 border-b border-slate-800 pb-6">
        <p className="text-sm font-medium uppercase tracking-[0.15em] text-violet-300">{name} · steering</p>
        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">What is left for {name}</h1>
        <p className="mt-4 max-w-3xl text-base text-slate-300">
          Every proposal still open on the 24 Desirable Properties, the front matter, and the Contents, in one list. Each one says
          what kind of change it is, who decides it, and how close it is to done. If you decide, you see what is
          waiting on you first. Glossary terms are marked in teal.
        </p>
        {session?.userId ? null : (
          <p className="mt-4 text-sm text-slate-400">
            <Link href="/login?next=%2Fsteering" className="text-cyan-300 underline hover:text-cyan-200">
              Sign in
            </Link>{' '}
            to see what is waiting on you and approve from this page.
          </p>
        )}
      </header>
      {session?.userId && signInTokenStale(session.idToken) ? <V11SignInRefresh /> : null}
      {bookReview ? <BookReviewPanel initial={bookReview} signedIn={Boolean(session?.userId)} /> : null}
      <V11SteeringTodo todo={todo} filter={openingFilter(todo, show)} signedIn={Boolean(session?.userId)} titleOf={titleOf} ackRequests={ackRequests} />
    </main>
  );
}

export const dynamic = 'force-dynamic';

export default async function SteeringPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  if (params.version !== '1.0' && !params.stage) return <InProgressPage show={params.show} />;
  const session = await readSession();
  const [steering, ackRequests] = session?.idToken
    ? await Promise.all([viewerIsSteering(session.idToken), fetchAckRequestSummary(session.idToken)])
    : [false, null];
  return (
    <main className="mx-auto w-full min-w-0 max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <VersionSwitch version="1.0" current={null} />
      <header className="mt-6 border-b border-slate-800 pb-6">
        <p className="text-sm font-medium uppercase tracking-[0.15em] text-violet-300">Version 1.0 · the steering record</p>
        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">How Version 1.0 was decided</h1>
        <p className="mt-4 max-w-3xl text-base text-slate-300 sm:text-lg">
          The Layered Web was written in the open, and so was every decision about what went into it. This is the
          full record: each proposal, who decided it and why, and the final text of all 28 documents. Anyone can
          read it.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <Link href="/steering?stage=proposals" className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 hover:border-cyan-600">
            <p className="font-semibold text-white">Browse the proposals →</p>
            <p className="mt-1 text-sm text-slate-400">
              All 1,635, searchable: 355 from the open review and 1,280 editorial repairs after the freeze.
            </p>
          </Link>
          <Link href="/steering?stage=ledger" className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 hover:border-cyan-600">
            <p className="font-semibold text-white">Read the ledger →</p>
            <p className="mt-1 text-sm text-slate-400">What each stage decided, stage by stage, with the counts.</p>
          </Link>
          <Link href="/v1" className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 hover:border-cyan-600">
            <p className="font-semibold text-white">Get the book →</p>
            <p className="mt-1 text-sm text-slate-400">Read Version 1.0 online, download the PDF, or ask Deepi about it.</p>
          </Link>
        </div>
        <p className="mt-5 max-w-3xl rounded-xl border border-violet-800/60 bg-violet-950/20 px-4 py-3 text-sm text-slate-200">
          <span className="font-semibold text-white">Since Version 1.1</span>, the council acts as the steering committee.{' '}
          <Link href="/steering" className="text-cyan-300 underline hover:text-cyan-200">
            See what is left for the next version →
          </Link>
        </p>
        {ackRequests ? (
          <p className="mt-5 max-w-3xl rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-sm text-slate-300">
            <span className="font-semibold text-white">Acknowledgements requests:</span>{' '}
            {ackRequests.newCount === 0
              ? 'none new.'
              : `${ackRequests.newCount} new ${ackRequests.newCount === 1 ? 'request' : 'requests'} to review.`}{' '}
            <a href={ackRequests.reviewUrl} className="text-cyan-300 underline hover:text-cyan-200">
              Review on Gov Hub →
            </a>
          </p>
        ) : null}
        <details className="mt-5 max-w-3xl text-sm text-slate-400">
          <summary className="cursor-pointer text-slate-300 hover:text-white">How the steering committee worked</summary>
          <p className="mt-2">
            After the November 9 freeze, every open proposal on the 24 DPs and the front matter got a recorded
            decision. Two steering members had to agree on the same decision (and, to accept a revision, the same
            text) before it was carried out. The work ran in four stages: proposal review, a cross-DP check, a style
            pass, and a final read ending in two sign-offs on each document. Each closed stage keeps its full record
            below. Voting and the steering chat are for steering members; everything else is public.
          </p>
        </details>
      </header>
      <SteeringOverview signedIn={Boolean(session?.userId)} steering={steering} />
      {steering ? <SteeringNotes /> : null}
    </main>
  );
}
