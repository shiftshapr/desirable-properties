'use client';

import { useEffect, useState } from 'react';
import { quorumProgress, timeLeft, type BallotDefinition } from '@/lib/ballots/ballot-core';
import { LocalTime } from '@/components/time/LocalTime';

type Props = {
  slug: string;
  closesAt: string;
  /** "Sun 6 Dec, 8:40 PM PT (04:40 UTC)", formatted on the server so it does not depend on the reader's clock zone. */
  closesLabel: string;
  quorum: BallotDefinition['quorum'];
  /** Turnout when the page was rendered (null: unknown). Refreshed from the ballot API every minute. */
  initialVoters: number | null;
  /** Link to the vote (page-top copy); absent on the copy inside the Vote section. */
  voteHref?: string;
  /** Staging preview of a later time: a fixed clock, no refresh. */
  frozenAt?: string | null;
};

const REFRESH_MS = 60_000;

/**
 * Shown while voting is open, right above the vote: a live countdown to the close and how many more people must vote
 * to reach the quorum (25% of the voting body, 23 Nov ballot). Only a turnout count is read, never anyone's choice.
 */
export default function BallotCountdown({ slug, closesAt, closesLabel, quorum, initialVoters, voteHref, frozenAt = null }: Props) {
  const [now, setNow] = useState<Date | null>(frozenAt ? new Date(frozenAt) : null);
  const [voters, setVoters] = useState<number | null>(initialVoters);
  const [close, setClose] = useState(closesAt);

  useEffect(() => {
    if (frozenAt) return;
    const tick = () => setNow(new Date());
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [frozenAt]);

  useEffect(() => {
    if (frozenAt) return;
    let stop = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/ballots/${encodeURIComponent(slug)}`, { cache: 'no-store', credentials: 'same-origin' });
        const json = (await res.json()) as { ballot?: { voters?: number | null; closesAt?: string | null } };
        if (stop) return;
        if (json.ballot && 'voters' in json.ballot && json.ballot.voters !== undefined) setVoters(json.ballot.voters ?? null);
        if (json.ballot?.closesAt) setClose(json.ballot.closesAt);
      } catch {
        /* keep the last count */
      }
    };
    const t = window.setInterval(() => void load(), REFRESH_MS);
    const onVoted = () => void load();
    window.addEventListener('dp-ballot-saved', onVoted);
    return () => {
      stop = true;
      window.clearInterval(t);
      window.removeEventListener('dp-ballot-saved', onVoted);
    };
  }, [slug, frozenAt]);

  // Before hydration the server-rendered text shows the close time only (no clock mismatch).
  const left = now ? timeLeft(close, now) : undefined;
  const q = quorumProgress(quorum, voters);
  const pct = q && q.voters != null ? Math.min(100, Math.round((q.voters / q.required) * 100)) : 0;
  const urgent = left != null && left.ms < 3 * 3600_000;

  return (
    <div
      className="mt-4 rounded-xl border border-cyan-500/60 bg-cyan-950/40 px-4 py-4 sm:px-5"
      role="status"
      aria-live="off"
      data-testid="ballot-countdown"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <p className="text-base text-slate-200">
          <span className="text-sm uppercase tracking-wide text-cyan-300">Voting closes in</span>
          <br />
          <span className={`font-mono text-2xl font-bold sm:text-3xl ${urgent ? 'text-amber-200' : 'text-white'}`} suppressHydrationWarning>
            {left === undefined ? '…' : left === null ? 'Closed' : left.text}
          </span>
          <br />
          <span className="text-sm text-slate-400"><LocalTime iso={close} fallback={close === closesAt ? closesLabel : undefined} /></span>
        </p>
        {q ? (
          <div className="min-w-[14rem] flex-1 sm:max-w-sm">
            <p className="text-sm uppercase tracking-wide text-cyan-300">Quorum</p>
            {q.voters == null ? (
              <p className="text-base text-slate-200">
                {q.required} voters needed ({Math.round((q.required / q.votingBody) * 100)}% of the voting body of {q.votingBody}).
                The count so far can&apos;t be read right now.
              </p>
            ) : q.met ? (
              <p className="text-base text-emerald-200">
                <span className="text-2xl font-bold">Quorum reached</span>: {q.voters} have voted, {q.required} were needed.
              </p>
            ) : (
              <p className="text-base text-slate-200">
                <span className="text-2xl font-bold text-white">{q.needed} more</span>{' '}
                {q.needed === 1 ? 'voter' : 'voters'} needed. {q.voters} of {q.required} have voted (
                {Math.round((q.required / q.votingBody) * 100)}% of the voting body of {q.votingBody}).
              </p>
            )}
            {q.voters != null ? (
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
                <div className={`h-full ${q.met ? 'bg-emerald-400' : 'bg-cyan-400'}`} style={{ width: `${pct}%` }} />
              </div>
            ) : null}
            {q.met === false ? (
              <p className="mt-2 text-xs text-slate-400">Below quorum, every question carries on to next week.</p>
            ) : null}
          </div>
        ) : null}
        {voteHref ? (
          <a
            href={voteHref}
            className="inline-flex items-center rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Vote now
          </a>
        ) : null}
      </div>
    </div>
  );
}
