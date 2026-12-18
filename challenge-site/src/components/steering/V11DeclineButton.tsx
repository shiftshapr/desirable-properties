'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { fetchWithFreshSignIn } from '@/lib/fetch-fresh-signin';

/** Decline a pending chapter proposal with a note for its author (steering members, owner 17 Dec 2026). */
export default function V11DeclineButton({ ml, proposalId }: { ml: string; proposalId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function decline() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetchWithFreshSignIn('/api/steering/v11/decline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ml, proposal_id: proposalId, note }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        setMessage({ ok: false, text: data.error || `Gov Hub said no (${res.status}).` });
      } else {
        setMessage({ ok: true, text: 'Declined.' });
        setOpen(false);
        router.refresh();
      }
    } catch {
      setMessage({ ok: false, text: 'Could not reach the server. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-md border border-rose-700 px-2.5 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-950/40"
        >
          Decline
        </button>
        {message ? (
          <span className={`text-xs ${message.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{message.text}</span>
        ) : null}
      </span>
    );
  }
  return (
    <span className="mt-2 block w-full space-y-2">
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Why it is declined (shown to the author)"
        className="w-full rounded-md border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
      />
      <span className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={decline}
          disabled={busy || !note.trim()}
          className="rounded-md bg-rose-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-60"
        >
          {busy ? 'Declining…' : 'Decline'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-slate-400 hover:text-white">
          Cancel
        </button>
        {message ? <span className="text-xs text-rose-300">{message.text}</span> : null}
      </span>
    </span>
  );
}
