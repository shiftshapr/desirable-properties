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
 * "Follow us at" strip on the estate panel (owner, 19 Dec 2026), in order of engagement: the newsletter first (an
 * owned audience: it reaches inboxes), then video (YouTube), then the feeds where posts travel furthest for us
 * (LinkedIn, X), then short video (Instagram, TikTok), then the rest. An account with no URL is left out, so a
 * network shows up as soon as its URL is filled in here. The Substack entry points at each site's own publication.
 */
export type EstateSocialKey =
  | 'substack'
  | 'youtube'
  | 'linkedin'
  | 'x'
  | 'instagram'
  | 'tiktok'
  | 'bluesky'
  | 'facebook'
  | 'discord';

export type EstateSocial = { key: EstateSocialKey; name: string; href: string };

export const ESTATE_SOCIALS: readonly EstateSocial[] = [
  { key: 'substack', name: 'Substack', href: ESTATE_GO_META_SUBSTACK_URL },
  { key: 'youtube', name: 'YouTube', href: ESTATE_YOUTUBE_META_LAYER_URL },
  // Awaiting the owner's canonical URLs: left empty, they stay hidden.
  { key: 'linkedin', name: 'LinkedIn', href: '' },
  { key: 'x', name: 'X', href: 'https://x.com/bridgitdao' },
  { key: 'instagram', name: 'Instagram', href: '' },
  { key: 'tiktok', name: 'TikTok', href: 'https://www.tiktok.com/@bridgitdao' },
  { key: 'bluesky', name: 'Bluesky', href: '' },
  { key: 'facebook', name: 'Facebook', href: '' },
  { key: 'discord', name: 'Discord', href: '' },
];

/** The strip for a site: every account with a URL, the Substack one replaced by the site's publication home. */
export function estateSocialsFor(substackHome?: string | null): EstateSocial[] {
  return ESTATE_SOCIALS.filter((s) => s.href).map((s) =>
    s.key === 'substack' && substackHome ? { ...s, href: substackHome } : { ...s },
  );
}
