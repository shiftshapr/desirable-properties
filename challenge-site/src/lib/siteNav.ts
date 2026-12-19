import { HUB_ORDER, HUBS, type HubKey } from '@/lib/hubs';
import type { ThisWeekTone } from '@/lib/this-week-tones';

export type SiteNavLink = {
  href?: string;
  label: string;
  external?: boolean;
  children?: SiteNavLink[];
  /** Opens DiscussPatchHelpModal on primary click (book discuss flow). */
  discussPatchModal?: boolean;
  /** Leftmost onboarding item: border highlight in the header. */
  highlight?: boolean;
  /** Dropdown child shown on mobile even while its group is collapsed (Current session). */
  featured?: boolean;
  /** Under the label in the phone menu. */
  description?: string;
  /** Live tag beside the label ("Vote open · 2 days"). */
  badge?: NavBadge;
  /** The last entry of a short menu, linking to the hub page. */
  seeAll?: boolean;
};

export const EVENTS_INDEX_HREF = '/events';
export const CURRENT_SESSION_NAV_LABEL = 'Current session';
/** Public index of session, meeting and proposal pads (src/app/pads/page.tsx). */
export const PADS_INDEX_HREF = '/pads';
export const PADS_NAV_LABEL = 'Pads: sessions, meetings, proposals';
/** Every ballot option with who proposed and seconded it (src/app/pads/ballot-options/page.tsx). */
export const BALLOT_OPTIONS_HREF = '/pads/ballot-options';
export const BALLOT_OPTIONS_NAV_LABEL = 'Ballot options: who proposed what';

/** About-menu entry for DP Studio landing pads; added only when landingPadsEnabled() (never on production). */
export const LANDING_PADS_NAV_LINK: SiteNavLink = { href: '/pad', label: 'Landing pads' };

/** The header tag beside "This week" (src/lib/this-week.ts). */
export type NavBadge = { label: string; tone: ThisWeekTone };

function hubLink(key: HubKey): SiteNavLink {
  const hub = HUBS[key];
  const menu = hub.options.filter((o) => o.inMenu).slice(0, 4);
  return {
    label: hub.label,
    href: hub.href,
    description: hub.short,
    children: menu.length
      ? [
          ...menu.map((o) => ({ href: o.href, label: o.title, external: o.external })),
          { href: hub.href, label: `See all: ${hub.label}`, seeAll: true },
        ]
      : undefined,
  };
}

/**
 * The header: five places, each opening a hub page of option cards (Daveed, 19 Dec 2026). The "This week" menu
 * always starts with "Current session" (`currentSessionHref`, from currentSession() in src/lib/current-session.ts).
 * `thisWeek` adds the live tag ("Vote open · 2 days"). `landingPads` (server-side landingPadsEnabled(), off on
 * production) appends Landing pads to the About menu.
 */
export function buildSiteNavLinks(
  options: { landingPads?: boolean; currentSessionHref?: string; thisWeek?: NavBadge } = {},
): SiteNavLink[] {
  return HUB_ORDER.map((key) => {
    const link = hubLink(key);
    if (key === 'start') return { ...link, highlight: true };
    if (key === 'thisWeek') {
      const current = options.currentSessionHref;
      const rest = (link.children ?? []).filter((c) => c.href !== '/current_session');
      return {
        ...link,
        badge: options.thisWeek,
        children: [...(current ? [{ href: current, label: CURRENT_SESSION_NAV_LABEL, featured: true }] : []), ...rest],
      };
    }
    if (key === 'about' && options.landingPads && link.children) {
      const seeAll = link.children[link.children.length - 1];
      return { ...link, children: [...link.children.slice(0, -1), LANDING_PADS_NAV_LINK, seeAll] };
    }
    return link;
  });
}

export const SITE_NAV_LINKS: SiteNavLink[] = buildSiteNavLinks();
