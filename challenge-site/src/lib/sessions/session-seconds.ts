import type { SecondRow } from '@/lib/sessions/seconding-core';

/**
 * The last read of the seconds given on session pages during verification (Gov Hub signals, pad_kind session_second),
 * by session slug. session-seconds-store.server.ts loads it; the session registry reads it synchronously. A slug that
 * has not been read yet is absent (undefined): its questions that wait for a second stay off screening and the ballot,
 * and the ballot is not registered with Gov Hub until the seconds have been read (fail closed).
 */
let snapshot: Record<string, readonly SecondRow[]> = {};

export function setSessionSecondsSnapshot(slug: string, rows: readonly SecondRow[]): void {
  snapshot = { ...snapshot, [slug]: rows };
}

export function sessionSecondsSnapshot(): Readonly<Record<string, readonly SecondRow[]>> {
  return snapshot;
}
