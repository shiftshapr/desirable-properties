/**
 * "Follow us at" strip on the estate panel (owner, 19 Dec 2026), and the follow row in this site's footer (24 Dec 2026). The accounts come from the estate social canon
 * (Bridgit-DAO/meta-console estate-canon/socials.yaml), copied into src/data/estate-socials.json by
 * scripts/sync-estate-socials.mjs. One icon per platform, in order of engagement: the newsletter first (an owned
 * audience: it reaches inboxes), then video (YouTube), then the feeds where posts travel furthest (LinkedIn, X), then
 * short video (Instagram, TikTok), then the rest. Substack is always the site's own publication.
 *
 * Which project shows which account is set in the canon's `shared` and `projects`, not here (owner, 24 Dec 2026: "the
 * socials should be managed on the estate level"). Per platform a project shows its own active account, else a shared
 * one; a project with useShared false (Moltlayer) never shows an account from outside its own owners. The same rules
 * run in meta-console's estate_socials.py, which draws the console's Socials tab.
 */
export type EstateSocialKey = 'substack' | 'youtube' | 'linkedin' | 'x' | 'instagram' | 'tiktok' | 'bluesky' | 'facebook';

export const ESTATE_SOCIAL_ORDER: readonly EstateSocialKey[] = [
  'substack',
  'youtube',
  'linkedin',
  'x',
  'instagram',
  'tiktok',
  'bluesky',
  'facebook',
];

export const SOCIAL_NAMES: Record<EstateSocialKey, string> = {
  substack: 'Substack',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  bluesky: 'Bluesky',
  facebook: 'Facebook',
};

/** One account from estate-socials.json. */
export type CanonAccount = { platform: string; handle: string; url: string; owner: string; kind: string; status: string };

/** One project from estate-socials.json. `owners`: whose accounts are its own, in order. `newsletter`: its Substack. */
export type CanonProject = { key: string; name: string; sites: string[]; owners: string[]; useShared: boolean; newsletter: string | null };

/** The parts of estate-socials.json this file reads. */
export type EstateCanon = { accounts: readonly CanonAccount[]; shared: readonly string[]; projects: readonly CanonProject[] };

/** The project a site host belongs to, by host suffix; subdomains follow their site. Null for a site not in the canon. */
export function projectForSite(canon: EstateCanon, site: string | null | undefined): CanonProject | null {
  const host = String(site || '').trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
  if (!host) return null;
  return canon.projects.find((p) => p.sites.some((s) => host === s || host.endsWith(`.${s}`))) ?? null;
}

export type EstateSocial = { key: EstateSocialKey; name: string; handle: string; href: string };

function httpsUrl(u: unknown): string | null {
  if (typeof u !== 'string') return null;
  try {
    return new URL(u).protocol === 'https:' ? u : null;
  } catch {
    return null;
  }
}

/**
 * The strip for a project: one account per platform, ordered for engagement. Without a project it is the shared accounts
 * (the panel previewed by publication). `substackHome` overrides the project's newsletter (the panel names its own).
 */
export function estateSocialsFor(opts: {
  canon: EstateCanon;
  project: CanonProject | null;
  substackHome?: string | null;
}): EstateSocial[] {
  const { canon, project } = opts;
  const order = [...(project?.owners ?? []), ...(project && !project.useShared ? [] : canon.shared)];
  const substackHome = opts.substackHome ?? project?.newsletter;
  const out: EstateSocial[] = [];
  for (const key of ESTATE_SOCIAL_ORDER) {
    if (key === 'substack') {
      const href = httpsUrl(substackHome);
      if (href) out.push({ key, name: SOCIAL_NAMES[key], handle: '', href });
      continue;
    }
    let best: CanonAccount | null = null;
    let rank = Infinity;
    for (const a of canon.accounts) {
      if (a.platform !== key || a.status !== 'active' || !httpsUrl(a.url)) continue;
      const r = order.indexOf(a.owner);
      if (r >= 0 && r < rank) {
        best = a;
        rank = r;
      }
    }
    if (best) out.push({ key, name: SOCIAL_NAMES[key], handle: best.handle, href: best.url });
  }
  return out;
}
