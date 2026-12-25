import crypto from 'crypto';
import { introSlug } from '@/lib/introductions-core';

/**
 * Some Zoom names tell something private about the person behind them. This repo is public, so session-attendance.json lists those as
 * the SHA-256 of introSlug(name) under `hiddenNames`; they are dropped before attendance is counted or shown.
 */
export const nameHash = (name: string) => crypto.createHash('sha256').update(introSlug(name)).digest('hex');

export function dropHiddenNames<T extends { names: string[] }>(sessions: T[], hashes: string[]): T[] {
  const hidden = new Set(hashes);
  return sessions.map((s) => ({ ...s, names: s.names.filter((n) => !hidden.has(nameHash(n))) }));
}
