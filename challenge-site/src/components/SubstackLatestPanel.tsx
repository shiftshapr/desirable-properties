import { publicationForSite, type SubstackPubKey } from '@/lib/estate-substack';
import { latestSubstackPost } from '@/lib/estate-substack.server';

function withUtm(url: string, site: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}utm_source=${encodeURIComponent(site)}&utm_medium=estate-substack-panel`;
}

function postDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' });
}

/**
 * The latest post from this site's Substack, with a subscribe link: the server-rendered twin of the estate
 * Substack panel (public/estate/substack-panel.js, src/lib/estate-substack.ts). Renders nothing when there is no
 * post to show. Wrap in <Suspense> so a slow Substack never holds up the page.
 */
export default async function SubstackLatestPanel({
  pub = publicationForSite('desirableproperties.org') as SubstackPubKey,
  site = 'Desirable Properties',
}: {
  pub?: SubstackPubKey;
  site?: string;
}) {
  const latest = await latestSubstackPost(pub).catch(() => null);
  const post = latest?.ok ? latest.post : null;
  if (!latest || !post) return null;
  const url = withUtm(post.url, site);
  const image = post.image || latest.brandImage;
  const date = postDate(post.publishedAt);
  return (
    <section
      aria-labelledby="substack-latest-heading"
      className="border-b border-orange-500/40 bg-gradient-to-r from-slate-950 via-slate-900 to-orange-950/40"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
        {image ? (
          <a href={url} tabIndex={-1} aria-hidden="true" className="block w-full shrink-0 overflow-hidden rounded-lg sm:w-56">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" loading="lazy" className="aspect-video w-full object-cover" />
          </a>
        ) : null}
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-300">
            Latest on Substack · {latest.title}
          </p>
          <h2 id="substack-latest-heading" className="mt-1 text-xl font-bold text-white sm:text-2xl">
            <a href={url} className="text-white no-underline hover:underline">
              {post.title}
            </a>
          </h2>
          {post.subtitle ? <p className="mt-2 max-w-3xl text-slate-300">{post.subtitle}</p> : null}
          {date ? <p className="mt-1 text-sm text-slate-400">{date}</p> : null}
          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href={withUtm(latest.subscribe, site)}
              className="rounded-lg border-2 border-orange-300 bg-orange-500 px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-orange-400"
            >
              Subscribe free
            </a>
            <a
              href={url}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-slate-700"
            >
              Read the latest
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
