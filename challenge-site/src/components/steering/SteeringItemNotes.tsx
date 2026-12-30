import { PassageMarkdown } from '@/components/BookMarkdown';
import type { V11Item, V11Said } from '@/lib/v11-steering-core';
import { needsRefit, sameWording } from '@/lib/v11-steering-core';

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
  const wording = item.currentWording;
  // The newest wording is shown in full once, so its own vote does not repeat it.
  const comments = item.comments.filter((c) => c.note || !sameWording(c.revisedText, wording?.text));
  if (!moved && !item.stuckReason && !comments.length && !wording && !item.earlierVotes.length) return null;
  return (
    <div className="mt-2 space-y-1.5 text-sm">
      {moved || item.stuckReason ? (
        <p className="rounded-md border border-amber-800/60 bg-amber-950/20 px-2.5 py-1.5 text-amber-100">
          {moved
            ? 'Another approved change reworded the passage this edits, so it cannot go in until it is fitted to the new text.'
            : `It was agreed but did not go in: ${item.stuckReason}`}
        </p>
      ) : null}
      {wording ? (
        <div className="rounded-md border border-emerald-800/60 bg-emerald-950/20 px-2.5 py-1.5 text-emerald-50">
          <p className="text-xs font-semibold text-emerald-200">New wording by {wording.by}. This is the version to vote on.</p>
          <PassageMarkdown className="mt-1">{wording.text}</PassageMarkdown>
        </div>
      ) : null}
      {comments.map((c, i) => (
        <Said key={i} said={c} hideText={sameWording(c.revisedText, wording?.text)} />
      ))}
      {item.earlierVotes.length ? (
        <details>
          <summary className="cursor-pointer text-cyan-300 hover:text-cyan-200">
            Votes on the earlier wording ({item.earlierVotes.length}), no longer counted
          </summary>
          <div className="mt-1.5 space-y-1.5">
            {item.earlierVotes.map((c, i) => (
              <Said key={i} said={c} />
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}

function Said({ said: c, hideText = false }: { said: V11Said; hideText?: boolean }) {
  return (
    <div className="border-l-2 border-violet-700/70 pl-2.5 text-slate-300">
      <p>
        <span className="text-white">{c.mine ? 'You' : c.name}</span>
        {DID[c.decision] ? ` ${DID[c.decision]}` : ''}
        {c.note ? ': ' : ''}
        <span className="whitespace-pre-wrap break-words">{c.note}</span>
      </p>
      {c.revisedText && !hideText ? (
        <details className="mt-1">
          <summary className="cursor-pointer text-cyan-300 hover:text-cyan-200">{c.mine ? 'Your wording' : 'Their wording'}</summary>
          <PassageMarkdown className="mt-1">{c.revisedText}</PassageMarkdown>
        </details>
      ) : null}
    </div>
  );
}
