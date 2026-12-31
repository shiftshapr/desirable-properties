'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import AdminAuthShell from '@/components/AdminAuthShell';
import { useAdminAuthGate } from '@/lib/use-admin-auth-gate';
import type { StepRow, StepStatus } from '@/lib/workflows/cycle-core';

type CycleJson = {
  ok: true;
  workflow: { id: string; title: string; phases: Array<{ id: string; label: string }>; anchorLabels: Record<string, string> };
  cycle: string;
  now: string;
  session: { slug: string; meetingTitle: string; pageHref: string } | null;
  anchors: Record<string, string | null>;
  anchorsPlanned: { reviewOpen: boolean };
  rows: StepRow[];
  summary: { failed: number; missed: number; blind: number; manual: number; late: number; done: number; open: number; next: { label: string; dueAt: string | null } | null };
  reporting: { events: number | null; reporters: string[]; lastReport: string | null };
  cycles: string[];
  links?: Array<{ label: string; href: string }>;
};

const STATUS: Record<StepStatus, { label: string; cls: string; dot: string }> = {
  failed: { label: 'Failed', cls: 'border-red-600 bg-red-950/60 text-red-100', dot: 'bg-red-500' },
  missed: { label: 'Missed', cls: 'border-red-600 bg-red-950/60 text-red-100', dot: 'bg-red-500' },
  blind: { label: 'Not reported', cls: 'border-amber-600 bg-amber-950/40 text-amber-100', dot: 'bg-amber-400' },
  manual: { label: 'Done by hand', cls: 'border-orange-600 bg-orange-950/40 text-orange-100', dot: 'bg-orange-400' },
  late: { label: 'Done late', cls: 'border-yellow-700 bg-yellow-950/30 text-yellow-100', dot: 'bg-yellow-400' },
  done: { label: 'Done', cls: 'border-emerald-800 bg-emerald-950/30 text-emerald-100', dot: 'bg-emerald-500' },
  due: { label: 'Due soon', cls: 'border-cyan-700 bg-cyan-950/30 text-cyan-100', dot: 'bg-cyan-400' },
  waiting: { label: 'Upcoming', cls: 'border-slate-700 bg-slate-900/40 text-slate-300', dot: 'bg-slate-500' },
};

const RUNNER: Record<StepRow['runner'], string> = {
  box2: 'box2 job',
  box1: 'box1 job',
  laptop: "Needs Daveed's Mac",
  person: 'Needs Daveed',
  site: 'Site',
};

const URL_RE = /(https?:\/\/[^\s,;)]+|(?:desirableproperties\.org|interfacehub\.net|luma\.com|youtu\.be)(?:\/[^\s,;)]*)?|\/(?:events|pads|admin|api)\/[^\s,;)"]+)/g;

/** Text with every URL or site path as a live link (Daveed, 21 Dec 2026: "the links should be active"). */
function Linkify({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0 || !part) return part;
        const core = part.replace(/[.]+$/, '');
        const href = /^https?:/.test(core) ? core : core.startsWith('/') ? core : `https://${core}`;
        const external = /^https?:/.test(href);
        return (
          <span key={i}>
            <a
              href={href}
              className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200"
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
              {core}
            </a>
            {part.slice(core.length)}
          </span>
        );
      })}
    </>
  );
}

