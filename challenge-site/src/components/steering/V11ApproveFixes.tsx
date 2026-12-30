'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { fetchWithFreshSignIn } from '@/lib/fetch-fresh-signin';

/** One click approves every edit set from the book-wide checks, one after another (Gov Hub keeps one per document). */
export default function V11ApproveFixes({
  sets,
  label = 'Approve all of them',
}: {
  sets: Array<{ ml: string; id: string; name: string }>;
  label?: string;
}) {
  const router = useRouter();
  const [done, setDone] = useState<number | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);

  async function approveAll() {
    setFailed([]);
    setDone(0);
    const problems: string[] = [];
    for (const [n, s] of sets.entries()) {
      try {
        const res = await fetchWithFreshSignIn('/api/steering/v11/approve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ml: s.ml, proposal_id: s.id }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          problems.push(`${s.name}: ${data.error || `Gov Hub said no (${res.status}).`}`);
          if (res.status === 401 || res.status === 403) break; // the rest would be refused the same way
        }
      } catch {
        problems.push(`${s.name}: could not reach the server.`);
      }
      setDone(n + 1);
    }
    setFailed(problems);
    setFinished(!problems.length);
    setDone(null);
    router.refresh();
  }

  const busy = done !== null;
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={approveAll}
        disabled={busy || finished}
        className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
      >
        {busy ? `Approving… ${done} of ${sets.length} documents` : finished ? 'Approved' : label}
      </button>
      {busy ? <span className="ml-3 text-sm text-slate-300">Keep this page open until it finishes.</span> : null}
      {failed.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-rose-300" role="alert">
          {failed.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
