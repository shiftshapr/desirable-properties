'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import AdminAuthShell from '@/components/AdminAuthShell';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { useAdminAuthGate } from '@/lib/use-admin-auth-gate';
import { whereItIs, type EditionRun, type RunStageStatus, type RunStep, type RunStepStatus } from '@/lib/workflows/edition-run';

const STEP: Record<RunStepStatus, { label: string; dot: string; text: string }> = {
  done: { label: 'Done', dot: 'bg-emerald-500', text: 'text-emerald-300' },
  skipped: { label: 'Skipped', dot: 'bg-yellow-400', text: 'text-yellow-200' },
  failed: { label: 'Failed', dot: 'bg-red-500', text: 'text-red-300' },
  overdue: { label: 'Overdue', dot: 'bg-red-500', text: 'text-red-300' },
  open: { label: 'To do', dot: 'bg-cyan-400', text: 'text-cyan-200' },
  upcoming: { label: 'Later', dot: 'bg-slate-600', text: 'text-slate-400' },
  unrecorded: { label: 'Not recorded', dot: 'bg-amber-400', text: 'text-amber-200' },
};
const STAGE: Record<RunStageStatus, { label: string; box: string; chip: string }> = {
  done: { label: 'Done', box: 'border-emerald-900 bg-emerald-950/20', chip: 'bg-emerald-900/70 text-emerald-100' },
  open: { label: 'Now', box: 'border-cyan-600 bg-cyan-950/30', chip: 'bg-cyan-700 text-white' },
  attention: { label: 'Needs attention', box: 'border-red-600 bg-red-950/40', chip: 'bg-red-700 text-white' },
  upcoming: { label: 'Upcoming', box: 'border-slate-800 bg-slate-900/40', chip: 'bg-slate-800 text-slate-300' },
};

