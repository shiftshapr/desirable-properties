'use client';

import { useEffect, useState } from 'react';
import { GROUP_SIZES, TIMINGS, WORKFLOWS } from '@/lib/north-star';
import type { InterestRow } from '@/lib/north-star.server';

const FILTERS: [string, string][] = [['new', 'To answer'], ['contacted', 'Contacted'], ['closed', 'Closed'], ['', 'All']];
const ACTIONS = { contacted: 'Mark contacted', closed: 'Close', new: 'Back to answer' } as const;
const label = (options: readonly (readonly [string, string])[], key: string) => options.find(([k]) => k === key)?.[1] ?? '';

/** Groups that filled in the form on /north-star. Private: nothing here shows on the site. */
export default function NorthStarInterestPanel() {
  const [filter, setFilter] = useState('new');
  const [rows, setRows] = useState<InterestRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/north-star${filter ? `?status=${filter}` : ''}`, { cache: 'no-store' })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.message || body.error || `Error ${res.status}`);
        if (cancelled) return;
        setRows(body.interest);
        setError(body.database ? null : 'Postgres is not configured, so responses can’t be saved.');
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : 'Failed to load'));
    return () => {
      cancelled = true;
    };
  }, [filter, reload]);

  async function setStatus(id: string, status: string) {
    setBusy(id);
    try {
      const res = await fetch('/api/admin/north-star', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">North Star interest</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-400">
          Groups that want to use the workflows, from the form on <a href="/north-star" className="text-cyan-300">/north-star</a>.
          Only site admins see this.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        {FILTERS.map(([value, text]) => (
          <button
            key={value || 'all'}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={`rounded-full border px-3 py-1 ${filter === value ? 'border-cyan-400 bg-cyan-400/10 text-cyan-200' : 'border-slate-700 text-slate-300'}`}
          >
            {text}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-sm">
            <p className="break-words font-semibold text-white">
              {r.group}
              <span className="ml-2 text-xs font-normal text-slate-500">
                {new Date(r.createdAt).toLocaleString()} · {r.status}
                {r.handledBy ? ` by ${r.handledBy}` : ''}
              </span>
            </p>
            <p className="mt-1 break-words text-slate-300">
              {r.name}, <a href={`mailto:${r.email}`} className="text-cyan-300">{r.email}</a>
            </p>
            {r.link ? (
              <p className="mt-1 break-all">
                <a href={r.link} target="_blank" rel="noopener noreferrer nofollow" className="text-cyan-300">{r.link}</a>
              </p>
            ) : null}
            <p className="mt-2 whitespace-pre-wrap break-words text-slate-100">{r.purpose}</p>
            <p className="mt-2 text-slate-400">
              {[
                r.workflows.length ? WORKFLOWS.filter((w) => r.workflows.includes(w.key)).map((w) => w.title).join(', ') : 'No workflow picked',
                label(GROUP_SIZES, r.size),
                label(TIMINGS, r.timing),
              ].filter(Boolean).join(' · ')}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(['contacted', 'closed', 'new'] as const).filter((s) => s !== r.status).map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busy === r.id}
                  onClick={() => setStatus(r.id, s)}
                  className={`rounded px-3 py-1 disabled:opacity-50 ${s === 'contacted' ? 'bg-cyan-500 font-medium text-slate-950' : 'border border-slate-700 text-slate-200'}`}
                >
                  {ACTIONS[s]}
                </button>
              ))}
            </div>
          </li>
        ))}
        {!rows.length ? <li className="text-sm text-slate-500">Nothing here.</li> : null}
      </ul>
    </div>
  );
}
