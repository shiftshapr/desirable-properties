import type { SecondingView } from '@/lib/sessions/seconding-core';

/** Second a question, or withdraw the viewer's second (browser only). */
export async function sendSecond(
  slug: string,
  question: string,
  action: 'second' | 'withdraw',
): Promise<{ ok: true; view: SecondingView } | { ok: false; error: string }> {
  try {
    const res = await fetch(`/api/sessions/${encodeURIComponent(slug)}/seconds`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, action }),
    });
    const json = (await res.json()) as SecondingView | { ok: false; error?: string };
    if ('questions' in json) return { ok: true, view: json };
    return { ok: false, error: json.error || 'That did not work. Reload the page and try again.' };
  } catch {
    return { ok: false, error: 'Could not reach the site. Try again.' };
  }
}

/**
 * Reload the page at the place the question now belongs: its entry on the draft ballot once it has a second, the
 * "Waiting for a second" list when it has none.
 */
export function landOn(view: SecondingView, key: string): void {
  const seconded = Boolean(view.questions.find((q) => q.key === key)?.seconders.length);
  window.history.replaceState(null, '', `#${seconded ? 'draft-ballot' : 'needs-second'}-${key}`);
  window.location.reload();
}
