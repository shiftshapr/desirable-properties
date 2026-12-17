import type { Metadata } from 'next';
import Link from 'next/link';
import { readSession } from '@/lib/auth-session';
import { DP_BOOK_ORIGIN, GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { padHref } from '@/lib/pads/proposal-pad-core';
import { storedTitles } from '@/lib/pads/proposal-pad.server';
import type { AckRequestItem } from '@/lib/v11-front-matter-core';
import { loadAckRequests, loadFrontMatterReview } from '@/lib/v11-front-matter.server';

export const metadata: Metadata = {
  title: 'Version 1.1 steering: front matter – Desirable Properties',
  description:
    'The DP council, acting as the Version 1.1 steering committee, reviews and edits the proposals for the book’s front matter, the Contents included.',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

function firstWords(text: string | null | undefined, n = 22): string {
  const words = String(text || '').replace(/[#*_>`]/g, ' ').split(/\s+/).filter(Boolean);
  return words.length ? `${words.slice(0, n).join(' ')}${words.length > n ? '…' : ''}` : '';
}

/**
 * /steering/v1-1: the Version 1.1 steering committee's front-matter review (owner, 11 Dec 2026). The DP council is
 * the steering committee; two members agreeing on a decision (and, for an edit, on the same text) carry it out on
 * Gov Hub. Anyone can read this page and propose a change; only council members decide.
 */
/**
 * Requests sent with the Acknowledgements request form, for steering members only (they hold private details, so
 * Gov Hub lists them to reviewers alone). Deciding stays on Gov Hub's review page; an accepted request stays here
 * until its change is in the text and the request is marked Done.
 */
function AckRequestsBlock({ items, reviewUrl }: { items: AckRequestItem[]; reviewUrl: string }) {
  return (
    <div className="mt-4 rounded-lg border border-amber-800/60 bg-amber-950/20 p-4">
      <h3 className="text-base font-semibold text-amber-100">
        Requests from the acknowledgements form ({items.length})
      </h3>
      <p className="mt-1 text-sm text-amber-100/80">
        Only steering members see these. Decide each one on Gov Hub; once accepted, its change still has to be made in
        the text above, and the request is marked Done when it is.
      </p>
      <ul className="mt-3 divide-y divide-amber-900/50">
        {items.map((r) => (
          <li key={r.id} className="py-3 text-sm text-slate-200">
            <p>
              <span className="font-semibold text-white">{r.requestedName || r.currentName || 'Someone'}</span>
              <span className="text-slate-400">
                {' '}
                · {r.kindLabel}
                {r.currentName && r.requestedName && r.currentName !== r.requestedName
                  ? ` (listed now as ${r.currentName})`
                  : ''}
                {' '}· {r.reference}
              </span>
              <span
                className={`ml-2 rounded px-2 py-0.5 text-xs ${
                  r.status === 'new' ? 'bg-amber-500/20 text-amber-200' : 'bg-emerald-500/20 text-emerald-200'
                }`}
              >
                {r.status === 'new' ? 'Needs a decision' : 'Accepted, not in the text yet'}
              </span>
            </p>
            {r.callForInput || r.targetList ? (
              <p className="mt-1 text-slate-400">
                {[r.callForInput, r.targetList ? `List: ${r.targetList}` : null].filter(Boolean).join(' · ')}
              </p>
            ) : null}
            {r.contribution ? <p className="mt-1 text-slate-300">“{r.contribution}”</p> : null}
            {r.contributionUrl ? (
              <a href={r.contributionUrl} className="mt-1 inline-block text-cyan-300 underline hover:text-cyan-200" rel="noopener noreferrer">
                Their evidence link
              </a>
            ) : null}
            {r.nextStep ? <p className="mt-1 text-xs text-slate-400">Next step: {r.nextStep}</p> : null}
          </li>
        ))}
      </ul>
      <a href={reviewUrl} className="mt-2 inline-block font-semibold text-cyan-300 underline hover:text-cyan-200">
        Decide on Gov Hub
      </a>
    </div>
  );
}

export default async function SteeringV11Page() {
  const session = await readSession();
  const [review, titleOf, ackRequests] = await Promise.all([
    loadFrontMatterReview(session?.idToken ?? null),
    storedTitles().catch(() => () => null),
    loadAckRequests(session?.idToken ?? null),
  ]);
  const ackReviewUrl = `${GOVHUB_PUBLIC_BASE_URL}${ackRequests?.reviewPath || '/dp/acknowledgements/requests/'}`;
  const totalOpen = review.documents.reduce((n, d) => n + d.open, 0);
  const hasContents = review.documents.some((d) => d.key === 'Contents');
  return (
    <main className="mx-auto w-full min-w-0 max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Link href="/steering" className="text-sm text-cyan-300 hover:text-cyan-200">
        ← Everything left for Version 1.1
      </Link>
      <header className="mt-4 border-b border-slate-800 pb-6">
        <p className="text-sm font-medium uppercase tracking-[0.15em] text-violet-300">Version 1.1 · steering committee</p>
        <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">Front matter and Contents review</h1>
        <p className="mt-4 max-w-3xl text-base text-slate-300">
          For Version 1.0, a steering committee made the final decisions on what went into the book. For Version 1.1,
          the council acts as the steering committee. Here the council reviews and edits the proposals for the
          book&apos;s front matter, the Contents included. Each decision is carried out once {review.votesNeeded} members
          agree on it, and on the same wording when they edit a proposal.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <p className="text-sm text-slate-400">Open proposals</p>
            <p className="mt-1 text-2xl font-semibold text-white">{totalOpen}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 sm:col-span-2">
            <p className="text-sm text-slate-400">
              Steering committee{review.source === 'council' ? ' (the council)' : ''}
            </p>
            <p className="mt-1 text-sm text-white">
              {review.members.length ? review.members.join(', ') : 'Not available right now.'}
            </p>
          </div>
        </div>
        {session?.userId ? (
          review.viewerIsSteering ? (
            <p className="mt-5 rounded-xl border border-emerald-800/60 bg-emerald-950/20 px-4 py-3 text-sm text-emerald-100">
              You are on the steering committee. Open a document below to accept, edit, decline or defer its proposals.
            </p>
          ) : (
            <p className="mt-5 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-sm text-slate-300">
              Only council members decide here. You can read every proposal and propose a change of your own.
            </p>
          )
        ) : (
          <p className="mt-5 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-sm text-slate-300">
            <Link href="/login?next=%2Fsteering%2Fv1-1" className="text-cyan-300 underline hover:text-cyan-200">
              Sign in
            </Link>{' '}
            as a council member to decide proposals.
          </p>
        )}
      </header>

      <section className="mt-8 space-y-5" aria-label="Front-matter documents">
        {review.documents.map((doc) => (
          <article key={doc.mlNumber} className="rounded-xl border border-slate-800 bg-slate-950/40 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-xl font-semibold text-white">
                {doc.key === 'Contents' ? 'Contents (table of contents)' : doc.title}
              </h2>
              <span className="text-sm text-slate-400">
                {doc.open === 0 ? 'No open proposals' : `${doc.open} open ${doc.open === 1 ? 'proposal' : 'proposals'}`}
              </span>
            </div>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              {review.viewerIsSteering ? (
                <Link href={`/steering/${doc.mlNumber}`} className="font-semibold text-cyan-300 underline hover:text-cyan-200">
                  Review and decide
                </Link>
              ) : null}
              {doc.rail ? (
                <a href={`${DP_BOOK_ORIGIN}/viewer/${doc.rail}`} className="text-cyan-300 underline hover:text-cyan-200">
                  Read it in the book
                </a>
              ) : null}
              <a
                href={`${GOVHUB_PUBLIC_BASE_URL}/doc/draft/${doc.mlNumber}/`}
                className="text-cyan-300 underline hover:text-cyan-200"
              >
                Propose a change
              </a>
            </p>
            {doc.proposals.length ? (
              <ul className="mt-4 divide-y divide-slate-800 border-t border-slate-800">
                {doc.proposals.map((p) => (
                  <li key={p.id} className="py-3 text-sm">
                    <Link href={padHref(p.id)} className="font-medium text-white underline hover:text-cyan-200">
                      {titleOf(p.id) || firstWords(p.proposed_text, 12) || 'Proposal'}
                    </Link>
                    <span className="text-slate-400">{p.author_name ? ` · ${p.author_name}` : ''}</span>
                    {p.rationale ? <p className="mt-1 text-slate-400">{firstWords(p.rationale)}</p> : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {doc.key === 'Acknowledgements' && ackRequests && ackRequests.items.length ? (
              <AckRequestsBlock items={ackRequests.items} reviewUrl={ackReviewUrl} />
            ) : null}
          </article>
        ))}
        {!hasContents ? (
          <article className="rounded-xl border border-slate-800 bg-slate-950/40 p-5">
            <h2 className="text-xl font-semibold text-white">Contents (table of contents)</h2>
            <p className="mt-2 text-sm text-slate-300">
              The Contents document is being set up on Gov Hub so changes to it can be proposed and decided here.
              Until then, read the current{' '}
              <a href={`${DP_BOOK_ORIGIN}/viewer/contents`} className="text-cyan-300 underline hover:text-cyan-200">
                Contents page
              </a>
              .
            </p>
          </article>
        ) : null}
      </section>

      <details className="mt-8 max-w-3xl text-sm text-slate-400">
        <summary className="cursor-pointer text-slate-300 hover:text-white">How a decision is carried out</summary>
        <p className="mt-2">
          Each council member records a decision on a proposal: accept it, accept it with edited wording, decline it,
          or defer it to a later version. Once {review.votesNeeded} members agree, Gov Hub carries the decision out on
          the document&apos;s working revision, and a member publishes it. An accepted change to the Contents is then
          carried into the book&apos;s page order and titles. The Desirable Properties chapters stay with their
          co-editors until the Version 1.1 freeze.
        </p>
      </details>
    </main>
  );
}
