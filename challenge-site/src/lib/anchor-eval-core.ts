/**
 * Pure parts of the anchor evaluation (src/lib/anchor-eval.server.ts), so scripts/anchor-eval.test.mjs can drive them.
 */
import { createHash } from 'node:crypto';

export const ANCHOR_EVAL_PROMPT_VERSION = '2';

export type AnchorCandidate = {
  proposalId: string;
  patchMode: 'replace' | 'insert' | 'insert_after';
  originalText: string;
  proposedText: string;
  rationale: string | null;
  /** Gov Hub says the anchor is no longer in the chapter (needs-review or obsolete): find where it belongs now. */
  lost?: boolean;
};

export function anchorInputHash(c: Pick<AnchorCandidate, 'patchMode' | 'originalText' | 'proposedText' | 'lost'>): string {
  const parts: unknown[] = [ANCHOR_EVAL_PROMPT_VERSION, c.patchMode, c.originalText.trim(), c.proposedText.trim()];
  // Anchored proposals keep their old hashes; a proposal that loses its anchor is evaluated again.
  if (c.lost) parts.push('lost', LOST_PROMPT_VERSION);
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

export const LOST_PROMPT_VERSION = '1';


/** Turn the model's answer for a lost anchor into the stored verdict. Pure, for tests. */
export function lostOutcome(
  data: { verdict: string; best_block: number; placement: string },
  passages: string[],
): { verdict: 'best' | 'better_elsewhere' | 'covered'; suggestedPassage: string | null; suggestedMode: string | null } {
  const block = data.best_block >= 0 ? passages[data.best_block] : undefined;
  if (data.verdict === 'covered' && block) return { verdict: 'covered', suggestedPassage: block, suggestedMode: null };
  if (data.verdict === 'relocate' && block) {
    const mode = ['replace', 'insert', 'insert_after'].includes(data.placement) ? data.placement : 'insert_after';
    return { verdict: 'better_elsewhere', suggestedPassage: block, suggestedMode: mode };
  }
  return { verdict: 'best', suggestedPassage: null, suggestedMode: null };
}