/** Times in the reader's own time zone (project rule). */
function when(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** An ISO time as a datetime-local value, in the reader's time zone. */
function localInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function StepLink({ step }: { step: Pick<RunStep, 'href' | 'govHubHref'> }) {
  const href = step.href ?? (step.govHubHref ? `${GOVHUB_PUBLIC_BASE_URL}${step.govHubHref}` : null);
  if (!href) return null;
  return (
    <a href={href} className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200">
      Go to it
    </a>
  );
}

type Send = (body: Record<string, unknown>) => Promise<void>;

function Step({ step, busy, send }: { step: RunStep; busy: boolean; send: Send }) {
  const st = STEP[step.status];
  const recorded = step.canRecord && step.status === 'done';
  const button = 'rounded border border-slate-600 px-2 py-0.5 text-xs text-slate-200 hover:border-cyan-500 disabled:opacity-50';
  return (
    <li className="border-t border-slate-800/80 py-2.5 first:border-t-0" data-step={step.id} data-status={step.status}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="flex items-baseline gap-2 text-slate-100">
          <span className={`inline-block h-2.5 w-2.5 shrink-0 translate-y-px rounded-full ${st.dot}`} aria-hidden />
          {step.label}
        </span>
        <span className={`text-xs font-semibold ${st.text}`}>
          {step.status === 'open' && step.who === 'Gov Hub' ? 'Waiting' : st.label}
          {step.at ? <span className="font-normal text-slate-400"> · {when(step.at)}</span> : null}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 pl-[18px] text-xs text-slate-400">
        <span>{step.who}</span>
        {step.dueAt && step.status !== 'done' ? <span>By {when(step.dueAt)}</span> : null}
        <StepLink step={step} />
        {step.canRecord && !recorded ? (
          <button type="button" disabled={busy} className={button} onClick={() => void send({ step: step.id, status: 'ok' })}>
            Mark done
          </button>
        ) : null}
        {recorded ? (
          <button type="button" disabled={busy} className="text-slate-500 underline hover:text-slate-300" onClick={() => void send({ step: step.id, status: 'undo' })}>
            Undo
          </button>
        ) : null}
      </div>
      {step.detail ? <p className="mt-1 pl-[18px] text-sm text-slate-300">{step.detail}</p> : null}
      {step.events.length ? (
        <details className="mt-1 pl-[18px] text-xs text-slate-500">
          <summary className="cursor-pointer hover:text-slate-300">Who recorded it</summary>
          <ul className="mt-1 space-y-0.5">
            {step.events.map((e, i) => (
              <li key={i}>
                {when(e.at)} · {e.status === 'ok' ? 'done' : e.status === 'skip' ? 'skipped' : e.status === 'undo' ? 'taken back' : 'failed'} · {e.source}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}

function PlannedDate({ date, busy, send }: { date: EditionRun['dates'][number]; busy: boolean; send: Send }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  return (
    <div>
      <dt className="text-xs text-slate-500">{date.label}</dt>
      <dd className="mt-0.5 text-sm text-slate-200">
        {editing ? (
          <span className="flex flex-wrap items-center gap-2">
            <input
              type="datetime-local"
              aria-label={date.label}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="rounded border border-slate-600 bg-slate-900 px-2 py-1 text-slate-100"
            />
            <button
              type="button"
              disabled={busy}
              className="text-cyan-300 underline"
              onClick={() => void send({ date: date.id, at: value ? new Date(value).toISOString() : null }).then(() => setEditing(false), () => undefined)}
            >
              Save
            </button>
          </span>
        ) : (
          <>
            {date.at ? when(date.at) : 'Not set'}{' '}
            <button
              type="button"
              className="text-xs text-cyan-300 underline"
              onClick={() => {
                setValue(localInput(date.at));
                setEditing(true);
              }}
            >
              {date.at ? 'Change' : 'Set'}
            </button>
          </>
        )}
      </dd>
    </div>
  );
}

export default function EditionRunClient({ edition }: { edition: string }) {
  const { authState, error: authError, retry } = useAdminAuthGate();
  const [data, setData] = useState<EditionRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const call = useCallback(
    async (body?: Record<string, unknown>) => {
      const r = await fetch(`/api/admin/edition/${encodeURIComponent(edition)}`, {
        cache: 'no-store',
        ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.message || `HTTP ${r.status}`);
      return j as EditionRun;
    },
    [edition],
  );

  useEffect(() => {
    if (authState !== 'ok') return;
    let cancelled = false;
    const load = () =>
      call().then(
        (j) => {
          if (cancelled) return;
          setData(j);
          setError(null);
        },
        (err) => {
          if (!cancelled) setError(err instanceof Error ? err.message : String(err));
        },
      );
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [authState, call]);

  const send: Send = async (body) => {
    setBusy(true);
    try {
      setData(await call(body));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      throw err;
    } finally {
      setBusy(false);
    }
  };
  const quietly: Send = (body) => send(body).catch(() => undefined);

  const s = data?.summary;
  return (
    <AdminAuthShell authState={authState} error={authError} onRetry={retry}>
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        <p className="text-xs text-slate-500">
          <Link href="/admin" className="hover:text-slate-300">Site admin</Link> · Cadence ·{' '}
          <Link href="/admin/cycle" className="hover:text-slate-300">Weekly cycle</Link>
        </p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-2xl font-bold text-white">{data ? `Book edition: ${data.run.label}` : 'Book edition'}</h1>
          {data ? (
            <nav className="flex flex-wrap gap-2 text-sm" aria-label="Editions">
              {data.runs.map((r) => (
                <Link
                  key={r.id}
                  href={`/admin/edition/${r.id}`}
                  aria-current={r.id === data.run.id ? 'page' : undefined}
                  className={`rounded border px-2 py-0.5 ${r.id === data.run.id ? 'border-cyan-500 text-cyan-200' : 'border-slate-700 text-slate-400 hover:text-slate-200'}`}
                >
                  {r.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        {error ? <p className="mt-4 rounded border border-red-700 bg-red-950/40 px-3 py-2 text-sm text-red-200" role="alert">{error}</p> : null}
        {!data && !error ? <p className="mt-6 text-slate-400">Loading…</p> : null}

        {data && s ? (
          <>
            <section
              className={`mt-5 rounded-lg border px-4 py-3 ${s.attention ? 'border-red-600 bg-red-950/40' : 'border-cyan-800 bg-cyan-950/20'}`}
              aria-label="Where it is"
            >
              <p className="text-lg font-semibold text-white">{whereItIs(data)}</p>
              <p className="mt-0.5 text-sm text-slate-300">
                {s.done} of {s.total} stages done
                {s.attention ? `, ${s.attention} ${s.attention === 1 ? 'step needs' : 'steps need'} attention` : ''}
              </p>
              {s.next.length ? (
                <ul className="mt-3 space-y-1.5 text-sm text-slate-200">
                  {s.next.map((n) => (
                    <li key={n.step} className="flex flex-wrap items-baseline gap-x-3">
                      <span className="font-medium">{n.label}</span>
                      <span className="text-slate-400">{n.who}{n.dueAt ? `, by ${when(n.dueAt)}` : ''}</span>
                      <StepLink step={n} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>

            <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-slate-500">Started</dt>
                <dd className="mt-0.5 text-sm text-slate-200">{when(data.run.startedAt)}</dd>
              </div>
              {data.dates.map((d) =>
                d.fixed ? (
                  <div key={d.id}>
                    <dt className="text-xs text-slate-500">{d.label}</dt>
                    <dd className="mt-0.5 text-sm text-slate-200">{d.at ? when(d.at) : 'Not set'}</dd>
                  </div>
                ) : (
                  <PlannedDate key={d.id} date={d} busy={busy} send={send} />
                ),
              )}
            </dl>

            <ol className="mt-6 space-y-3">
              {data.stages.map((stage) => {
                const st = STAGE[stage.status];
                return (
                  <li key={stage.id} className={`rounded-lg border ${st.box}`} data-stage={stage.id} data-status={stage.status}>
                    <details open={stage.status === 'open' || stage.status === 'attention'}>
                      <summary className="flex cursor-pointer flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
                        <span className="font-semibold text-white">{stage.number}. {stage.label}</span>
                        <span className="flex items-baseline gap-3 text-xs text-slate-400">
                          {stage.endedAt ? when(stage.endedAt) : stage.startedAt && stage.status !== 'done' ? `Since ${when(stage.startedAt)}` : null}
                          <span className={`rounded px-2 py-0.5 font-semibold ${st.chip}`}>{st.label}</span>
                        </span>
                      </summary>
                      <div className="px-4 pb-3">
                        <dl className="mb-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                          {[
                            ['Who acts', stage.who],
                            ['On the steering page', stage.shows],
                            ['Starts when', stage.starts],
                            ['Ends when', stage.ends],
                          ].map(([k, v]) => (
                            <div key={k}>
                              <dt className="text-xs text-slate-500">{k}</dt>
                              <dd className="text-slate-300">{v}</dd>
                            </div>
                          ))}
                        </dl>
                        <ul className="border-t border-slate-800/80">
                          {stage.steps.map((x) => (
                            <Step key={x.id} step={x} busy={busy} send={quietly} />
                          ))}
                        </ul>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
            <p className="mt-6 text-xs text-slate-500">
              The stages are defined in Gov Hub (workflow {data.workflow.id}, version {data.workflow.version}). The next edition gets the same
              stages by itself once this one is published. Updated {when(data.now)}; refreshes every minute.
            </p>
          </>
        ) : null}
      </div>
    </AdminAuthShell>
  );
}
