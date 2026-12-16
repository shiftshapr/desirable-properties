'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { navProgressTarget } from '@/lib/nav-progress';

/** Wait this long before showing the bar, so fast page changes do not flash it. */
const SHOW_AFTER_MS = 100;
/** Give up after this long (a failed load, or a link the router did not follow). */
const GIVE_UP_MS = 30_000;

/**
 * A thin bar across the top of the window while the site loads the next page after a link click, so a slow page
 * (a session page, rendered per request) no longer looks like a dead link. Rules in src/lib/nav-progress.ts.
 */
export default function NavigationProgress() {
  const pathname = usePathname();
  const [pendingSince, setPendingSince] = useState<number | null>(null);
  const [shownFor, setShownFor] = useState<number | null>(null);
  const [lastPath, setLastPath] = useState(pathname);

  // The new page has arrived: stop (state updated during render, React's pattern for "reset on prop change").
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setPendingSince(null);
  }

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.('a');
      if (!anchor) return;
      const target = navProgressTarget(
        {
          href: anchor.getAttribute('href'),
          target: anchor.getAttribute('target'),
          download: anchor.hasAttribute('download'),
          button: event.button,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
        },
        window.location.href,
      );
      if (target) setPendingSince(Date.now());
    };
    const onPopState = () => setPendingSince(null);
    // Capture phase: Next's <Link> calls preventDefault on the same click, so the bubble phase cannot tell a
    // router navigation from a cancelled click.
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPopState);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  useEffect(() => {
    if (pendingSince === null) return;
    const show = window.setTimeout(() => setShownFor(pendingSince), SHOW_AFTER_MS);
    const stop = window.setTimeout(() => setPendingSince(null), GIVE_UP_MS);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(stop);
    };
  }, [pendingSince]);

  const visible = pendingSince !== null && shownFor === pendingSince;
  if (!visible) return null;
  return (
    <div
      className="dp-nav-progress pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden bg-cyan-950/60"
      role="progressbar"
      aria-label="Loading page"
      aria-busy="true"
      data-nav-progress=""
    >
      <div className="dp-nav-progress-bar h-full w-1/3 bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
    </div>
  );
}
