import { PassageMarkdown } from '@/components/BookMarkdown';
import type { V11Item } from '@/lib/v11-steering-core';
import { needsRefit } from '@/lib/v11-steering-core';

const DID: Record<string, string> = {
  accept: 'voted to accept',
  accept_revised: 'voted to accept with changes',
  decline: 'voted to decline',
  defer: 'voted to defer',
  approve: 'approved',
};

/** What is holding an item up, and what steering members said about it. */
export default function SteeringItemNotes({ item }: { item: V11Item }) {
  const moved = needsRefit(item);
  if (!moved && !item.stuckReason && !item.comments.length) return null;
  return (
    <div className="mt-2 space-y-1.5 text-sm">
      {moved || item.stuckReason ? (
        <p className="rounded-md border border-amber-800/60 bg-amber-950/20 px-2.5 py-1.5 text-amber-100">
          {moved
            ? 'Another approved change reworded the passage this edits, so it cannot go in until it is fitted to the new text.'
            : `It was agreed but did not go in: ${item.stuckReason}`}
        </p>
      ) : null}
      {item.comments.map((c, i) => (
        <div key={i} className="border-l-2 border-violet-700/70 pl-2.5 text-slate-300">
          <p>
            <span className="text-white">{c.mine ? 'You' : c.name}</span>
            {DID[c.decision] ? ` ${DID[c.decision]}` : ''}
            {c.note ? ': ' : ''}
            <span className="whitespace-pre-wrap break-words">{c.note}</span>
          </p>
          {c.revisedText ? (
            <details className="mt-1">
              <summary className="cursor-pointer text-cyan-300 hover:text-cyan-200">
                {c.mine ? 'Your wording' : 'Their wording'}
              </summary>
              <PassageMarkdown className="mt-1">{c.revisedText}</PassageMarkdown>
            </details>
          ) : null}
        </div>
      ))}
    </div>
  );
}
