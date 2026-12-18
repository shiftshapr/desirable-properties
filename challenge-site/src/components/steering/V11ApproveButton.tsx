'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { fetchWithFreshSignIn } from '@/lib/fetch-fresh-signin';

/**
 * One-click approval on the Version 1.1 to-do list. label says what Gov Hub will record (a second approval as a
 * steering stand-in, a co-editor approval, or an accept vote); Gov Hub enforces who may do it.
 */
export default function V11ApproveButton({ ml, proposalId, label }: { ml: string; proposalId: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function approve() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetchWithFreshSignIn('/api/steering/v11/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ml, proposal_id: proposalId }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        setMessage({ ok: false, text: data.error || `Gov Hub said no (${res.status}).` });
      } else {
        setMessage({ ok: true, text: data.message || 'Approved.' });
        router.refresh();
      }
    } catch {
      setMessage({ ok: false, text: 'Could not reach the server. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={approve}
        disabled={busy || Boolean(message?.ok)}
        className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
      >
        {busy ? 'Approving…' : label}
      </button>
      {message ? (
        <span className={`text-xs ${message.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{message.text}</span>
      ) : null}
    </span>
  );
}
