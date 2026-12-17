'use client';

import { useState } from 'react';

type Kind = 'correct' | 'remove';

/** "Correct or remove" on a /people entry. Nothing changes until the person confirms by email, or an admin checks it. */
export default function IntroCorrection({ slug, name, intro }: { slug: string; name: string; intro: string }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>('correct');
  const [proposed, setProposed] = useState(intro);
  const [note, setNote] = useState('');
  const [contact, setContact] = useState('');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [confirmSent, setConfirmSent] = useState(false);

  async function send(ev: React.FormEvent) {
    ev.preventDefault();
    setState('sending');
    setError(null);
    try {
      const res = await fetch('/api/introductions/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, kind, proposed: proposed === intro ? '' : proposed, note, contact, website }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.message || 'It could not be sent. Please try again.');
      setConfirmSent(Boolean(body.confirmSent));
      setState('sent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'It could not be sent.');
      setState('idle');
    }
  }

  if (state === 'sent') {
    return (
      <p role="status" className="w-full rounded-lg border border-emerald-800/60 bg-emerald-950/30 px-3 py-2 text-sm text-emerald-200">
        {confirmSent
          ? 'Thank you. We emailed a confirm link to the address you registered for the session with. Nothing changes until you click it.'
          : 'Thank you. Your request is saved. We check that it comes from you before anything on the page changes.'}
      </p>
    );
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-slate-400 underline-offset-4 hover:text-cyan-200 hover:underline">
        Is this you? Correct or remove
      </button>
    );
  }

  return (
    <form onSubmit={send} className="w-full space-y-3 rounded-lg border border-slate-700 bg-slate-950/60 p-4">
      <p className="text-sm text-slate-300">
        If you are {name}, tell us what to change. Please only change your own introduction.
      </p>
      <fieldset className="flex flex-wrap gap-4 text-sm text-slate-200">
        <legend className="sr-only">What would you like?</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name={`kind-${slug}`} checked={kind === 'correct'} onChange={() => setKind('correct')} />
          Correct it
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name={`kind-${slug}`} checked={kind === 'remove'} onChange={() => setKind('remove')} />
          Take me off this page
        </label>
      </fieldset>
      {kind === 'correct' ? (
        <label className="block text-sm text-slate-300">
          What it should say
          <textarea
            value={proposed}
            onChange={(e) => setProposed(e.target.value)}
            rows={5}
            maxLength={1200}
            className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-base text-slate-100"
          />
        </label>
      ) : null}
      <label className="block text-sm text-slate-300">
        Anything else (optional)
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={1500}
          className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-base text-slate-100"
        />
      </label>
      <label className="block text-sm text-slate-300">
        How to reach you about it (optional, never shown)
        <input
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          maxLength={200}
          className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-base text-slate-100"
        />
      </label>
      <input
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="hidden"
        name="website"
      />
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={state === 'sending'}
          className="rounded-lg bg-cyan-700 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-600 disabled:opacity-50"
        >
          {state === 'sending' ? 'Sending…' : kind === 'remove' ? 'Take me off' : 'Send correction'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200">
          Cancel
        </button>
      </div>
    </form>
  );
}
