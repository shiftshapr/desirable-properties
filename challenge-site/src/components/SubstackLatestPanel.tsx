import Script from 'next/script';

/**
 * The estate panel on this site's own home page: the next Meta-Layer Monday (and any featured event, as a carousel),
 * the latest post from this site's Substack, and the "Follow us at" strip. It mounts the same script every estate
 * site loads (public/estate/substack-panel.js, fed by /api/estate/panel), so the panel looks and behaves the same
 * across the estate. It stays hidden when there is nothing to show.
 */
export default function SubstackLatestPanel({ site = 'Desirable Properties' }: { site?: string }) {
  return (
    <div className="px-4 sm:px-6">
      <div data-estate-substack="" data-site={site} hidden />
      <Script src="/estate/substack-panel.js" strategy="afterInteractive" />
    </div>
  );
}
