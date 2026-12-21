'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { LocalTime } from '@/components/time/LocalTime';
import { chipLabel, STATUS_LABEL, type DayView, type PrepKit, type SegmentView } from '@/lib/segments/segments-core';

type ViewerOut = { signedIn: boolean; name: string | null; host: boolean; hasEmail: boolean };
type RangeResp = { ok: boolean; days?: DayView[]; viewer?: ViewerOut };
type DayResp = { ok: boolean; day?: DayView; viewer?: ViewerOut; error?: string };

const TONE: Record<string, string> = {
  open: 'border-emerald-500/70 text-emerald-200',
  gated: 'border-amber-500/70 text-amber-200',
  filled: 'border-slate-500 text-slate-300',
  all_led: 'border-emerald-500/70 text-emerald-200',
  past: 'border-slate-600 text-slate-400',
  not_open: 'border-slate-600 text-slate-400',
};
const BAR: Record<string, string> = { host: 'border-t-cyan-400', opening: 'border-t-sky-500', ballot: 'border-t-emerald-500', book_club: 'border-t-amber-700' };

function dayLabel(date: string) {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}

function Pill({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${TONE[tone] ?? TONE.not_open}`}>{children}</span>;
}

/**
 * "Lead a segment": on session pads, the calendar's day view and /lead (Daveed, 15 Dec 2026). Pick an upcoming
 * Monday, see its three segments in deck order with their co-leads, and sign up (1 to 3 co-leads each). Co-leads see
 * their prep kit; hosts set each segment open, gated or filled and handle requests. Data: Gov Hub, via
 * /api/sessions/segments.
 */
export default function LeadASegment({
  dates,
  initialDate,
  kits,
  signInHref,
  pinned = false,
}: {
  dates: string[];
  initialDate?: string;
  kits: Record<string, Record<string, PrepKit>>;
  signInHref: string;
  pinned?: boolean;
}) {
  const [date, setDate] = useState(initialDate && dates.includes(initialDate) ? initialDate : dates[0]);
  const [days, setDays] = useState<Record<string, DayView>>({});
  const [viewer, setViewer] = useState<ViewerOut | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (pinned || dates.length < 2) return;
    fetch(`/api/sessions/segments?from=${dates[0]}&to=${dates[dates.length - 1]}`, { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => r.json())
      .then((j: RangeResp) => {
        if (j.ok && j.days) setDays((d) => ({ ...Object.fromEntries(j.days!.map((x) => [x.date, x])), ...d }));
      })
      .catch(() => undefined);
  }, [dates, pinned]);

  const loadDay = useCallback((d: string) => {
    fetch(`/api/sessions/segments/${d}`, { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => r.json())
      .then((j: DayResp) => {
        if (j.viewer) setViewer(j.viewer);
        if (j.ok && j.day) setDays((x) => ({ ...x, [d]: j.day! }));
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (date) loadDay(date);
  }, [date, loadDay]);

  async function act(segment: string, payload: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/segments/${date}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ segment, ...payload }),
      });
      const j = (await res.json()) as DayResp;
      if (j.viewer) setViewer(j.viewer);
      if (j.ok && j.day) setDays((x) => ({ ...x, [date]: j.day! }));
      else setError(j.error || 'That did not work. Reload the page and try again.');
    } catch {
      setError('Could not reach the site. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!date) return null;
  const day = days[date];

  return (
    <div>
      {pinned ? null : (
        <div role="tablist" aria-label="Upcoming sessions" className="mt-4 flex flex-wrap gap-2">
          {dates.map((d) => {
            const s = days[d]?.summary;
            return (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={d === date}
                onClick={() => setDate(d)}
                className={`min-h-11 rounded-xl border px-3 py-1.5 text-left text-sm ${d === date ? 'border-cyan-400 bg-cyan-950/40 text-white' : 'border-slate-700 bg-slate-900/40 text-slate-300 hover:border-slate-500'}`}
              >
                <span className="block font-semibold">{dayLabel(d)}</span>
                {s ? <Pill tone={s.chip}>{chipLabel(s)}</Pill> : <span className="text-xs text-slate-500">…</span>}
              </button>
            );
          })}
        </div>
      )}

      {!day ? (
        <p className="mt-4 text-sm text-slate-400">{failed ? 'Sign-ups could not be loaded. Try again later.' : 'Loading…'}</p>
      ) : (
        <>
          <p className="mt-4 text-sm text-slate-400">
            {day.title}, <LocalTime iso={day.starts_at} />. {day.summary.led} of {day.summary.total} parts are covered.
            {day.phase === 'not_open' ? ' Sign-ups for this date open 8 weeks before.' : null}
            {day.phase === 'past' ? ' This session has been held.' : null}
          </p>
          {viewer && !viewer.signedIn && day.phase === 'open' ? (
            <p className="mt-2 text-sm">
              <Link href={signInHref} className="text-cyan-300 underline hover:text-cyan-200">Sign in to lead a segment</Link>
            </p>
          ) : null}
          {error ? <p role="alert" className="mt-3 rounded-lg border border-rose-700/70 bg-rose-950/30 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
          {day.segments
            .filter((s) => s.span === 'meeting')
            .map((s) => (
              <div key={s.key} className="mt-4">
                <SegmentCard s={s} day={day} viewer={viewer} busy={busy} kit={kits[date]?.[s.key]} act={(p) => act(s.key, p)} />
              </div>
            ))}
          <RunOfShowList day={day} />
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {day.segments
              .filter((s) => s.span !== 'meeting' && !s.run_by)
              .map((s) => (
                <SegmentCard key={s.key} s={s} day={day} viewer={viewer} busy={busy} kit={kits[date]?.[s.key]} act={(p) => act(s.key, p)} />
              ))}
          </div>
        </>
      )}
    </div>
  );
}

/** The whole session in order, Deepi's parts included, so people see where their segment sits. */
function RunOfShowList({ day }: { day: DayView }) {
  const parts = day.segments.filter((s) => s.span !== 'meeting');
  return (
    <ol aria-label="Run of the session" className="mt-4 divide-y divide-slate-800 rounded-xl border border-slate-700 bg-slate-950/40 text-sm">
      {parts.map((s) => (
        <li key={s.key} className="grid grid-cols-[5.5rem_1fr] gap-3 px-3 py-2 sm:grid-cols-[6.5rem_1fr_auto]">
          <span className="text-slate-400"><LocalTime iso={s.starts_at} weekday={false} style="time" /></span>
          <span className="text-slate-200">
            {s.label} <span className="text-slate-500">· {s.minutes} min</span>
          </span>
          <span className="col-start-2 text-slate-400 sm:col-start-auto">
            {s.run_by ? `Run by ${s.run_by}` : s.co_leads.length ? s.co_leads.map((c) => c.name).join(', ') : 'Needs a co-lead'}
          </span>
        </li>
      ))}
    </ol>
  );
}

function SegmentCard({ s, day, viewer, busy, kit, act }: { s: SegmentView; day: DayView; viewer: ViewerOut | null; busy: boolean; kit?: PrepKit; act: (p: Record<string, unknown>) => void }) {
  const me = s.me?.state;
  const host = s.span === 'meeting';
  const role = host ? 'host' : 'co-lead';
  const canAct = Boolean(viewer?.signedIn) && day.phase === 'open';
  const [detail, setDetail] = useState(s.detail ?? '');
  let button: { label: string; primary: boolean } | null = null;
  if (canAct && s.can_sign_up) {
    if (s.status === 'filled') button = { label: 'Join the waitlist', primary: false };
    else if (s.status === 'gated') button = { label: `Ask to ${role}`, primary: false };
    else button = { label: `Sign up to ${role}`, primary: true };
  }
  const myState =
    me === 'confirmed' ? `You are ${host ? 'the host' : 'a co-lead'}.` : me === 'requested' ? `You asked to ${role}. An admin will reply.` : me === 'waitlist' ? 'You are on the waitlist.' : me === 'declined' ? 'Your request was not taken this time.' : null;

  return (
    <section aria-labelledby={`seg-${s.key}`} className={`flex flex-col gap-3 rounded-xl border border-slate-700 border-t-8 bg-slate-900/40 p-4 ${BAR[s.key] ?? 'border-t-slate-500'}`}>
      <div className="flex items-start justify-between gap-2">
        <h3 id={`seg-${s.key}`} className="text-lg font-semibold text-white">{s.label}</h3>
        <Pill tone={s.status}>{STATUS_LABEL[s.status]}</Pill>
      </div>
      <p className="text-sm text-slate-400">
        {host ? 'The whole session' : <><LocalTime iso={s.starts_at} weekday={false} /> · about {s.minutes} min</>}
        {s.blurb ? <><br />{s.blurb}</> : null}
      </p>
      {s.detail_label ? <p className="text-sm text-slate-300">{s.detail_label}: {s.detail || <span className="text-slate-500">chosen by the co-leads</span>}{s.detail && s.detail_source === 'schedule' ? <span className="text-slate-500"> (this week&rsquo;s book club reading)</span> : null}</p> : null}
      <p className="text-sm text-slate-200">
        {host ? 'Host' : 'Co-leads'}: {s.co_leads.length ? s.co_leads.map((c) => c.name).join(', ') : <span className="text-slate-500">none yet</span>}
        <span className="text-slate-400"> · {s.free} of {s.seats} {s.seats === 1 ? 'seat' : 'seats'} free</span>
        {s.requests ? <span className="text-slate-400"> · {s.requests} asking</span> : null}
        {s.waitlist ? <span className="text-slate-400"> · {s.waitlist} waiting</span> : null}
      </p>
      {s.gate ? <p className="text-xs text-slate-400">Gated: an admin approves each request.</p> : null}
      {s.note ? <p className="text-sm text-slate-300">{s.note}</p> : null}
      {myState ? <p className="text-sm font-semibold text-cyan-200">{myState}</p> : null}
      {button ? (
        <button type="button" disabled={busy} onClick={() => act({ action: 'sign_up' })} className={`min-h-11 rounded-lg px-3 font-semibold disabled:opacity-50 ${button.primary ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'border border-slate-500 text-slate-100 hover:border-slate-300'}`}>
          {button.label}
        </button>
      ) : null}
      {canAct && me && me !== 'declined' ? (
        <button type="button" disabled={busy} onClick={() => act({ action: 'withdraw' })} className="self-start text-sm text-amber-300 underline disabled:opacity-50">
          {me === 'confirmed' ? 'Step back' : 'Withdraw'}
        </button>
      ) : null}
      {me === 'confirmed' && s.detail_label && day.phase === 'open' ? (
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); act({ action: 'set_detail', detail }); }}>
          <label className="sr-only" htmlFor={`detail-${s.key}`}>{s.detail_label}</label>
          <input id={`detail-${s.key}`} value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={300} placeholder={s.detail_label} className="min-h-11 flex-1 rounded-lg border border-slate-600 bg-slate-950 px-3 text-sm text-slate-100" />
          <button type="submit" disabled={busy} className="min-h-11 rounded-lg border border-slate-500 px-3 text-sm text-slate-100 disabled:opacity-50">Save</button>
        </form>
      ) : null}
      {(me === 'confirmed' || viewer?.host) && kit ? <PrepKitView kit={kit} open={me === 'confirmed'} /> : null}
      {viewer?.host ? <HostPanel s={s} busy={busy} act={act} /> : null}
    </section>
  );
}

function PrepKitView({ kit, open }: { kit: PrepKit; open: boolean }) {
  return (
    <details className="break-words rounded-lg border border-cyan-800/60 bg-cyan-950/20 p-3 text-sm" open={open}>
      <summary className="cursor-pointer font-semibold text-cyan-200">Your prep kit</summary>
      <ul className="mt-2 space-y-2">
        {kit.items.map((i) => (
          <li key={i.label}>
            <a href={i.href} className="text-cyan-300 underline hover:text-cyan-200">{i.label}</a>
            {i.note ? <span className="block text-slate-400">{i.note}</span> : null}
          </li>
        ))}
      </ul>
      <p className="mt-3 font-semibold text-slate-200">Steps</p>
      <ul className="mt-1 space-y-1 text-slate-300">
        {kit.steps.map((st) => (
          <li key={st.due + st.text}><span className="text-slate-400">{dayLabel(st.due)}:</span> {st.text}</li>
        ))}
      </ul>
    </details>
  );
}

function HostPanel({ s, busy, act }: { s: SegmentView; busy: boolean; act: (p: Record<string, unknown>) => void }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const pending = (s.claims ?? []).filter((c) => c.state === 'requested' || c.state === 'waitlist');
  const seated = (s.claims ?? []).filter((c) => c.state === 'confirmed');
  return (
    <details className="rounded-lg border border-amber-800/60 bg-amber-950/10 p-3 text-sm">
      <summary className="cursor-pointer font-semibold text-amber-200">Admin settings</summary>
      <div className="mt-2 flex flex-wrap gap-3">
        <label className="flex items-center gap-2">Status
          <select disabled={busy} value={s.base_status} onChange={(e) => act({ action: 'set', status: e.target.value })} className="min-h-9 rounded border border-slate-600 bg-slate-950 px-2">
            <option value="open">Open</option>
            <option value="gated">Gated</option>
            <option value="filled">Filled</option>
          </select>
        </label>
        <label className="flex items-center gap-2">Seats
          <select disabled={busy} value={s.seats} onChange={(e) => act({ action: 'set', seats: Number(e.target.value) })} className="min-h-9 rounded border border-slate-600 bg-slate-950 px-2">
            {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
      {pending.length ? (
        <ul className="mt-3 space-y-2">
          {pending.map((c) => (
            <li key={c.id}>
              {c.name} <span className="text-slate-400">({c.email}, {c.state === 'requested' ? 'asking' : 'waitlist'})</span>
              {c.note ? <span className="block text-slate-400">{c.note}</span> : null}
              <span className="ml-2 inline-flex gap-3">
                <button type="button" disabled={busy} className="text-emerald-300 underline" onClick={() => act({ action: 'approve', claim_id: c.id })}>Approve</button>
                <button type="button" disabled={busy} className="text-rose-300 underline" onClick={() => act({ action: 'decline', claim_id: c.id })}>Decline</button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {seated.length ? (
        <ul className="mt-3 space-y-1">
          {seated.map((c) => (
            <li key={c.id}>{c.name} <span className="text-slate-400">({c.email})</span> <button type="button" disabled={busy} className="ml-2 text-amber-300 underline" onClick={() => act({ action: 'remove', claim_id: c.id })}>Remove</button></li>
          ))}
        </ul>
      ) : null}
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); act({ action: 'assign', email, name }); setEmail(''); setName(''); }}>
        <input aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="min-h-9 flex-1 rounded border border-slate-600 bg-slate-950 px-2" />
        <input aria-label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="min-h-9 flex-1 rounded border border-slate-600 bg-slate-950 px-2" />
        <button type="submit" disabled={busy || !email || !name || s.free <= 0} className="min-h-9 rounded border border-slate-500 px-3 disabled:opacity-50">Place in a seat</button>
      </form>
    </details>
  );
}
