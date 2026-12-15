/**
 * Same-page hash links (e.g. Workgroups > "Collaborate pages" = /workgroups#workgroups).
 *
 * When the address already ends in that hash, the Next router sees no change and the click does
 * nothing, so the menu item looked dead (reported 15 Dec 2026). We scroll to the target ourselves
 * for any link that points at the page we are on.
 */

/** Target element id when `href` points to a hash on the current page, else null. */
export function sameDocumentHashTarget(href: string, currentHref: string): string | null {
  let target: URL;
  let current: URL;
  try {
    current = new URL(currentHref);
    target = new URL(href, current);
  } catch {
    return null;
  }
  if (target.hash.length <= 1) return null;
  if (
    target.origin !== current.origin ||
    target.pathname !== current.pathname ||
    target.search !== current.search
  ) {
    return null;
  }
  try {
    return decodeURIComponent(target.hash.slice(1));
  } catch {
    return target.hash.slice(1);
  }
}

/**
 * Click handler body: scroll to a same-page hash target and keep the address in step.
 * Returns true when it handled the click (the caller should not navigate).
 */
export function scrollToSamePageHash(href: string): boolean {
  if (typeof window === 'undefined') return false;
  const id = sameDocumentHashTarget(href, window.location.href);
  if (!id) return false;
  const el = document.getElementById(id);
  if (!el) return false;
  const hash = `#${encodeURIComponent(id)}`;
  if (window.location.hash !== hash) {
    window.history.pushState(window.history.state, '', hash);
  }
  // Wait a frame so a closing mobile menu (which locks body scrolling) has released the page.
  window.requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  return true;
}
