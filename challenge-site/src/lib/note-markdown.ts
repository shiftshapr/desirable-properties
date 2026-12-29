/**
 * A note that quotes chapter markup, ready to render inline. A quoted heading ("### 3.12 Title") becomes bold,
 * as it cannot be a heading in the middle of a sentence, and a leading "6." stays text instead of starting a list.
 */
export function inlineNoteSource(note: string): string {
  return String(note || '')
    .replace(/(["“'‘])#{1,6}\s+([^"”'’\n]+?)\s*(?=["”'’])/g, (_m, quote: string, title: string) =>
      `${quote}**${title.replace(/\*\*/g, '')}**`)
    .trim()
    .replace(/^(\d+)([.)])(\s)/, '$1\\$2$3')
    .replace(/^([#>+*-])(\s)/, '\\$1$2');
}

/** One plain line of a text, without its markup, cut to `max` characters. */
export function plainSnippet(text: string, max: number): string {
  const flat = String(text || '')
    .replace(/^\s*(?:#{1,6}|>)\s+/gm, '')
    .replace(/\s#{2,6}\s+/g, ' ') // Gov Hub joins paragraphs, so a heading can sit mid-line
    .replace(/\*\*|__|`/g, '')
    .replace(/(^|[\s("“])\*(\S(?:[^*]*\S)?)\*/g, '$1$2')
    .replace(/\\([\\.*_#[\]()~>+-])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}
