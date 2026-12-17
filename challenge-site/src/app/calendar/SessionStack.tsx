'use client';

import { useEffect, useState } from 'react';
import { STATUS_LABEL, type DayView, type SegmentView } from '@/lib/segments/segments-core';
import s from './calendar.module.css';

type Viewer = { signedIn: boolean; name: string | null; host: boolean; hasEmail: boolean };
type DayResp = { ok: boolean; day?: DayView; viewer?: Viewer; error?: string };

const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** Colour bar of each part, as on /lead. */
const BAR: Record<string, string> = { host: 'var(--leaf)', opening: 'var(--sky)', ballot: 'var(--green)', book_club: 'var(--soil)' };

function claimLabel(x: SegmentView): string {
  const role = x.span === 'meeting' ? 'host' : 'co-lead';
  if (x.status === 'filled') return 'Join the waitlist';
  if (x.status === 'gated') return `Ask to ${role}`;
  return x.span === 'meeting' ? 'Claim: host' : 'Claim';
}

function myLine(x: SegmentView): string | null {
  const host = x.span === 'meeting';
  switch (x.me?.state) {
    case 'confirmed':
      return host ? 'You are the host.' : 'You are a co-lead.';
    case 'requested':
      return 'You asked. An admin will reply.';
    case 'waitlist':
      return 'You are on the waitlist.';
    case 'declined':
      return 'Not taken this time.';
    default:
      return null;
  }
}

/**
 * The whole session as one stack (Daveed, 15 Dec 2026): the host across the whole meeting, and inside it every part in
 * order, sized by its minutes, with who leads it. Open parts can be claimed right here (gated ones asked for); the
 * sign-up rules are Gov Hub's (docs/EVENT-SEGMENTS.md), reached through /api/sessions/segments/<date>.
 */
export default function SessionStack({ initial }: { initial: DayView }) {
  const [day, setDay] = useState<DayView>(initial);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/sessions/segments/${initial.date}`, { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => r.json())
      .then((j: DayResp) => {
        if (!live) return;
        if (j.ok && j.day) setDay(j.day);
        if (j.viewer) setViewer(j.viewer);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [initial.date]);

  async function act(segment: string, action: 'sign_up' | 'withdraw') {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/segments/${day.date}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ segment, action }),
      });
      const j = (await res.json()) as DayResp;
      if (j.viewer) setViewer(j.viewer);
      if (j.ok && j.day) setDay(j.day);
      else setError(j.error || 'That did not work. Try again.');
    } catch {
      setError('Could not reach the site. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const host = day.segments.find((x) => x.span === 'meeting');
  const parts = day.segments.filter((x) => x.span !== 'meeting');
  const open = day.phase === 'open';
  const canAct = open && Boolean(viewer?.signedIn);
  const signIn = typeof window === 'undefined' ? '/login' : `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;

  const controls = (x: SegmentView) => {
    if (x.run_by) return null;
    const mine = myLine(x);
    return (
      <span className={s.stackAct}>
        {mine ? <span className={s.stackMine}>{mine}</span> : null}
        {canAct && x.can_sign_up && !x.me ? (
          <button type="button" className={x.status === 'open' ? s.claimBtn : s.claimBtn2} disabled={busy} onClick={() => act(x.key, 'sign_up')}>
            {claimLabel(x)}
          </button>
        ) : null}
        {canAct && x.me && x.me.state !== 'declined' ? (
          <button type="button" className={s.stepBack} disabled={busy} onClick={() => act(x.key, 'withdraw')}>
            {x.me.state === 'confirmed' ? 'Step back' : 'Withdraw'}
          </button>
        ) : null}
        {!x.me && !canAct ? <span className={s.leadChip} data-chip={x.status === 'filled' ? 'all_led' : x.status}>{STATUS_LABEL[x.status]}</span> : null}
      </span>
    );
  };

  return (
    <div className={s.stackWrap}>
      <h3>The session</h3>
      {open && viewer && !viewer.signedIn ? (
        <p className={s.meta} style={{ margin: 0 }}>
          <a href={signIn}>Sign in</a> to claim an open part.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className={s.stackErr}>
          {error}
        </p>
      ) : null}
      <div className={s.stack} style={{ '--c': BAR.host } as React.CSSProperties}>
        {host ? (
          <div className={s.stackHost}>
            <span>
              <span className={s.dayKind}>Host · the whole session</span>
              <span className={s.dayTitle}>{host.co_leads[0]?.name ?? 'Needs a host'}</span>
            </span>
            {controls(host)}
          </div>
        ) : null}
        <ol className={s.stackParts}>
          {parts.map((x) => (
            <li
              key={x.key}
              className={`${s.stackPart} ${x.run_by ? s.stackRun : ''}`}
              style={{ '--c': BAR[x.key] ?? 'var(--line)', minHeight: x.run_by ? undefined : `${Math.max(64, x.minutes * 3)}px` } as React.CSSProperties}
            >
              <span className={s.dayWhen}>{fmtTime(x.starts_at)}</span>
              <span>
                <span className={s.dayTitle}>{x.label}</span>
                <span className={s.dayWhen}> · {x.minutes} min</span>
                {x.detail ? <span className={s.dayWhen}> · {x.detail}</span> : null}
                <span className={s.planWho}>
                  {x.run_by ? `Run by ${x.run_by}` : x.co_leads.length ? x.co_leads.map((c) => c.name).join(', ') : `Needs a co-lead (${x.free} of ${x.seats} seats free)`}
                </span>
              </span>
              {controls(x)}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
