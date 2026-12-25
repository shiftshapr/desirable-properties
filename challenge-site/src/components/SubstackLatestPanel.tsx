import type { CSSProperties } from 'react';
import Script from 'next/script';

/**
 * The estate panel on this site's own home page: the next Meta-Layer Monday (and any featured event, as a carousel),
 * the latest post from this site's Substack, and the "Follow us at" strip. It mounts the same script every estate
 * site loads (public/estate/substack-panel.js, fed by /api/estate/panel), so the panel looks and behaves the same
 * across the estate. It stays hidden when there is nothing to show. The wrapper keeps it to the page's content width
 * (max-w-6xl), the same as the other home sections. --estate-panel-max lifts the shared script's own 1120px cap: the
 * page width is in rem, so with a larger browser text size the page grows past that cap and the panel would not.
 */
const FILL_WIDTH = { '--estate-panel-max': 'none' } as CSSProperties;

export default function SubstackLatestPanel({ site = 'Desirable Properties' }: { site?: string }) {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <div data-estate-substack="" data-site={site} style={FILL_WIDTH} hidden />
      <Script src="/estate/substack-panel.js" strategy="afterInteractive" />
    </div>
  );
}
