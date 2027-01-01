'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

type Action = 'open_review' | 'cancel_review_open' | 'decision' | 'implementation';

type SessionRow = {
  slug: string;
  meetingTitle: string;
  date: string;
  pageHref: string;
  phase: string | null;
  openedFrom: 'code' | 'store' | 'auto' | null;
  draftVisibleAt: string | null;
  schedule: { opens: string; reviewCloses: string; screeningCloses: string; votingCloses: string } | null;
  ballot: { opensAt: string; closesAt: string } | null;
  hasBallot: boolean;
  blocked: Record<Action, string | null>;
  events: Array<{ id: string; action: Action; at: string; by: string; note: string | null; createdAt: string }>;
};

const ACTION_LABELS: Record<Action, string> = {
  open_review: 'Open review',
  cancel_review_open: 'Cancel scheduled opening',
  decision: 'Record decision',
  implementation: 'Mark implementation',
};

function pt(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles',
  }) + ' PT';
}

/** datetime-local value (Pacific wall clock is not available in the input; it uses the browser's zone). */
function toIso(local: string): string | undefined {
  if (!local) return undefined;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

async function fetchSessions(): Promise<SessionRow[]> {
  const r = await fetch('/api/admin/session-state', { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.message || `HTTP ${r.status}`);
  return j.sessions;
}

export default function SessionPhasesPanel() {
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [when, setWhen] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(
    () =>
      fetchSessions().then(
        (rows) => {
          setSessions(rows);
          setError(null);
        },
        (err) => setError(err instanceof Error ? err.message : String(err)),
      ),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    fetchSessions().then(
      (rows) => {
        if (!cancelled) setSessions(rows);
      },
      (err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  async function act(s: SessionRow, action: Action) {
    const at = toIso(when[s.slug] || '');
    const label = ACTION_LABELS[action];
    const timing = at ? `at ${pt(at)}` : 'now';
    if (!window.confirm(`${label} for "${s.meetingTitle}" ${timing}? Once the review opens, its schedule cannot be moved.`)) return;
    setBusy(`${s.slug}:${action}`);
    try {
      const r = await fetch('/api/admin/session-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: s.slug, action, at, note: notes[s.slug] || undefined }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.message || `HTTP ${r.status}`);
      setNotes((n) => ({ ...n, [s.slug]: '' }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">Session phases</h2>
        <Link href="/admin/cycle" className="text-sm text-cyan-300 hover:text-cyan-200">Cadence: this week&apos;s cycle, every step, what ran, what was missed →</Link>
        <Link href="/admin/edition" className="text-sm text-cyan-300 hover:text-cyan-200">Cadence: the book edition, stage by stage →</Link>
      </div>
      <p className="mt-1 mb-4 text-sm text-slate-400">
        A new session&apos;s review opens by itself at 8 PM PT on the meeting day. Move or cancel it here before then. The review close, council screening and the vote
        follow the opening on the clock. Sessions opened in code keep their times and cannot be changed here.
      </p>
      {error ? <p className="mb-3 rounded border border-red-700 bg-red-950/40 px-3 py-2 text-sm text-red-200">{error}</p> : null}
      {!sessions ? <p className="text-sm text-slate-400">Loading…</p> : null}
      <div className="space-y-4">
        {[...(sessions ?? [])].reverse().map((s) => (
          <article key={s.slug} className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-medium text-white">
                <a href={s.pageHref} className="hover:text-cyan-200">{s.meetingTitle}</a>{' '}
                <span className="text-sm text-slate-400">({s.date})</span>
              </h3>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-200">{s.phase ?? 'No phase yet'}</span>
            </div>
            <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-slate-300 sm:grid-cols-2">
              <div>Review opens: {s.schedule ? pt(s.schedule.opens) : 'not set'}{s.openedFrom ? ` (${s.openedFrom === 'code' ? 'set in code' : s.openedFrom === 'auto' ? 'automatic, cancel to hold it' : 'admin'})` : ''}</div>
              <div>Review closes: {s.schedule ? pt(s.schedule.reviewCloses) : '—'}</div>
              <div>Screening closes: {s.schedule ? pt(s.schedule.screeningCloses) : '—'}</div>
              <div>Vote: {s.ballot ? `${pt(s.ballot.opensAt)} to ${pt(s.ballot.closesAt)}` : s.hasBallot ? 'after the review opens' : 'no ballot'}</div>
            </dl>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <label className="text-xs text-slate-400">
                When (blank = now)
                <input
                  type="datetime-local"
                  className="mt-1 block rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-white"
                  value={when[s.slug] ?? ''}
                  onChange={(e) => setWhen((w) => ({ ...w, [s.slug]: e.target.value }))}
                />
              </label>
              <label className="min-w-[16rem] flex-1 text-xs text-slate-400">
                Note shown on the page (optional)
                <input
                  className="mt-1 block w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-white"
                  value={notes[s.slug] ?? ''}
                  onChange={(e) => setNotes((n) => ({ ...n, [s.slug]: e.target.value }))}
                />
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {(Object.keys(ACTION_LABELS) as Action[]).map((a) => {
                const reason = s.blocked[a];
                return (
                  <button
                    key={a}
                    type="button"
                    disabled={Boolean(reason) || busy !== null}
                    title={reason ?? undefined}
                    onClick={() => void act(s, a)}
                    className="rounded border border-cyan-700 px-3 py-1 text-sm text-cyan-100 enabled:hover:bg-cyan-900/40 disabled:cursor-not-allowed disabled:border-slate-700 disabled:text-slate-500"
                  >
                    {busy === `${s.slug}:${a}` ? 'Saving…' : ACTION_LABELS[a]}
                  </button>
                );
              })}
            </div>
            {s.events.length ? (
              <ul className="mt-3 space-y-0.5 text-xs text-slate-400">
                {s.events.map((e) => (
                  <li key={e.id}>
                    {pt(e.createdAt)}: {ACTION_LABELS[e.action]} for {pt(e.at)} by {e.by}{e.note ? `: ${e.note}` : ''}
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