/** Times in the reader's own time zone (project rule). */
function when(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

function dayLabel(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

async function fetchCycle(date: string): Promise<CycleJson> {
  const r = await fetch(`/api/admin/cycle/${encodeURIComponent(date)}`, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.message || `HTTP ${r.status}`);
  return j;
}

export default function CyclePipelineClient({ date }: { date: string }) {
  const { authState, error: authError, retry } = useAdminAuthGate();
  const [data, setData] = useState<CycleJson | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authState !== 'ok') return;
    let cancelled = false;
    const load = () =>
      fetchCycle(date).then(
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
  }, [authState, date]);

  const s = data?.summary;
  const loud = s ? s.failed + s.missed : 0;

  return (
    <AdminAuthShell authState={authState} error={authError} onRetry={retry}>
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <p className="text-xs uppercase tracking-wide text-slate-500">
          <Link href="/admin?tab=sessions" className="hover:text-slate-300">Site admin</Link> · Cadence ·{' '}
          <Link href="/admin/edition" className="normal-case hover:text-slate-300">Book edition</Link>
        </p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-2xl font-bold text-white">
            {data ? `Cycle of ${dayLabel(data.cycle)}` : 'Cadence: weekly cycle'}
            {data?.session ? (
              <>
                {': '}
                <Link href={data.session.pageHref} className="text-cyan-300 hover:text-cyan-200">{data.session.meetingTitle}</Link>
              </>
            ) : null}
          </h1>
          {data ? (
            <nav className="flex flex-wrap gap-2 text-sm" aria-label="Other cycles">
              {data.cycles.map((c) => (
                <Link
                  key={c}
                  href={`/admin/cycle/${c}`}
                  className={`rounded border px-2 py-0.5 ${c === data.cycle ? 'border-cyan-500 text-cyan-200' : 'border-slate-700 text-slate-400 hover:text-slate-200'}`}
                >
                  {c.slice(5)}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        {error ? <p className="mt-4 rounded border border-red-700 bg-red-950/40 px-3 py-2 text-sm text-red-200">{error}</p> : null}
        {!data && !error ? <p className="mt-6 text-slate-400">Loading…</p> : null}

        {data && s ? (
          <>
            <div
              className={`mt-5 rounded-lg border px-4 py-3 ${loud ? 'border-red-600 bg-red-950/50' : 'border-emerald-800 bg-emerald-950/20'}`}
              role={loud ? 'alert' : undefined}
            >
              <p className={`text-lg font-semibold ${loud ? 'text-red-100' : 'text-emerald-100'}`}>
                {loud
                  ? `${loud} step${loud === 1 ? '' : 's'} failed or missed`
                  : 'Nothing has failed or been missed so far'}
              </p>
              <p className="mt-1 text-sm text-slate-300">
                {s.done} done on time · {s.late} late · {s.manual} done by hand · {s.blind} not reported · {s.open} still to come
                {s.next ? ` · Next: ${s.next.label}, due ${when(s.next.dueAt)}` : ''}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {data.reporting.events === null
                  ? 'Run events could not be read.'
                  : data.reporting.events === 0
                    ? 'No job has reported for this cycle yet; steps only the jobs can see show as "Not reported".'
                    : `${data.reporting.events} run events from ${data.reporting.reporters.join(', ')}; latest ${when(data.reporting.lastReport)}.`}{' '}
                Updated {when(data.now)}; refreshes every minute.
              </p>
            </div>

            {data.links?.length ? (
              <nav className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Links for this cycle">
                {data.links.map((l) => {
                  const external = /^https?:/.test(l.href);
                  return (
                    <a
                      key={l.label}
                      href={l.href}
                      className="rounded border border-cyan-800 bg-cyan-950/30 px-2.5 py-1 text-cyan-200 hover:border-cyan-500 hover:text-white"
                      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    >
                      {l.label}
                      {external ? ' ↗' : ''}
                    </a>
                  );
                })}
              </nav>
            ) : null}

            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-sm text-slate-300 sm:grid-cols-4">
              {Object.entries(data.workflow.anchorLabels).map(([k, label]) => (
                <div key={k}>
                  <dt className="text-xs text-slate-500">{label.replace(/ \(.*\)$/, '')}</dt>
                  <dd>
                    {when(data.anchors[k] ?? null)}
                    {k === 'reviewOpen' && data.anchorsPlanned.reviewOpen ? <span className="text-amber-300"> (planned)</span> : null}
                  </dd>
                </div>
              ))}
            </dl>

            <ol className="mt-6 space-y-6">
              {data.workflow.phases.map((phase) => {
                const rows = data.rows.filter((r) => r.phase === phase.id);
                if (!rows.length) return null;
                return (
                  <li key={phase.id}>
                    <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">{phase.label}</h2>
                    <ul className="space-y-2">
                      {rows.map((r) => {
                        const st = STATUS[r.status];
                        return (
                          <li key={r.id} className={`rounded-lg border px-3 py-2 ${st.cls}`} data-step={r.id} data-status={r.status}>
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="flex items-center gap-2 font-medium">
                                <span className={`inline-block h-2.5 w-2.5 rounded-full ${st.dot}`} aria-hidden />
                                {r.label}
                              </span>
                              <span className="text-xs font-semibold uppercase tracking-wide">{st.label}</span>
                            </div>
                            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-0.5 text-xs opacity-90">
                              <span>Due {when(r.dueAt)}</span>
                              {r.doneAt ? <span>Done {when(r.doneAt)}</span> : null}
                              <span className={r.runner === 'laptop' || r.runner === 'person' ? 'font-semibold text-amber-200' : ''}>
                                {RUNNER[r.runner]}
                              </span>
                              <span className="opacity-75">{r.job}</span>
                            </div>
                            {r.detail ? <p className="mt-1 text-sm"><Linkify text={r.detail} /></p> : null}
                            {r.events.length ? (
                              <details className="mt-1 text-xs opacity-80">
                                <summary className="cursor-pointer">{r.events.length} run event{r.events.length === 1 ? '' : 's'}</summary>
                                <ul className="mt-1 space-y-0.5">
                                  {r.events.map((e, i) => (
                                    <li key={i}>
                                      {when(e.at)} · {e.status} · {e.source}
                                      {e.detail ? <>: <Linkify text={e.detail} /></> : null}
                                    </li>
                                  ))}
                                </ul>
                              </details>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
            </ol>
            <p className="mt-8 text-xs text-slate-500">
              Workflow: {data.workflow.title} ({data.workflow.id}), defined in src/data/workflows/dp-weekly-cycle.json. A step counts
              as automated only after it has run unattended end to end.
            </p>
          </>
        ) : null}
      </div>
    </AdminAuthShell>
  );
}
