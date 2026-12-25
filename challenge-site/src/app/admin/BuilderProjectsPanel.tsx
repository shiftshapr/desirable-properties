'use client';

import { useEffect, useState } from 'react';
import type { BuilderProjectRow } from '@/lib/builder-projects.server';

const FILTERS: [string, string][] = [['new', 'To review'], ['approved', 'On the page'], ['declined', 'Declined'], ['', 'All']];
const ACTIONS = { approved: 'Approve', declined: 'Decline', new: 'Back to review' } as const;

/** Projects registered on /builders. Approving one puts it on the page; declining takes it off. */
export default function BuilderProjectsPanel() {
  const [filter, setFilter] = useState('new');
  const [projects, setProjects] = useState<BuilderProjectRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/builder-projects${filter ? `?status=${filter}` : ''}`, { cache: 'no-store' })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.message || body.error || `Error ${res.status}`);
        if (cancelled) return;
        setProjects(body.projects);
        setError(body.database ? null : 'Postgres is not configured, so projects can’t be saved.');
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : 'Failed to load'));
    return () => {
      cancelled = true;
    };
  }, [filter, reload]);

  async function setStatus(id: string, status: string) {
    setBusy(id);
    try {
      const res = await fetch('/api/admin/builder-projects', {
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
        <h2 className="text-xl font-semibold text-white">Builder projects</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-400">
          Projects people registered on <a href="/builders#projects" className="text-cyan-300">/builders</a>. Open the links
          before you approve one. It shows on the page as soon as you do.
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
        {projects.map((p) => (
          <li key={p.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-sm">
            <p className="font-semibold text-white">
              {p.name}
              <span className="ml-2 text-xs font-normal text-slate-500">
                {new Date(p.createdAt).toLocaleString()} · {p.status}
                {p.reviewedBy ? ` by ${p.reviewedBy}` : ''}
              </span>
            </p>
            {p.builder ? <p className="mt-1 text-slate-400">By {p.builder}</p> : null}
            <p className="mt-2 text-slate-100">{p.summary}</p>
            <p className="mt-2 text-slate-300">{p.dps.map((dp) => `DP${dp}`).join(', ')}</p>
            {[p.repoUrl, p.linkUrl].filter(Boolean).map((url) => (
              <p key={url} className="mt-1 break-all">
                <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="text-cyan-300">
                  {url}
                </a>
              </p>
            ))}
            {p.contact ? <p className="mt-2 text-slate-400">Contact (private): {p.contact}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {(['approved', 'declined', 'new'] as const).filter((s) => s !== p.status).map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busy === p.id}
                  onClick={() => setStatus(p.id, s)}
                  className={`rounded px-3 py-1 disabled:opacity-50 ${s === 'approved' ? 'bg-cyan-500 font-medium text-slate-950' : 'border border-slate-700 text-slate-200'}`}
                >
                  {s === 'declined' && p.status === 'approved' ? 'Take off the page' : ACTIONS[s]}
                </button>
              ))}
            </div>
          </li>
        ))}
        {!projects.length ? <li className="text-sm text-slate-500">No projects here.</li> : null}
      </ul>
    </div>
  );
}
