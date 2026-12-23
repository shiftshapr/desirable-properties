'use client';

import { useState } from 'react';
import { landOn, sendSecond } from './second-client';

/** "Withdraw my second", on the draft ballot question the viewer seconded, while the review is open. */
export default function WithdrawSecond({ slug, questionKey }: { slug: string; questionKey: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function withdraw() {
    setBusy(true);
    setError(null);
    const r = await sendSecond(slug, questionKey, 'withdraw');
    if (r.ok) return landOn(r.view, questionKey);
    setError(r.error);
    setBusy(false);
  }

  return (
    <span className="mt-2 flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={busy}
        onClick={() => void withdraw()}
        className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-100 hover:border-cyan-600 disabled:opacity-50"
      >
        Withdraw my second
      </button>
      {error ? <span role="alert" className="text-red-300">{error}</span> : null}
    </span>
  );
}
