'use client';

import { useEffect, useState } from 'react';
import type { SecondingView } from '@/lib/sessions/seconding-core';
import SecondedBy from './SecondedBy';
import { landOn, sendSecond } from './second-client';

type Q = SecondingView['questions'][number];

/**
 * "I second this" for one draft question that nobody has seconded yet. Re-read in the browser with the visitor's own
 * sign-in, so a page left open still shows the live state. Once seconded, the question is on the draft ballot.
 */
export default function SecondButton({
  slug,
  initial,
  state: givenState,
  signedIn: givenSignedIn,
  signInHref,
}: {
  slug: string;
  initial: Q;
  state: SecondingView['state'];
  signedIn: boolean;
  signInHref: string;
}) {
  const [q, setQ] = useState<Q>(initial);
  const [state, setState] = useState(givenState);
  const [signedIn, setSignedIn] = useState(givenSignedIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const take = (v: SecondingView) => {
    const next = v.questions.find((x) => x.key === initial.key);
    if (next) setQ(next);
    setState(v.state);
    setSignedIn(v.viewer.signedIn);
  };

  useEffect(() => {
    let live = true;
    fetch(`/api/sessions/${encodeURIComponent(slug)}/seconds`, { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((v: SecondingView | null) => {
        if (live && v && Array.isArray(v.questions)) take(v);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function second() {
    setBusy(true);
    setError(null);
    const r = await sendSecond(slug, initial.key, 'second');
    if (r.ok) return landOn(r.view, initial.key);
    setError(r.error);
    setBusy(false);
  }

  const n = q.seconders.length;
  return (
    <div className="mt-3 border-t border-slate-800 pt-2 text-sm" aria-label={`Seconds, question ${q.n}`}>
      {n ? (
        // Seconded since this page was loaded: the next load lists it on the draft ballot only.
        <p className="text-emerald-300">
          Seconded by <SecondedBy seconders={q.seconders} />. It is now{' '}
          <a href={`#draft-ballot-${q.key}`} className="underline underline-offset-2">on the draft ballot</a>.
        </p>
      ) : (
        <p className="text-amber-200">
          {state === 'closed' ? 'Not seconded by the end of the review: it stays off the ballot.' : 'Waiting for a second.'}
        </p>
      )}
      {state === 'open' && !n ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {!signedIn ? (
            <a href={signInHref} className="rounded-lg bg-cyan-300 px-4 py-2 font-semibold text-slate-950 no-underline hover:bg-cyan-200">
              Sign in to second this
            </a>
          ) : q.ownProposal ? (
            <span className="text-slate-400">This is your proposal: it needs a second from another participant.</span>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void second()}
              className="rounded-lg bg-cyan-300 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-200 disabled:opacity-50"
            >
              I second this
            </button>
          )}
          {error ? <span role="alert" className="text-red-300">{error}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
