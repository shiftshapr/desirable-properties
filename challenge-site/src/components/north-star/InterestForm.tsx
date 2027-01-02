'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { GROUP_SIZES, INTEREST_LIMITS, TIMINGS, WORKFLOWS, type WorkflowKey } from '@/lib/north-star';

const EMPTY = { name: '', email: '', group: '', link: '', purpose: '', size: '', timing: '', website: '' };
const INPUT = 'mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-base text-slate-100';
const LABEL = 'block text-sm font-medium text-slate-200';
const HINT = 'font-normal text-slate-400';

/** "Tell us about your group" on /north-star. Goes to the private admin list. */
export default function InterestForm() {
  const [fields, setFields] = useState(EMPTY);
  const [workflows, setWorkflows] = useState<WorkflowKey[]>([]);
  const [state, setState] = useState<'open' | 'sending' | 'sent'>('open');
  const [error, setError] = useState<string | null>(null);
  const done = useRef<HTMLDivElement>(null);

  // The form is taller than the thank-you, so bring the thank-you into view.
  useEffect(() => {
    if (state === 'sent') done.current?.focus();
  }, [state]);

  const bind = (key: keyof typeof EMPTY) => ({
    value: fields[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = e.target.value;
      setFields((f) => ({ ...f, [key]: value }));
    },
  });
  const toggle = (key: WorkflowKey) =>
    setWorkflows((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));

  async function send(ev: React.FormEvent) {
    ev.preventDefault();
    setState('sending');
    setError(null);
    try {
      const res = await fetch('/api/north-star', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, workflows }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.message || 'It could not be sent. Please try again.');
      setState('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'It could not be sent.');
      setState('open');
    }
  }

  if (state === 'sent') {
    return (
      <div ref={done} tabIndex={-1} role="status" className="scroll-mt-28 rounded-2xl border border-emerald-800/60 bg-emerald-950/30 p-6 text-emerald-100 outline-none sm:p-8">
        <p className="text-xl font-semibold text-white">Thank you, {fields.name.trim()}.</p>
        <p className="mt-2">
          We have your note about {fields.group.trim()}. A person will read it and write to {fields.email.trim()}.
        </p>
        <p className="mt-4">
          Want to see it working first?{' '}
          <Link href="/this-week" className="font-semibold text-cyan-300 hover:text-cyan-200">
            Come to a Monday session →
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={send} aria-label="Tell us about your group" className="space-y-5 rounded-2xl border border-slate-700 bg-slate-900/60 p-5 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={LABEL}>
          Your name
          <input {...bind('name')} required autoComplete="name" maxLength={INTEREST_LIMITS.name} className={INPUT} />
        </label>
        <label className={LABEL}>
          Your email
          <input {...bind('email')} required type="email" autoComplete="email" maxLength={INTEREST_LIMITS.email} className={INPUT} />
        </label>
        <label className={LABEL}>
          Your group or community
          <input {...bind('group')} required maxLength={INTEREST_LIMITS.group} className={INPUT} />
        </label>
        <label className={LABEL}>
          A link about it <span className={HINT}>(optional)</span>
          <input {...bind('link')} inputMode="url" maxLength={INTEREST_LIMITS.link} placeholder="example.org" className={INPUT} />
        </label>
      </div>
      <label className={LABEL}>
        What would you use it for?
        <textarea
          {...bind('purpose')}
          required
          rows={4}
          maxLength={INTEREST_LIMITS.purpose}
          placeholder="What does your group need to agree on or write down?"
          className={INPUT}
        />
      </label>
      <fieldset>
        <legend className={LABEL}>
          Which workflows interest you? <span className={HINT}>(optional)</span>
        </legend>
        <div className="mt-2 grid gap-x-8 sm:grid-cols-2">
          {WORKFLOWS.map((w) => (
            <label key={w.key} className="flex cursor-pointer items-start gap-3 py-2 text-sm text-slate-200">
              <input type="checkbox" checked={workflows.includes(w.key)} onChange={() => toggle(w.key)} className="mt-0.5 h-5 w-5 shrink-0 accent-cyan-400" />
              <span>
                <span className="font-semibold text-white">{w.title}</span>
                <span className="block text-slate-400">{w.short}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        {([['size', 'How big is the group?', GROUP_SIZES], ['timing', 'When might you start?', TIMINGS]] as const).map(([key, text, options]) => (
          <label key={key} className={LABEL}>
            {text} <span className={HINT}>(optional)</span>
            <select {...bind(key)} className={INPUT}>
              <option value="">Choose one</option>
              {options.map(([value, option]) => (
                <option key={value} value={value}>{option}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <input {...bind('website')} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <p className="text-sm text-slate-400">
        Only the people who run this site see your answers. We’ll use your email to write back about this, and nothing else.{' '}
        <Link href="/privacy" className="text-cyan-300 hover:text-cyan-200">Privacy</Link>
      </p>
      {error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}
      <button
        type="submit"
        disabled={state === 'sending'}
        className="rounded-lg bg-cyan-400 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
      >
        {state === 'sending' ? 'Sending…' : 'I’m interested'}
      </button>
    </form>
  );
}
