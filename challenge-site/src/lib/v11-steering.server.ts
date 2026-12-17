import 'server-only';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { normalizeV11Todo, type V11Todo } from '@/lib/v11-steering-core';

/**
 * Version 1.1 steering to-do list from Gov Hub's public /api/doc/steering/v11/ (owner, 17 Dec 2026). Signed in, the
 * viewer's token is sent so Gov Hub can say what is waiting on them. null when Gov Hub does not answer (an older
 * Gov Hub without the endpoint answers 404).
 */
export async function loadV11Todo(idToken: string | null): Promise<V11Todo | null> {
  try {
    const res = await fetch(`${GOVHUB_PUBLIC_BASE_URL}/api/doc/steering/v11/`, {
      headers: { Accept: 'application/json', ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}) },
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return null;
    return normalizeV11Todo(await res.json());
  } catch {
    return null;
  }
}
