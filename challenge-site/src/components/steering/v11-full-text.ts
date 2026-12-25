import type { FullText } from '@/lib/v11-steering-core';

/** The whole text of one proposal, read when somebody asks for it. Throws an Error with a message to show. */
export async function readFullText(ml: string, id: string, fresh = false): Promise<FullText> {
  const query = new URLSearchParams({ ml, id, ...(fresh ? { fresh: '1' } : {}) });
  const res = await fetch(`/api/steering/v11/text?${query}`).catch(() => null);
  if (!res) throw new Error('Could not reach the server. Try again.');
  const body = (await res.json().catch(() => ({}))) as Partial<FullText> & { error?: string };
  if (!res.ok || !body.changes) throw new Error(body.error || 'Could not load the full text. Try again.');
  return body as FullText;
}
