import socialsFile from '@/data/estate-socials.json';
import { estateSocialsFor, type CanonAccount } from '@/lib/estate-social';
import { publicationForSite, SUBSTACK_PUBLICATIONS } from '@/lib/estate-substack';
import { SOCIAL_ICON_PATHS } from '@/lib/social-icons';

const SITE = 'desirableproperties.org';
const PUB = publicationForSite(SITE) ?? 'gometa';

/** The same accounts, in the same order, as the "Follow us at" strip on the events and Substack panel. */
const FOLLOW = estateSocialsFor({
  accounts: socialsFile.accounts as CanonAccount[],
  pub: PUB,
  substackHome: SUBSTACK_PUBLICATIONS[PUB].url,
  site: SITE,
});

export default function EstateSocialStrip() {
  return (
    <div className="border-b border-slate-800/80 bg-slate-950/40">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Follow us at</p>
        <nav aria-label="Follow us" className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {FOLLOW.map((s) => (
            <a
              key={s.key}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              title={s.handle ? `${s.name} · ${s.handle}` : s.name}
              className="inline-flex items-center gap-2 py-2 text-slate-300 hover:text-white"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="h-4 w-4 fill-current">
                <path d={SOCIAL_ICON_PATHS[s.key]} />
              </svg>
              {s.name}
            </a>
          ))}
        </nav>
      </div>
    </div>
  );
}
