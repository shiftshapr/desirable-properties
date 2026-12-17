/**
 * When a click on a link should show the page-loading bar (components/NavigationProgress.tsx).
 *
 * Why: session pages are rendered per request and read the vote store, the council screening and the video store
 * before they can be sent, so a click on "Current session" could sit for seconds with nothing on screen
 * (Daveed, 15 Dec 2026: "it takes a long time with no indication"). The bar shows that the click was taken.
 *
 * Returns the pathname the click is going to, or null when the click stays on this page (same path, a hash link,
 * a new tab, a download, another site, a modified click).
 */
export type NavClick = {
  href: string | null;
  target?: string | null;
  download?: boolean;
  button?: number;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
};

export function navProgressTarget(click: NavClick, current: string): string | null {
  if (!click.href) return null;
  if ((click.button ?? 0) !== 0) return null;
  if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return null;
  if (click.download) return null;
  if (click.target && click.target !== '_self') return null;
  let here: URL;
  let next: URL;
  try {
    here = new URL(current);
    next = new URL(click.href, here);
  } catch {
    return null;
  }
  if (next.protocol !== 'http:' && next.protocol !== 'https:') return null;
  if (next.origin !== here.origin) return null;
  if (next.pathname === here.pathname) return null;
  return next.pathname;
}
