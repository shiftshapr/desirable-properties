'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { streakMessage, type BallotStreak } from '@/lib/ballots/participation-core';

/**
 * Shown after "Save my votes": the voter's weekly streak, counting the ballot just saved (owner, 4 Dec 2026).
 * Participation only, never a choice. Closes with the button, Escape or a click outside.
 */
export default function VoteStreakModal({ streak, onClose }: { streak: BallotStreak; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const { title, text } = streakMessage(streak);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const dots = Math.min(streak.streak, 12);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="vote-streak-title"
        aria-describedby="vote-streak-text"
        data-testid="vote-streak-modal"
        className="w-full max-w-sm rounded-2xl border border-cyan-700/70 bg-slate-900 px-6 py-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-300">Your votes are saved</p>
        {streak.streak > 0 ? (
          <p className="mt-4 text-6xl font-bold tabular-nums text-white" aria-hidden="true">
            {streak.streak}
          </p>
        ) : null}
        {dots > 0 ? (
          <div className="mt-2 flex justify-center gap-1.5" aria-hidden="true">
            {Array.from({ length: dots }, (_, i) => (
              <span key={i} className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
            ))}
          </div>
        ) : null}
        <h3 id="vote-streak-title" className="mt-4 text-xl font-bold text-white">
          {title}
        </h3>
        <p id="vote-streak-text" className="mt-2 text-sm text-slate-300">
          {text} You can change your votes until the ballot closes.
        </p>
        <div className="mt-6 flex flex-col items-center gap-3">
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex items-center rounded-lg bg-cyan-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Done
          </button>
          <Link href="/ballots#voters" className="text-sm text-cyan-300 underline-offset-2 hover:underline">
            See every ballot and voter streaks
          </Link>
        </div>
      </div>
    </div>
  );
}
