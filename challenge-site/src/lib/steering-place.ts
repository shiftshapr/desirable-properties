import { shortId } from '@/lib/pads/proposal-pad-core';

/**
 * Where a reader was in the steering list when they opened a pad, so the pad can offer the way back to that spot
 * (owner, 30 Dec 2026). Kept in the browser, not in the pad's address, so a copied pad link stays clean.
 */
export type SteeringPlace = {
  /** The list as it was open, with its filter: "/steering?show=mine". */
  path: string;
  /** The pad that was opened, by short id. */
  pad: string;
  /** The rows after it, nearest first: where to land once a decision has moved the item out of the list. */
  next: string[];
  /** The row was inside a closed-by-default section ("You've done your part"). */
  folded: boolean;
  y: number;
  at: number;
};

export const LEFT_KEY = 'dp-steering-left';
export const TAB_KEY = 'dp-steering-place';
export const RETURN_KEY = 'dp-steering-return';
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

export function parsePlace(raw: string | null): SteeringPlace | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<SteeringPlace>;
    if (typeof p.path !== 'string' || !/^\/steering(?:[/?]|$)/.test(p.path) || typeof p.pad !== 'string') return null;
    return {
      path: p.path,
      pad: p.pad,
      next: Array.isArray(p.next) ? p.next.filter((n): n is string => typeof n === 'string') : [],
      folded: p.folded === true,
      y: Number(p.y) || 0,
      at: Number(p.at) || 0,
    };
  } catch {
    return null;
  }
}

/** The pad id in a link to a proposal pad, or null for any other link. */
export function padInHref(href: string | null): string | null {
  const m = /^\/pads\/proposals\/([^/?#]+)/.exec(href || '');
  return m ? shortId(m[1]) : null;
}

/** What this pad should lead back to: the list that opened it, else the list this tab came from earlier. */
export function placeFor(padId: string, left: string | null, tab: string | null, now: number): string | null {
  const l = parsePlace(left);
  if (l && l.pad === shortId(padId) && now - l.at < MAX_AGE_MS) return left;
  return parsePlace(tab) ? tab : null;
}

/** The row to land on. An item that has since moved into a closed section gives way to the next one still listed. */
export function rowToLandOn(place: SteeringPlace, rows: Array<{ id: string; folded: boolean }>): string | null {
  const row = rows.find((r) => r.id === place.pad);
  if (row && (place.folded || !row.folded)) return row.id;
  const open = new Set(rows.filter((r) => !r.folded).map((r) => r.id));
  return place.next.find((id) => open.has(id)) ?? null;
}
