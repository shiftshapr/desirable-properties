import type { AckRequestItem } from '@/lib/v11-front-matter-core';

/**
 * Requests sent with the Acknowledgements request form, for steering members only (they hold private details, so
 * Gov Hub lists them to reviewers alone). Deciding stays on Gov Hub's review page; an accepted request stays here
 * until its change is in the text and the request is marked Done.
 */
export default function AckRequestsBlock({ items, reviewUrl }: { items: AckRequestItem[]; reviewUrl: string }) {
  return (
    <div className="mt-4 rounded-lg border border-amber-800/60 bg-amber-950/20 p-4">
      <h3 className="text-base font-semibold text-amber-100">
        Requests from the acknowledgements form ({items.length})
      </h3>
      <p className="mt-1 text-sm text-amber-100/80">
        Only steering members see these. Decide each one on Gov Hub; once accepted, its change still has to be made in
        the text above, and the request is marked Done when it is.
      </p>
      <ul className="mt-3 divide-y divide-amber-900/50">
        {items.map((r) => (
          <li key={r.id} className="py-3 text-sm text-slate-200">
            <p>
              <span className="font-semibold text-white">{r.requestedName || r.currentName || 'Someone'}</span>
              <span className="text-slate-400">
                {' '}
                · {r.kindLabel}
                {r.currentName && r.requestedName && r.currentName !== r.requestedName
                  ? ` (listed now as ${r.currentName})`
                  : ''}
                {' '}· {r.reference}
              </span>
              <span
                className={`ml-2 rounded px-2 py-0.5 text-xs ${
                  r.status === 'new' ? 'bg-amber-500/20 text-amber-200' : 'bg-emerald-500/20 text-emerald-200'
                }`}
              >
                {r.status === 'new' ? 'Needs a decision' : 'Accepted, not in the text yet'}
              </span>
            </p>
            {r.callForInput || r.targetList ? (
              <p className="mt-1 text-slate-400">
                {[r.callForInput, r.targetList ? `List: ${r.targetList}` : null].filter(Boolean).join(' · ')}
              </p>
            ) : null}
            {r.contribution ? <p className="mt-1 text-slate-300">“{r.contribution}”</p> : null}
            {r.contributionUrl ? (
              <a href={r.contributionUrl} className="mt-1 inline-block text-cyan-300 underline hover:text-cyan-200" rel="noopener noreferrer">
                Their evidence link
              </a>
            ) : null}
            {r.nextStep ? <p className="mt-1 text-xs text-slate-400">Next step: {r.nextStep}</p> : null}
          </li>
        ))}
      </ul>
      <a href={reviewUrl} className="mt-2 inline-block font-semibold text-cyan-300 underline hover:text-cyan-200">
        Decide on Gov Hub
      </a>
    </div>
  );
}
