/**
 * Chapter glossaries for Version 1.1 (owner, 2026-11-09 and 2026-12-05).
 *
 * Each DP chapter ends with an unnumbered "## Glossary" section, one passage per term:
 * "**Term**: Definition. *See also:* Other term." Terms change only through Gov Hub proposals in
 * patch mode glossary_term, one per term (Gov Hub services/dp_glossary.py): an add has the heading
 * as its original_text, an edit the term's current passage, a removal an empty proposed_text.
 * A chapter's pending ones are its glossary bundle, listed on the Glossary tab, where the deciders
 * (co-editors, or steering after the freeze) can approve them one by one or all at once.
 */

export const GLOSSARY_HEADING = '## Glossary';
export const GLOSSARY_PATCH_MODE = 'glossary_term';

const HEADING_RE = /^##\s+(?:\d+\.\s+)?Glossary\s*$/;
const TERM_RE = /^\*\*([^*\n]{1,120}?)\*\*\s*:\s*(\S[\s\S]*)$/;

export type GlossaryTerm = { term: string; definition: string; passage: string };

/** The term and definition of a glossary passage, or null if it is not one. */
export function parseTerm(passage: string | null | undefined): GlossaryTerm | null {
  const text = String(passage || '').trim();
  const m = TERM_RE.exec(text);
  return m ? { term: m[1].trim(), definition: m[2].trim(), passage: text } : null;
}

export function isGlossaryHeading(text: string | null | undefined): boolean {
  return HEADING_RE.test(String(text || '').trim());
}

/** Sort key: case and leading punctuation ignored, as Gov Hub sorts the section. */
export function alphaKey(term: string): string {
  return term.replace(/^[^0-9A-Za-z]+/, '').toLowerCase();
}

/** The terms in a chapter's Glossary section, from its Markdown blocks (chapter-passages). */
export function glossaryTermsFromPassages(passages: string[]): GlossaryTerm[] {
  const start = passages.findIndex((p) => isGlossaryHeading(p));
  if (start < 0) return [];
  const out: GlossaryTerm[] = [];
  for (const block of passages.slice(start + 1)) {
    if (/^#{1,2}\s/.test(block)) break;
    const t = parseTerm(block);
    if (t) out.push(t);
  }
  return out;
}

export type GlossaryAction = 'add' | 'edit' | 'remove';

/** What a glossary proposal does, from its texts. */
export function glossaryAction(item: { originalText?: string | null; proposedText?: string | null }): GlossaryAction {
  if (isGlossaryHeading(item.originalText)) return 'add';
  return String(item.proposedText || '').trim() ? 'edit' : 'remove';
}

/** The term a glossary proposal is about (its new wording, or the one it removes). */
export function glossaryTermOf(item: { originalText?: string | null; proposedText?: string | null }): string | null {
  return parseTerm(item.proposedText)?.term ?? parseTerm(item.originalText)?.term ?? null;
}

/** Checks a proposed passage the way Gov Hub will; null when it is fine. */
export function glossaryPassageError(passage: string): string | null {
  const text = passage.trim();
  if (!text) return 'Write the term and its definition.';
  if (/\n\s*\n/.test(text)) return 'A glossary term is one paragraph.';
  if (!parseTerm(text)) return 'A glossary term reads "**Term**: Definition."';
  return null;
}

/** Build a passage from a term and definition typed in separate fields. */
export function glossaryPassage(term: string, definition: string): string {
  return `**${term.trim().replace(/\*/g, '')}**: ${definition.trim()}`;
}

export type GlossaryResponse = { terms: GlossaryTerm[] };
