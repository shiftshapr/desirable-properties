/**
 * Editorial pass notes on proposal pads: for each open proposal, what it conflicts with (if anything), options a
 * co-editor can take to reduce the conflict (narrow it, add consent, move it, merge it), and notes on fit, placement
 * and ways to strengthen it. Written by an editorial pass over the open Version 1.1 proposals and bundled as
 * src/data/proposal-pad-editorial-notes.json. Nothing here changes a chapter: an option only pre-fills the pad's
 * Revise form, and the co-editors decide.
 *
 * Pure (no server-only imports), so scripts/pad-editorial.test.mjs can load it. A note shows only while the
 * proposal's text is the one it was written from (same hash as the plain-language summary).
 */
export type EditorialOptionType = 'narrow' | 'consent' | 'scope' | 'merge' | 'move' | 'strengthen' | 'other';

export const OPTION_TYPE_LABEL: Record<EditorialOptionType, string> = {
  narrow: 'Narrow it',
  consent: 'Add consent',
  scope: 'Limit its scope',
  merge: 'Merge',
  move: 'Move it',
  strengthen: 'Strengthen it',
  other: 'Option',
};

export type EditorialOption = {
  /** Stable within one proposal's notes ("a", "b", ...). */
  id: string;
  type: EditorialOptionType;
  title: string;
  /** Why this option helps, grounded in the proposal's own text and the chapters it cites. */
  why: string;
  /** The full revised proposal text this option suggests; absent when the option is advice only. */
  text?: string;
  /** A chapter block (exact Markdown) to move the proposal to; absent keeps it where it is. */
  passage?: string;
  mode?: 'replace' | 'insert' | 'insert_after';
  /** Another chapter ("DP24") the text moves to; `passage` is then a block of that chapter. */
  chapter?: string;
};

export type EditorialConflict = {
  /** What it conflicts with, e.g. "DP4 §13.5" or "Proposal 3ab20604". */
  with: string;
  note: string;
};

export type EditorialKind = 'conflict' | 'resolves' | 'clear';

export type EditorialNotes = {
  /**
   * conflict: at least one conflict to resolve. resolves: the proposal is itself the fix for a contradiction already
   * in the book. clear: none found; the notes are for fit and strength.
   */
  kind: EditorialKind;
  conflicts: EditorialConflict[];
  fit: string | null;
  placement: string | null;
  options: EditorialOption[];
  model: string;
  generatedAt: string;
};

type SeedItem = {
  inputHash: string;
  kind: string;
  conflicts?: EditorialConflict[];
  fit?: string | null;
  placement?: string | null;
  options?: EditorialOption[];
};

export type EditorialSeed = { model?: string; generatedAt?: string; items?: Record<string, SeedItem> };

const TYPES = Object.keys(OPTION_TYPE_LABEL);

/** The notes for this proposal, only while its text is what the pass read (hash match); otherwise null. */
export function pickEditorialNotes(seed: EditorialSeed, proposalId: string, hash: string): EditorialNotes | null {
  const row = seed.items?.[proposalId];
  if (!row || row.inputHash !== hash) return null;
  const options = (row.options || [])
    .filter((o) => o && o.id && o.title && o.why)
    .map((o) => ({ ...o, type: (TYPES.includes(o.type) ? o.type : 'other') as EditorialOptionType }));
  const conflicts = (row.conflicts || []).filter((c) => c && c.with && c.note);
  if (!options.length && !conflicts.length && !row.fit && !row.placement) return null;
  return {
    kind: (row.kind === 'conflict' || row.kind === 'resolves') && conflicts.length ? row.kind : 'clear',
    conflicts,
    fit: row.fit || null,
    placement: row.placement || null,
    options,
    model: seed.model || '',
    generatedAt: seed.generatedAt || '',
  };
}

/** What the Revise form starts from when a co-editor takes an option (ReviewReviseForm's draft shape). */
export function optionDraft(
  option: EditorialOption,
  current: { proposedText: string },
): { passageIndex: number; passage: string; patchMode: 'replace' | 'insert' | 'insert_after'; text: string; note: string } {
  return {
    passageIndex: option.passage ? 0 : -1,
    passage: option.passage || '',
    patchMode: option.mode || 'insert_after',
    text: option.text || current.proposedText,
    note: `${option.title}. ${option.why}`,
  };
}

/**
 * What one press on an option files: its text, in its suggested place, with the reason as the note the author reads.
 * Null for advice without new wording: that needs somebody to write the text.
 */
export function optionRevision(option: EditorialOption): { proposedText: string; note: string; originalText?: string; patchMode?: string; chapter?: string } | null {
  if (!option.text?.trim() || (option.chapter && !option.passage)) return null;
  return {
    proposedText: option.text,
    note: `${option.title}. ${option.why}`,
    ...(option.passage ? { originalText: option.passage, patchMode: option.mode || 'insert_after' } : {}),
    ...(option.chapter ? { chapter: option.chapter } : {}),
  };
}

/** The options this one already carries: their text is part of its text and goes in the same place. */
export function includedOptions(option: EditorialOption, all: EditorialOption[]): EditorialOption[] {
  const text = option.text?.trim();
  if (!text) return [];
  return all.filter(
    (o) => o.id !== option.id && o.text?.trim() && o.text.trim() !== text && text.includes(o.text.trim()) && o.passage === option.passage && o.mode === option.mode && o.chapter === option.chapter,
  );
}

/** The notes as Markdown for the pad's chat context. */
export function editorialContext(n: EditorialNotes): string {
  const lines = ['\n## Editorial pass notes (AI-generated; co-editors decide)'];
  if (n.kind === 'resolves') lines.push('This proposal fixes a contradiction that is already in the book.');
  for (const c of n.conflicts) lines.push(`- ${n.kind === 'resolves' ? 'Fixes a contradiction with' : 'Conflict with'} ${c.with}: ${c.note}`);
  if (n.fit) lines.push(`Fit: ${n.fit}`);
  if (n.placement) lines.push(`Placement: ${n.placement}`);
  for (const o of n.options) lines.push(`- Option (${OPTION_TYPE_LABEL[o.type]}): ${o.title}. ${o.why}`);
  return lines.join('\n');
}
