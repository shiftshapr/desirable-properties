'use client';

import { useEffect, useState } from 'react';
import type { Introduction } from '@/lib/introductions-core';
import type { IntroRequestRow } from '@/lib/introductions-store.server';

const FILTERS: [string, string][] = [['new', 'To review'], ['applied', 'Applied'], ['dismissed', 'Dismissed'], ['', 'All']];

/** /people: correction and removal requests, and every introduction (hidden ones too) with a quick editor. */
export default function IntroductionsPanel() {
  const [filter, setFilter] = useState('new');
  const [entries, setEntries] = useState<Introduction[] | null>(null);
  const [requests, setRequests] = useState<IntroRequestRow[]>([]);
  const [withContact, setWithContact] = useState<string[]>([]);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/introductions${filter ? `?status=${filter}` : ''}`, { cache: 'no-store' })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.message || body.error || `Error ${res.status}`);
        if (!cancelled) {
          setEntries(body.entries);
          setRequests(body.requests);
          setWithContact(body.withContact || []);
          setError(body.database ? null : 'Postgres is not configured: showing the seed only; nothing can be saved.');
        }
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : 'Failed to load'));
    return () => {
      cancelled = true;
    };
  }, [filter, reload]);

  async function patch(key: string, body: Record<string, unknown>) {
    setBusy(key);
    try {
      const res = await fetch('/api/admin/introductions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.message || out.error || `Error ${res.status}`);
      setReload((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setBusy(null);
    }
  }

  const bySlug = new Map((entries || []).map((e) => [e.slug, e]));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">Introductions</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-400">
          The <a href="/people" className="text-cyan-300">/people</a> page. box2 adds new introductions and updates after
          each session. When an entry has a confirm address (the email the person registered with, never shown), their
          request goes to them as a confirm link and applies itself when they click. Requests here had no address, or
          need a look: check they come from the person before acting.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        {FILTERS.map(([value, label]) => (
          <button
            key={value || 'all'}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={`rounded-full border px-3 py-1 ${filter === value ? 'border-cyan-400 bg-cyan-400/10 text-cyan-200' : 'border-slate-700 text-slate-300'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}

      <ul className="space-y-3">
        {requests.map((r) => (
          <li key={r.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-sm">
            <p className="font-semibold text-white">
              {bySlug.get(r.slug)?.name || r.slug}{' '}
              <span className={`ml-1 rounded px-2 py-0.5 text-xs ${r.kind === 'remove' ? 'bg-rose-400/15 text-rose-200' : 'bg-amber-400/15 text-amber-200'}`}>
                {r.kind === 'remove' ? 'Asked to be removed' : 'Correction'}
              </span>
              <span className="ml-2 text-xs font-normal text-slate-500">
                {new Date(r.createdAt).toLocaleString()} · {r.status}
                {r.reviewedBy ? ` by ${r.reviewedBy}` : ''}
              </span>
            </p>
            {r.proposed ? <p className="mt-2 whitespace-pre-wrap text-slate-100">{r.proposed}</p> : null}
            {r.note ? <p className="mt-2 whitespace-pre-wrap text-slate-300">Note: {r.note}</p> : null}
            {r.contact ? <p className="mt-2 text-slate-400">Contact (private): {r.contact}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {r.kind === 'correct' && r.proposed ? (
                <button type="button" disabled={busy === r.id}
                  onClick={async () => { await patch(r.id, { slug: r.slug, intro: r.proposed }); await patch(r.id, { requestId: r.id, status: 'applied' }); }}
                  className="rounded bg-cyan-500 px-3 py-1 font-medium text-slate-950 disabled:opacity-50">
                  Use their text
                </button>
              ) : null}
              {r.kind === 'remove' && r.status !== 'applied' ? (
                <button type="button" disabled={busy === r.id}
                  onClick={async () => { await patch(r.id, { slug: r.slug, hidden: true }); await patch(r.id, { requestId: r.id, status: 'applied' }); }}
                  className="rounded bg-rose-400 px-3 py-1 font-medium text-slate-950 disabled:opacity-50">
                  Take it down
                </button>
              ) : null}
              {(['applied', 'dismissed', 'new'] as const).filter((s) => s !== r.status).map((s) => (
                <button key={s} type="button" disabled={busy === r.id} onClick={() => patch(r.id, { requestId: r.id, status: s })}
                  className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-50">
                  {s === 'applied' ? 'Mark applied' : s === 'dismissed' ? 'Dismiss' : 'Back to review'}
                </button>
              ))}
            </div>
          </li>
        ))}
        {!requests.length ? <li className="text-sm text-slate-500">No requests here.</li> : null}
      </ul>

      <h3 className="pt-2 text-lg font-semibold text-white">All introductions</h3>
      <ul className="space-y-3">
        {entries?.map((e) => (
          <li key={e.slug} className={`rounded-lg border p-4 text-sm ${e.hidden ? 'border-rose-900/60 bg-rose-950/10' : 'border-slate-800 bg-slate-950/60'}`}>
            <p className="font-semibold text-white">
              {e.name} <span className="font-normal text-slate-500">· {e.session} · {e.updates.length} update(s){e.hidden ? ' · hidden' : ''}</span>
            </p>
            <textarea
              value={drafts[e.slug] ?? e.intro}
              onChange={(ev) => setDrafts((d) => ({ ...d, [e.slug]: ev.target.value }))}
              rows={4}
              className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" disabled={busy === e.slug || (drafts[e.slug] ?? e.intro) === e.intro}
                onClick={() => patch(e.slug, { slug: e.slug, intro: drafts[e.slug] })}
                className="rounded bg-cyan-500 px-3 py-1 font-medium text-slate-950 disabled:opacity-40">
                Save text
              </button>
              <input
                type="email"
                placeholder={withContact.includes(e.slug) ? 'Confirm address on file (type to replace)' : 'Confirm address (private)'}
                value={emails[e.slug] ?? ''}
                onChange={(ev) => setEmails((d) => ({ ...d, [e.slug]: ev.target.value }))}
                className="min-w-[16rem] rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
              />
              <button type="button" disabled={busy === e.slug || !(emails[e.slug] ?? '').trim()}
                onClick={async () => { await patch(e.slug, { slug: e.slug, contactEmail: emails[e.slug] }); setEmails((d) => ({ ...d, [e.slug]: '' })); }}
                className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40">
                Save address
              </button>
              <span className="self-center text-xs text-slate-500">{withContact.includes(e.slug) ? 'has confirm address' : 'no confirm address'}</span>
              <button type="button" disabled={busy === e.slug} onClick={() => patch(e.slug, { slug: e.slug, hidden: !e.hidden })}
                className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-50">
                {e.hidden ? 'Show on page' : 'Hide from page'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
