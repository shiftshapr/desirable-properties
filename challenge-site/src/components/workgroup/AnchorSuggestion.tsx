import type { ReviewAnchorEval } from '@/lib/workgroup-review-types';

function snippet(text: string, max = 180): string {
  const flat = String(text || '').replace(/^#{1,6}\s+/, '').replace(/[*_`>]/g, '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

const PLACE: Record<ReviewAnchorEval['suggestedMode'], string> = {
  replace: 'In place of',
  insert: 'Above',
  insert_after: 'Below',
};

/**
 * Claude's placement check on a pending proposal, shared by the Review tab and the proposal pad.
 * move: a better place exists. relocate: the passage was rewritten, here is where it belongs now.
 * covered: the current chapter already says what it adds.
 */
export default function AnchorSuggestion({
  flag,
  canAct,
  onMove,
  onKeep,
  steering = false,
}: {
  flag: ReviewAnchorEval;
  canAct: boolean;
  onMove: () => void;
  onKeep: () => void;
  /** The steering committee decides here (editorial freeze). */
  steering?: boolean;
}) {
  const covered = flag.kind === 'covered';
  const heading = covered
    ? 'Claude: the current chapter already covers this'
    : flag.kind === 'relocate'
      ? 'Claude suggests where this belongs in the current chapter'
      : 'Claude suggests a better place for this';
  return (
    <div className="mt-3 rounded-lg border border-amber-800/60 bg-amber-950/20 px-3 py-2 text-sm">
      <p className="font-medium text-amber-100">{heading}</p>
      <p className="mt-1 text-slate-300">{flag.reason}</p>
      {flag.suggestedPassage ? (
        <p className="mt-2 text-xs text-slate-400">
          {covered ? 'Covered by' : `Suggested: ${PLACE[flag.suggestedMode].toLowerCase()}`} “{snippet(flag.suggestedPassage)}”
        </p>
      ) : null}
      {canAct ? (
        <>
          <div className="mt-2 flex flex-wrap gap-2">
            {covered ? null : (
              <button
                type="button"
                onClick={onMove}
                className="rounded-lg border border-amber-700 px-3 py-1 text-sm text-amber-100 hover:border-amber-400"
              >
                {flag.kind === 'relocate' ? 'Re-anchor to suggested passage…' : 'Move to suggested passage…'}
              </button>
            )}
            <button
              type="button"
              onClick={onKeep}
              className="rounded-lg px-3 py-1 text-sm text-slate-400 hover:text-slate-200"
            >
              {covered ? 'Hide this note' : flag.kind === 'relocate' ? 'Hide this suggestion' : 'Keep it where it is'}
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {covered
              ? 'If you agree, Decline it with a note pointing to the passage that covers it.'
              : 'This opens the revise form set to that passage. Nothing moves until you save it there.'}
          </p>
        </>
      ) : (
        <p className="mt-1 text-xs text-slate-500">{steering ? 'The steering committee decides.' : 'Co-editors decide.'}</p>
      )}
    </div>
  );
}
