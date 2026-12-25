'use client';

import { useState } from 'react';
import { BUILDER_GROUPS } from '@/data/builders';
import { PROJECT_LIMITS } from '@/lib/builder-projects';

const EMPTY = { name: '', summary: '', builder: '', repoUrl: '', linkUrl: '', contact: '', website: '' };
const INPUT = 'mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-base text-slate-100';
const LABEL = 'block text-sm font-medium text-slate-200';
const HINT = 'font-normal text-slate-400';

/** "Register your project" on /builders. It shows on the page once an admin has approved it. */
export default function ProjectRegistration() {
  const [fields, setFields] = useState(EMPTY);
  const [dps, setDps] = useState<number[]>([]);
  const [state, setState] = useState<'closed' | 'open' | 'sending' | 'sent'>('closed');
  const [error, setError] = useState<string | null>(null);

  const bind = (key: keyof typeof EMPTY) => ({
    value: fields[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      setFields((f) => ({ ...f, [key]: value }));
    },
  });
  const toggle = (dp: number) => setDps((list) => (list.includes(dp) ? list.filter((d) => d !== dp) : [...list, dp]));

  async function send(ev: React.FormEvent) {
    ev.preventDefault();
    setState('sending');
    setError(null);
    try {
      const res = await fetch('/api/builders/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, dps }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.message || 'It could not be sent. Please try again.');
      setFields(EMPTY);
      setDps([]);
      setState('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'It could not be sent.');
      setState('open');
    }
  }

  if (state === 'sent') {
    return (
      <p role="status" className="rounded-xl border border-emerald-800/60 bg-emerald-950/30 px-5 py-4 text-emerald-200">
        Thank you. Your project is saved. We look at each one before it shows here.
      </p>
    );
  }

  if (state === 'closed') {
    return (
      <button
        type="button"
        onClick={() => setState('open')}
        className="inline-flex rounded-lg bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300"
      >
        Register your project →
      </button>
    );
  }

  return (
    <form onSubmit={send} aria-label="Register your project" className="max-w-4xl space-y-5 rounded-2xl border border-slate-700 bg-slate-900/60 p-5 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={LABEL}>
          Project name
          <input {...bind('name')} required maxLength={PROJECT_LIMITS.name} className={INPUT} />
        </label>
        <label className={LABEL}>
          Who is building it <span className={HINT}>(optional)</span>
          <input {...bind('builder')} maxLength={PROJECT_LIMITS.builder} className={INPUT} />
        </label>
      </div>
      <label className={LABEL}>
        What it does, in a sentence or two
        <textarea {...bind('summary')} required rows={3} maxLength={PROJECT_LIMITS.summary} className={INPUT} />
      </label>
      <fieldset>
        <legend className={LABEL}>Which properties does it focus on?</legend>
        <div className="mt-3 grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {BUILDER_GROUPS.map((group) => (
            <div key={group.key}>
              <p className="text-sm text-slate-400">{group.question}</p>
              {group.items.map((item) => (
                <label key={item.dp} className="flex cursor-pointer items-start gap-3 py-1.5 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={dps.includes(item.dp)}
                    onChange={() => toggle(item.dp)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-amber-400"
                  />
                  <span>
                    <span className="font-semibold text-amber-300">DP{item.dp}</span> {item.name}
                  </span>
                </label>
              ))}
            </div>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={LABEL}>
          Code <span className={HINT}>(a GitHub repo, for example)</span>
          <input {...bind('repoUrl')} inputMode="url" maxLength={PROJECT_LIMITS.url} placeholder="github.com/you/project" className={INPUT} />
        </label>
        <label className={LABEL}>
          Any other link <span className={HINT}>(a site, a demo, an article)</span>
          <input {...bind('linkUrl')} inputMode="url" maxLength={PROJECT_LIMITS.url} placeholder="example.com" className={INPUT} />
        </label>
      </div>
      <p className="text-sm text-slate-400">Fill in at least one of the two links.</p>
      <label className={LABEL}>
        Your email <span className={HINT}>(optional, never shown. We’d only use it to ask about this project.)</span>
        <input {...bind('contact')} type="email" autoComplete="email" maxLength={PROJECT_LIMITS.contact} className={INPUT} />
      </label>
      <input {...bind('website')} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={state === 'sending'}
          className="rounded-lg bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
        >
          {state === 'sending' ? 'Sending…' : 'Send for review'}
        </button>
        <button type="button" onClick={() => setState('closed')} className="rounded-lg border border-slate-600 px-5 py-3 text-sm text-white hover:border-slate-400">
          Cancel
        </button>
      </div>
    </form>
  );
}
