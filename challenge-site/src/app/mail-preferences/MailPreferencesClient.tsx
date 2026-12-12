'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  LEVEL_LABELS,
  MAIL_LEVELS,
  MAIL_REASONS,
  REASON_LABELS,
  type MailLevel,
  type MailPreference,
  type MailReason,
} from '@/lib/mail-prefs/mail-prefs-core';

type View = { email: string; preference: MailPreference; status: string; paused: boolean };
type Body = Record<string, unknown>;

function untilLabel(iso: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
}

function ReasonChips({ value, onPick }: { value: MailReason | null; onPick: (r: MailReason) => void }) {
  return (
    <div className="mt-3">
      <p className="text-sm text-slate-400">Optional: what’s the reason?</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Reason">
        {MAIL_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => onPick(r)}
            aria-pressed={value === r}
            className={`rounded-full border px-3 py-1 text-sm ${
              value === r ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200' : 'border-slate-600 text-slate-300 hover:border-slate-400'
            }`}
          >
            {REASON_LABELS[r]}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toggle({ label, detail, on, onChange }: { label: string; detail: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-slate-700 bg-slate-900/60 p-4">
      <span>
        <span className="block font-medium text-white">{label}</span>
        <span className="block text-sm text-slate-400">{detail}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 accent-cyan-400"
      />
    </label>
  );
}

export default function MailPreferencesClient() {
  const params = useSearchParams();
  const token = params.get('t') || '';
  const [askLeave, setAskLeave] = useState(params.get('leave') === '1');
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [askReason, setAskReason] = useState(false);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/mail-preferences?t=${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async (r) => {
        const j = await r.json().catch(() => null);
        if (!r.ok || !j?.ok) throw new Error(j?.error || 'error');
        setView(j);
      })
      .catch((e) =>
        setError(
          e.message === 'invalid_token'
            ? 'This link did not work. Use the link from one of our emails, or write to us via the support page.'
            : 'We could not load your settings just now. Please try again in a minute.',
        ),
      );
  }, [token]);

  const send = useCallback(
    async (body: Body, note: string) => {
      setSaving(true);
      setSaved(null);
      try {
        const r = await fetch('/api/mail-preferences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ t: token, ...body }),
        });
        const j = await r.json().catch(() => null);
        if (!r.ok || !j?.ok) throw new Error(j?.error || 'error');
        setView(j);
        setSaved(note);
        return true;
      } catch {
        setSaved('Not saved. Please try again.');
        return false;
      } finally {
        setSaving(false);
      }
    },
    [token],
  );

  const shownError = token ? error : 'This link is missing its code. Use the link from one of our emails.';
  if (shownError) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12 text-slate-300">
        <h1 className="text-2xl font-semibold text-white">Email preferences</h1>
        <p className="mt-4">{shownError}</p>
        <p className="mt-4">
          <a className="text-cyan-300 underline hover:text-cyan-200" href="/support">Support</a>
        </p>
      </main>
    );
  }
  if (!view) return <div className="mx-auto max-w-xl px-4 py-10 text-slate-400">Loading…</div>;

  const p = view.preference;
  const paused = view.paused;
  const left = Boolean(p.leftAt);

  const pickLevel = async (level: MailLevel) => {
    if (level === p.level && !left && !paused) return;
    const lower = MAIL_LEVELS.indexOf(level) < MAIL_LEVELS.indexOf(p.level);
    if (await send({ action: 'set', level }, 'Saved.')) setAskReason(lower);
  };

  return (
    <main className="mx-auto max-w-xl px-4 py-10 text-slate-300">
      <h1 className="text-2xl font-semibold text-white">Your Desirable Properties email</h1>
      <p className="mt-1 text-sm text-slate-500">For {view.email}. No sign-in needed: this page is yours through the link we sent.</p>

      {left ? (
        <section className="mt-6 rounded-xl border border-slate-700 bg-slate-900/70 p-5">
          <h2 className="text-lg font-semibold text-white">You have left the active DP list</h2>
          <p className="mt-1">We won’t email you about sessions, voting, pads or the book club.</p>
          {!p.reason ? <ReasonChips value={p.reason} onPick={(r) => send({ action: 'leave', reason: r }, 'Thanks, noted.')} /> : null}
          <button
            type="button"
            disabled={saving}
            onClick={() => send({ action: 'rejoin' }, 'Welcome back.')}
            className="mt-4 rounded-lg bg-cyan-500 px-4 py-2 font-medium text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            Rejoin the list
          </button>
        </section>
      ) : askLeave ? (
        <section className="mt-6 rounded-xl border border-amber-500/40 bg-slate-900/70 p-5">
          <h2 className="text-lg font-semibold text-white">Leave the active DP list?</h2>
          <p className="mt-1">You’d get no more DP email: no session or voting mail, no pad notices, no book club reading.</p>
          <p className="mt-2 text-sm text-slate-400">
            Busy for a while? Pausing stops everything for a month and then picks up again with your current settings.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={async () => (await send({ action: 'leave' }, 'Done. You have left the list.')) && setAskLeave(false)}
              className="rounded-lg bg-amber-400 px-4 py-2 font-medium text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              Leave the list
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={async () => (await send({ action: 'pause' }, 'Paused for a month.')) && setAskLeave(false)}
              className="rounded-lg border border-cyan-400 px-4 py-2 font-medium text-cyan-200 hover:bg-cyan-400/10 disabled:opacity-50"
            >
              Pause for 1 month instead
            </button>
            <button type="button" onClick={() => setAskLeave(false)} className="px-3 py-2 text-slate-400 hover:text-slate-200">
              Keep my settings
            </button>
          </div>
        </section>
      ) : paused ? (
        <section className="mt-6 rounded-xl border border-slate-700 bg-slate-900/70 p-5">
          <h2 className="text-lg font-semibold text-white">Paused until {untilLabel(p.pausedUntil)}</h2>
          <p className="mt-1">Nothing until then. After that your settings below apply again.</p>
          <button
            type="button"
            disabled={saving}
            onClick={() => send({ action: 'resume' }, 'Resumed.')}
            className="mt-4 rounded-lg border border-cyan-400 px-4 py-2 font-medium text-cyan-200 hover:bg-cyan-400/10 disabled:opacity-50"
          >
            Resume now
          </button>
        </section>
      ) : null}

      {!left ? (
        <>
          <section className="mt-8">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Session and voting email</h2>
            <div className="mt-3 grid gap-2" role="radiogroup" aria-label="How much session and voting email">
              {MAIL_LEVELS.map((level) => {
                const on = p.level === level;
                return (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={saving}
                    onClick={() => pickLevel(level)}
                    className={`rounded-lg border p-4 text-left ${
                      on ? 'border-cyan-400 bg-cyan-400/10' : 'border-slate-700 bg-slate-900/60 hover:border-slate-500'
                    }`}
                  >
                    <span className="block font-medium text-white">
                      {LEVEL_LABELS[level].title}
                      {level === 'reminders' ? <span className="ml-2 text-xs text-slate-500">(default)</span> : null}
                    </span>
                    <span className="block text-sm text-slate-400">{LEVEL_LABELS[level].detail}</span>
                  </button>
                );
              })}
            </div>
            {askReason ? <ReasonChips value={p.reason} onPick={(r) => send({ action: 'set', level: p.level, reason: r }, 'Thanks, noted.').then(() => setAskReason(false))} /> : null}
          </section>

          <section className="mt-8 grid gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Also</h2>
            <Toggle
              label="Co-editor and pad notices"
              detail="Proposals waiting for your approval and updates on proposal pads you’re part of."
              on={p.coeditor}
              onChange={(v) => send({ action: 'set', coeditor: v }, 'Saved.')}
            />
            <Toggle
              label="Book club reading"
              detail="This week's reading for the Overweb Book Club."
              on={p.bookClub}
              onChange={(v) => send({ action: 'set', bookClub: v }, 'Saved.')}
            />
          </section>

          {!askLeave ? (
            <p className="mt-8 text-sm text-slate-500">
              {!paused ? (
                <>
                  <button type="button" className="text-cyan-300 hover:text-cyan-200" onClick={() => send({ action: 'pause' }, 'Paused for a month.')}>
                    Pause everything for 1 month
                  </button>
                  {' · '}
                </>
              ) : null}
              <button type="button" className="text-slate-400 underline hover:text-slate-200" onClick={() => setAskLeave(true)}>
                Leave the active DP list
              </button>
            </p>
          ) : null}
        </>
      ) : null}

      <p className="mt-6 h-5 text-sm text-cyan-300" aria-live="polite">{saving ? 'Saving…' : saved}</p>
      <p className="mt-2 text-xs text-slate-500">
        Votes and reminders: you never get a reminder after you’ve voted. Questions? <a className="text-cyan-300 hover:text-cyan-200" href="/support">Support</a>
      </p>
    </main>
  );
}
