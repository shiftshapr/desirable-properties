'use client';

import { useState, type FormEvent } from 'react';

/**
 * "Interested in running for council?" form (Daveed, 18 Dec 2026). Posts to Gov Hub's public join-email
 * endpoint for the council's interest list; Gov Hub emails a link to confirm, and the layer admins see the
 * list in Gov Hub. Nothing is sent until the person confirms.
 */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RunForCouncilForm({ joinUrl }: { joinUrl: string }) {
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = email.trim();
    if (!EMAIL_RE.test(v)) {
      setError('Please enter a valid email address.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const res = await fetch(joinUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: v,
          message: note.trim(),
          source: `dp-council:${window.location.hostname}`,
          source_url: window.location.href,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { info?: string; error?: string };
      const already = !res.ok && /already on/i.test(j.error ?? '');
      if (!res.ok && !already) throw new Error(j.error || 'That did not work. Please try again.');
      setDone(
        already
          ? 'You are already on the list. We will tell you when nominations open.'
          : 'Thanks. Please check your inbox and click the link to confirm. We will tell you when nominations open.',
      );
    } catch (err) {
      setError(err instanceof TypeError ? 'We could not reach the server. Please try again.' : (err as Error).message);
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="mt-4 rounded-lg border border-cyan-300/60 px-4 py-3 text-slate-100">
        {done}
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 max-w-xl space-y-3">
      <label className="block">
        <span className="text-sm text-slate-300">Your email</span>
        <input
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.org"
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
        />
      </label>
      <label className="block">
        <span className="text-sm text-slate-300">A line about you (optional)</span>
        <textarea
          name="message"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What you would bring to the council"
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={sending}
        className="inline-flex items-center rounded-lg bg-cyan-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-cyan-600 disabled:opacity-60"
      >
        {sending ? 'Sending…' : "I'm interested in running"}
      </button>
    </form>
  );
}
