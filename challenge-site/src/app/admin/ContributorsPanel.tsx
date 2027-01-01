'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BACKGROUNDS, type Background } from '@/lib/contributors-core';
import type { adminOverview } from '@/lib/contributors.server';

type Overview = Awaited<ReturnType<typeof adminOverview>>;

/** /p: people we could not match by ourselves, where each page stands, and the background count. */
export default function ContributorsPanel() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let stale = false;
    fetch('/api/admin/contributors', { cache: 'no-store' })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.message || body.error || `Error ${res.status}`);
        if (!stale) setData(body);
      })
      .catch((e) => !stale && setError(e instanceof Error ? e.message : 'Failed to load'));
    return () => {
      stale = true;
    };
  }, [reload]);

  async function patch(body: object) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/contributors', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const out = await res.json();
      if (!res.ok) throw new Error(out.message || out.error || `Error ${res.status}`);
      setReload((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setBusy(false);
    }
  }

  const btn = 'rounded border border-slate-600 px-3 py-1 text-sm text-white hover:border-slate-400 disabled:opacity-60';
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">Contributors</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-400">
          The <Link href="/p" className="text-cyan-300">/p</Link> pages. Most people are matched by themselves, from the credits their account earned
          or the address they sign in with. Below are the ones that could not be.
        </p>
      </div>
      {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
      {!data ? <p className="text-slate-400">Loading…</p> : (
        <>
          <section>
            <h3 className="font-semibold text-white">To check ({data.claims.length})</h3>
            {data.claims.length ? null : <p className="mt-1 text-sm text-slate-400">Nobody is waiting.</p>}
            <ul className="mt-2 space-y-3">
              {data.claims.map((c) => (
                <li key={c.id} className="rounded-lg border border-slate-800 p-4 text-sm text-slate-300">
                  <p><strong className="text-white">{c.account.name}</strong> ({c.account.email || 'no address'}) says they are <a href={`/p/${c.slug}`} className="text-cyan-300">{c.name}</a></p>
                  {c.note ? <p className="mt-1 whitespace-pre-line">{c.note}</p> : null}
                  <div className="mt-2 flex gap-2">
                    <button type="button" disabled={busy} className={btn} onClick={() => void patch({ claimId: c.id, accept: true })}>Yes, it is them</button>
                    <button type="button" disabled={busy} className={btn} onClick={() => void patch({ claimId: c.id, accept: false })}>No</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="font-semibold text-white">Pages</h3>
            <p className="mt-1 text-sm text-slate-400">
              {data.total} people; {data.pages.filter((p) => p.ownerVia).length} have taken their page, {data.pages.filter((p) => p.published).length} have published more.
            </p>
            <ul className="mt-2 divide-y divide-slate-800 text-sm text-slate-300">
              {data.pages.map((p) => (
                <li key={p.slug} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <a href={`/p/${p.slug}`} className="text-cyan-300">{p.slug}</a>{' '}
                    {[p.ownerVia && `theirs (${p.ownerVia})`, p.published && 'published', p.hasDraft && 'draft waiting', p.hasDraftPhoto && 'photo waiting', p.hasAddress && 'address on file', p.hidden && 'taken down'].filter(Boolean).join(', ')}
                  </span>
                  {p.ownerVia ? (
                    <button type="button" disabled={busy} className={btn} onClick={() => window.confirm(`Release ${p.slug}? Everything added to the page is deleted.`) && void patch({ release: p.slug })}>Release</button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="font-semibold text-white">Background ({data.backgrounds.answered} answered)</h3>
            <ul className="mt-2 text-sm text-slate-300">
              {(Object.keys(BACKGROUNDS) as Background[]).map((b) => <li key={b}>{BACKGROUNDS[b]}: {data.backgrounds.counts[b]}</li>)}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
