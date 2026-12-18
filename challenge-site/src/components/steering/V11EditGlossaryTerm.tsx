'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { fetchWithFreshSignIn } from '@/lib/fetch-fresh-signin';

/** Reword a pending chapter item (glossary term or text change) and approve the new wording in one step (steering members, owner 17 Dec 2026). */
export default function V11EditGlossaryTerm({ ml, proposalId, text }: { ml: string; proposalId: string; text: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(text);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetchWithFreshSignIn('/api/steering/v11/revise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ml, proposal_id: proposalId, proposed_text: value, note }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        setMessage({ ok: false, text: data.error || `Gov Hub said no (${res.status}).` });
      } else {
        setMessage({ ok: true, text: data.message || 'Reworded and approved.' });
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
          className="rounded-md border border-teal-600 px-2.5 py-1 text-xs font-semibold text-teal-100 hover:bg-teal-900/40"
        >
          Edit wording
        </button>
        {message ? (
          <span className={`text-xs ${message.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{message.text}</span>
        ) : null}
      </span>
    );
  }
  return (
    <span className="mt-2 block w-full space-y-2">
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={3}
        className="w-full rounded-md border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
        aria-label="New wording"
      />
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="What changed and why (shown to the author)"
        className="w-full rounded-md border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
      />
      <span className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={busy || !note.trim() || !value.trim()}
          className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Save and approve'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-slate-400 hover:text-white">
          Cancel
        </button>
        {message ? <span className="text-xs text-rose-300">{message.text}</span> : null}
      </span>
    </span>
  );
}
