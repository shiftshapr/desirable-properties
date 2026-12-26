/**
 * Canopi on pad pages, on or off for each pad (owner, 24 Dec 2026: "a configurable option on all pads"). Off unless
 * somebody turned it on, and never needed to use a pad.
 *
 * - Pads that live in Gov Hub (learning pads, feature pads, the book club) follow the switch in Gov Hub's pad builder:
 *   Basics, "People can talk about this pad in Canopi". Gov Hub answers `pad.canopi` on GET /api/pads/<layer>/<pad>/.
 * - Pads that live in this repo (proposal and meeting pads) are switched in SITE_PAD_CANOPI below, by page address.
 * - Idea pads and proposer pads never load it: they are private, and a Canopi comment is not.
 *
 * Canopi shows only on the pages its own settings list for this site's embed, so `/pads/*` has to be listed there too
 * (docs/PAD-CANOPI.md). Pure functions only (no "@/" imports), so node --test loads this file directly.
 */

/** `/pads/proposals/f5eb3e2d` for one pad, or `/pads/proposals/*` for all of that kind. One pad's own entry wins. */
export const SITE_PAD_CANOPI: Readonly<Record<string, boolean>> = {};

const PRIVATE_KINDS = ['/pads/ideas/', '/pads/propose/'];

export function sitePadCanopiOn(path: string, settings: Readonly<Record<string, boolean>> = SITE_PAD_CANOPI): boolean {
  const page = path.replace(/[?#].*$/, '').replace(/\/+$/, '');
  if (PRIVATE_KINDS.some((p) => page.startsWith(p))) return false;
  return settings[page] ?? settings[`${page.slice(0, page.lastIndexOf('/'))}/*`] ?? false;
}

export function govHubPadUrl(govhubBase: string, layer: string, slug: string): string {
  return `${govhubBase.replace(/\/$/, '')}/api/pads/${encodeURIComponent(layer)}/${encodeURIComponent(slug)}/`;
}

/** Only a clear yes from Gov Hub turns it on: a private pad, an older Gov Hub or a bad answer leaves it off. */
export function padCanopiFromGovHub(body: unknown): boolean {
  const pad = (body as { pad?: { canopi?: unknown; visibility?: unknown } } | null)?.pad;
  return pad?.canopi === true && pad.visibility !== 'private';
}
