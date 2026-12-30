/**
 * Where a proposal's passage went (owner, 29 Dec 2026: "there were instances where we were not able to implement"):
 * when another accepted change reworded it, find the closest wording in the current text, as a starting point somebody
 * checks. Pure.
 */
const words = (s: string) => s.toLowerCase().replace(/[’]/g, "'").match(/[a-z0-9']+/g) || [];

/** Share of words two texts have in common, 0 to 1 (repeated words count as often as both have them). */
export function wordOverlap(a: string, b: string): number {
  const wa = words(a);
  const wb = words(b);
  if (!wa.length || !wb.length) return 0;
  const left = new Map<string, number>();
  for (const w of wa) left.set(w, (left.get(w) || 0) + 1);
  let both = 0;
  for (const w of wb) {
    const n = left.get(w) || 0;
    if (n > 0) {
      both += 1;
      left.set(w, n - 1);
    }
  }
  return (2 * both) / (wa.length + wb.length);
}

const sentences = (s: string) => s.match(/[^.!?]+(?:[.!?]+["”')\]]*|$)\s*/g) || [s];

/** The run of sentences in the current text closest to `original`, or null when nothing shares most of its words. */
export function closestPassage(original: string, passages: string[], least = 0.6): string | null {
  const size = sentences(original.trim()).length;
  let best: { text: string; score: number } | null = null;
  for (const p of passages) {
    const parts = sentences(p);
    for (let n = Math.max(1, size - 1); n <= size + 1; n += 1) {
      for (let i = 0; i + n <= Math.max(n, parts.length); i += 1) {
        const text = parts.slice(i, i + n).join('').trim();
        const score = wordOverlap(original, text);
        if (text && score > (best?.score ?? 0)) best = { text, score };
      }
    }
  }
  // A passage over several paragraphs, such as a heading and its text, is looked for whole. Without this the heading
  // was left out, and accepting the change would have kept a heading with nothing of its own under it.
  const count = original.trim().split(/\n\s*\n/).length;
  if (count > 1) {
    for (let i = 0; i + count <= passages.length; i += 1) {
      const text = passages.slice(i, i + count).join('\n\n').trim();
      const score = wordOverlap(original, text);
      if (score > (best?.score ?? 0)) best = { text, score };
    }
  }
  return best && best.score >= least ? best.text : null;
}

/** Where a proposal that adds text puts it, next to a passage that stays; null when it replaces the passage. */
export function addsText(patchMode: string): 'above' | 'below' | null {
  if (patchMode === 'insert_after') return 'below';
  return patchMode === 'insert' || patchMode === 'insert_before' ? 'above' : null;
}

/** The added text already holds the passage it goes next to, so saving it would put that passage in the chapter twice. */
export function repeatsPassage(patchMode: string, passage: string, text: string): boolean {
  const flat = (t: string) => t.split(/\s+/).filter(Boolean).join(' ');
  return Boolean(addsText(patchMode) && flat(passage) && flat(text).includes(flat(passage)));
}
