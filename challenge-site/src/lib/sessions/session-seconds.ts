import type { SecondRow } from '@/lib/sessions/seconding-core';

/**
 * The last read of the seconds given on session pages during verification (Gov Hub signals, pad_kind session_second),
 * by session slug. session-seconds-store.server.ts loads it; the session registry reads it synchronously. A slug that
 * has not been read yet is absent (undefined): its questions that wait for a second stay off screening and the ballot,
 * and the ballot is not registered with Gov Hub until the seconds have been read (fail closed).
 *
 * Kept on globalThis: the page and the API route can each get their own copy of this module, and a page reloaded right
 * after a second must show it.
 */
type SecondsState = { snapshot: Record<string, readonly SecondRow[]>; loadedAt: Map<string, number> };
const g = globalThis as typeof globalThis & { __dpSessionSeconds?: SecondsState };
const state: SecondsState = (g.__dpSessionSeconds ??= { snapshot: {}, loadedAt: new Map() });

/** When each session's seconds were last read (ms). */
export const secondsLoadedAt = state.loadedAt;

export function setSessionSecondsSnapshot(slug: string, rows: readonly SecondRow[]): void {
  state.snapshot = { ...state.snapshot, [slug]: rows };
}

export function sessionSecondsSnapshot(): Readonly<Record<string, readonly SecondRow[]>> {
  return state.snapshot;
}
