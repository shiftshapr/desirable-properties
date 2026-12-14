/**
 * Session ballots for the ops scripts (ballot-admin.mjs, apply-process-settings.mjs), from the session registry: the same
 * list the pages and the vote API use (src/data/sessions/registry.ts). The old hand-kept list in
 * src/data/sessions/ballots.ts missed every ballot that follows the clock (from 7 Dec 2026), so box2's close-out never
 * saw the 7 Dec ballot and its results were not published (14 Dec 2026).
 *
 * A ballot that follows the clock has no literal opensAt/closesAt in code: its window comes from the session store.
 * The ops scripts take it from the vote store instead (Gov Hub's opens_at/closes_at), which is what the close-out
 * follows anyway. withWindow() fills it in.
 */
import { SESSION_ENTRIES } from '../src/data/sessions/registry.ts';

/** Every session ballot in the registry, by slug, as written in code (a clock-driven one has no opensAt/closesAt). */
export function registryBallots(entries = SESSION_ENTRIES) {
  return Object.fromEntries(entries.flatMap((e) => (e.ballot ? [[e.ballot.slug, e.ballot]] : [])));
}

/** The ballot with its window: literal times from code win; else the vote store's (Gov Hub view), else none. */
export function withWindow(def, view) {
  if (def.opensAt && def.closesAt) return def;
  const opensAt = def.opensAt || view?.opens_at || null;
  const closesAt = def.closesAt || view?.closes_at || null;
  return opensAt && closesAt ? { ...def, opensAt, closesAt } : { ...def, opensAt: opensAt ?? undefined, closesAt: closesAt ?? undefined };
}
