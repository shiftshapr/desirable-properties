/** Canonical estate follow links (socials audit 25 Sep 2026). Org X/LinkedIn omitted — not site-canonical. */
export const ESTATE_YOUTUBE_META_LAYER_URL = 'https://www.youtube.com/@meta-layer';
export const ESTATE_GO_META_SUBSTACK_URL = 'https://gometa.substack.com';

export type EstateSocialLink = {
  href: string;
  label: string;
  shortLabel: string;
};

export const ESTATE_SOCIAL_FOLLOW_LINKS: readonly EstateSocialLink[] = [
  {
    href: ESTATE_YOUTUBE_META_LAYER_URL,
    label: 'Meta-Layer on YouTube (@meta-layer)',
    shortLabel: 'YouTube',
  },
  {
    href: ESTATE_GO_META_SUBSTACK_URL,
    label: 'Go Meta newsletter on Substack (Pro Human-Nature-AI)',
    shortLabel: 'Go Meta',
  },
];

/**
 * "Follow us at" strip on the estate panel (owner, 19 Dec 2026). The accounts come from the estate social canon
 * (Bridgit-DAO/meta-console estate-canon/socials.yaml), copied into src/data/estate-socials.json by
 * scripts/sync-estate-socials.mjs. One icon per platform, in order of engagement: the newsletter first (an owned
 * audience: it reaches inboxes), then video (YouTube), then the feeds where posts travel furthest (LinkedIn, X), then
 * short video (Instagram, TikTok), then the rest. Substack is always the site's own publication.
 *
 * Per platform the strip picks the first active account whose owner comes first in the site's owner order (see
 * OWNER_ORDER). Accounts not marked active are left out.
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

/**
 * Owner order per publication (keys as in estate-substack.ts; owners as in the canon's `entities`). For now every site
 * shows the Meta-Layer brand accounts only, never personal ones (owner, 19 Dec 2026: "the socials will ultimately be
 * different per site, but for now we center them on the meta-layer social accounts"). Give a publication its own
 * order here when its sites get their own accounts.
 */
// The Overweb's accounts fill platforms where the Meta-Layer has none (owner, 19 Dec 2026: Instagram and TikTok @theoverweb).
const META_LAYER_ONLY = ['meta-layer', 'go-meta', 'overweb'] as const;
export const OWNER_ORDER: Record<string, readonly string[]> = {
  gometa: META_LAYER_ONLY,
  layers: META_LAYER_ONLY,
  livethestory: META_LAYER_ONLY,
  dia: META_LAYER_ONLY,
};

/** Site hosts whose own brand goes first (canon entity). None while every site centres on the Meta-Layer. */
export const SITE_OWNER: Array<[suffix: string, owner: string]> = [];

export type EstateSocial = { key: EstateSocialKey; name: string; handle: string; href: string };

function httpsUrl(u: unknown): string | null {
  if (typeof u !== 'string') return null;
  try {
    return new URL(u).protocol === 'https:' ? u : null;
  } catch {
    return null;
  }
}

/** The strip for a site: one account per platform, ordered for engagement. */
export function estateSocialsFor(opts: {
  accounts: readonly CanonAccount[];
  pub: string;
  substackHome?: string | null;
  site?: string | null;
}): EstateSocial[] {
  const host = (opts.site || '').toLowerCase();
  const siteOwner = SITE_OWNER.find(([suffix]) => host === suffix || host.endsWith(`.${suffix}`))?.[1];
  const order = [...(siteOwner ? [siteOwner] : []), ...(OWNER_ORDER[opts.pub] ?? OWNER_ORDER.gometa)];
  const out: EstateSocial[] = [];
  for (const key of ESTATE_SOCIAL_ORDER) {
    if (key === 'substack') {
      const href = httpsUrl(opts.substackHome);
      if (href) out.push({ key, name: SOCIAL_NAMES[key], handle: '', href });
      continue;
    }
    let best: CanonAccount | null = null;
    let rank = Infinity;
    for (const a of opts.accounts) {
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
