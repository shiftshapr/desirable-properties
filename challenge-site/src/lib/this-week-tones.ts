/** Tone of the weekly loop's current step (src/lib/this-week.ts). Client-safe: no data imports. */
export type ThisWeekTone = 'meeting' | 'live' | 'review' | 'screen' | 'vote' | 'results';

/** Tailwind classes per tone, shared by the header tag, the card and the hub. */
export const THIS_WEEK_TONE_CLASSES: Record<ThisWeekTone, { tag: string; dot: string; card: string; button: string; eyebrow: string }> = {
  meeting: { tag: 'bg-blue-950 text-blue-100', dot: 'bg-blue-300', card: 'border-blue-500/60 bg-blue-950/40', button: 'bg-blue-300 text-slate-950 hover:bg-blue-200', eyebrow: 'text-blue-200' },
  live: { tag: 'bg-rose-950 text-rose-100', dot: 'bg-rose-400', card: 'border-rose-500/60 bg-rose-950/40', button: 'bg-rose-300 text-slate-950 hover:bg-rose-200', eyebrow: 'text-rose-200' },
  review: { tag: 'bg-yellow-950 text-yellow-100', dot: 'bg-yellow-300', card: 'border-yellow-500/60 bg-yellow-950/30', button: 'bg-yellow-300 text-slate-950 hover:bg-yellow-200', eyebrow: 'text-yellow-200' },
  screen: { tag: 'bg-orange-950 text-orange-100', dot: 'bg-orange-300', card: 'border-orange-500/60 bg-orange-950/30', button: 'bg-orange-300 text-slate-950 hover:bg-orange-200', eyebrow: 'text-orange-200' },
  vote: { tag: 'bg-green-950 text-green-100', dot: 'bg-green-400', card: 'border-green-500/70 bg-green-950/40', button: 'bg-green-400 text-slate-950 hover:bg-green-300', eyebrow: 'text-green-200' },
  results: { tag: 'bg-slate-800 text-slate-100', dot: 'bg-slate-300', card: 'border-slate-600 bg-slate-900/60', button: 'bg-cyan-300 text-slate-950 hover:bg-cyan-200', eyebrow: 'text-slate-300' },
};
