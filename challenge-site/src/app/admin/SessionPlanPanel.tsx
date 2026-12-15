'use client';

import { useCallback, useEffect, useState } from 'react';
import { SESSION_PLAN_STATUSES, type SessionPlanRow, type SessionPlanStatus } from '@/lib/sessions/session-plan-core';

type Draft = { id?: string; date: string; subject: string; status: SessionPlanStatus; source: string; notes: string };

const EMPTY: Draft = { date: '', subject: '', status: 'proposed', source: 'admin', notes: '' };
const STATUS_STYLE: Record<SessionPlanStatus, string> = {
  confirmed: 'border-emerald-600/80 text-emerald-200',
  proposed: 'border-amber-600/80 text-amber-200',
  idea: 'border-slate-600 text-slate-300',
};

function dateLabel(d: string | null) {
  if (!d) return 'No date yet';
  return new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** /admin → Events → Session plan: every upcoming session's subject, and ideas with no date yet. */
export default function SessionPlanPanel() {
  const [rows, setRows] = useState<SessionPlanRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/session-plan', { cache: 'no-store' });
    const j = await r.json();
    if (!r.ok || !j.ok) throw new Error(j.message || `HTTP ${r.status}`);
    setRows(j.rows);
    setError(null);
  }, []);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, [load]);

  async function save() {
    if (!draft) return;
    setBusy(true);
    try {
      const r = await fetch('/api/admin/session-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...draft, date: draft.date || null }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.message || `HTTP ${r.status}`);
      setDraft(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: SessionPlanRow) {
    if (!window.confirm(`Remove "${row.subject}"?`)) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/admin/session-plan?id=${encodeURIComponent(row.id)}`, { method: 'DELETE' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const edit = (row: SessionPlanRow) =>
    setDraft({ id: row.id, date: row.date ?? '', subject: row.subject, status: row.status, source: row.source, notes: row.notes ?? '' });
  const input = 'mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-white';

  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">Session plan</h2>
        <button type="button" className="rounded bg-cyan-300 px-3 py-1 text-sm font-semibold text-slate-950 hover:bg-cyan-200" onClick={() => setDraft({ ...EMPTY })}>
          Add a subject
        </button>
      </div>
      <p className="mt-1 mb-4 text-sm text-slate-400">
        The subject of every upcoming session, and ideas with no date yet. Before each vote closes, you are emailed only
        when the next session has no confirmed subject; the deck and the session page wait for a confirmed one.
      </p>
      {error ? <p className="mb-3 rounded border border-red-700 bg-red-950/40 px-3 py-2 text-sm text-red-200">{error}</p> : null}

      {draft ? (
        <div className="mb-4 rounded-lg border border-cyan-800 bg-slate-900/70 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs text-slate-400">
              Date (blank = idea)
              <input type="date" className={input} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            </label>
            <label className="text-xs text-slate-400">
              Status
              <select className={input} value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as SessionPlanStatus })}>
                {SESSION_PLAN_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="text-xs text-slate-400">
              Source
              <input className={input} value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })} />
            </label>
          </div>
          <label className="mt-3 block text-xs text-slate-400">
            Subject
            <input className={input} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
          </label>
          <label className="mt-3 block text-xs text-slate-400">
            Notes
            <textarea rows={3} className={input} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </label>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={busy} className="rounded bg-cyan-300 px-3 py-1 text-sm font-semibold text-slate-950 hover:bg-cyan-200 disabled:opacity-50" onClick={save}>Save</button>
            <button type="button" className="rounded border border-slate-700 px-3 py-1 text-sm text-slate-300" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      ) : null}

      {!rows ? <p className="text-sm text-slate-400">Loading…</p> : null}
      <ul className="space-y-3">
        {(rows ?? []).map((row) => (
          <li key={row.id} className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm text-slate-400">{dateLabel(row.date)}</p>
              <span className={`rounded border px-1.5 text-xs ${STATUS_STYLE[row.status]}`}>{row.status}</span>
            </div>
            <p className="mt-1 font-medium text-white">{row.subject}</p>
            {row.notes ? <p className="mt-1 text-sm text-slate-300">{row.notes}</p> : null}
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>From {row.source} · updated by {row.updatedBy}</span>
              <button type="button" className="text-cyan-300 hover:text-cyan-200" onClick={() => edit(row)}>Edit</button>
              <button type="button" className="text-red-300 hover:text-red-200" onClick={() => remove(row)}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
