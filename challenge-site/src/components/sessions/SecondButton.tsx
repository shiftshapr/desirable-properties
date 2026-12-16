'use client';

import { useEffect, useState } from 'react';
import type { SecondingView } from '@/lib/sessions/seconding-core';

type Q = SecondingView['questions'][number];

/**
 * Who has seconded one draft question, and "I second this" / "Withdraw my second" while the review is open. Re-read
 * in the browser with the visitor's own sign-in, so a cached page still shows the live list.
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

  async function send(action: 'second' | 'withdraw') {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${encodeURIComponent(slug)}/seconds`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: initial.key, action }),
      });
      const json = (await res.json()) as SecondingView | { ok: false; error?: string };
      if ('questions' in json) take(json);
      else setError(json.error || 'That did not work. Reload the page and try again.');
    } catch {
      setError('Could not reach the site. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const n = q.seconders.length;
  const who = n ? q.seconders.map((s) => s.name).join(', ') : null;
  return (
    <div className="mt-3 border-t border-slate-800 pt-2 text-sm" aria-label={`Seconds, question ${q.n}`}>
      <p className={n ? 'text-emerald-300' : 'text-amber-200'}>
        {state === 'closed'
          ? n
            ? `Seconded during the review by ${who}: it goes to council screening and the ballot.`
            : 'Not seconded by the end of the review: it stays off the ballot.'
          : n
            ? `Seconded by ${who}: it goes to council screening and the ballot.`
            : 'Waiting for a second.'}
      </p>
      {state === 'open' ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {!signedIn ? (
            <a href={signInHref} className="rounded-lg bg-cyan-300 px-4 py-2 font-semibold text-slate-950 no-underline hover:bg-cyan-200">
              Sign in to second this
            </a>
          ) : q.ownProposal ? (
            <span className="text-slate-400">This is your proposal: it needs a second from another participant.</span>
          ) : q.mine ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void send('withdraw')}
              className="rounded-lg border border-slate-600 px-4 py-2 font-semibold text-slate-100 hover:border-cyan-600 disabled:opacity-50"
            >
              Withdraw my second
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void send('second')}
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
