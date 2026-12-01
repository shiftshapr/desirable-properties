import type { SessionStateEvent } from '@/lib/sessions/session-state-core';

/**
 * The last snapshot of the session state store (session-state-store.server.ts loads it). Kept in a plain module so
 * that synchronous readers (the session registry, Node test scripts) can use it; empty until loaded, so a session
 * opened only from the admin reads as not yet open until the store has been read (fail closed).
 */
let snapshot: readonly SessionStateEvent[] = [];

export function setSessionStateSnapshot(events: readonly SessionStateEvent[]): void {
  snapshot = events;
}

export function sessionStateSnapshot(): readonly SessionStateEvent[] {
  return snapshot;
}
