/**
 * Estate panel events (owner, 19 Dec 2026): the left half of the estate panel (public/estate/substack-panel.js)
 * shows the next Meta-Layer Monday, and any featured event (a Coordination Summit, a launch) beside it as a
 * carousel. The right half is the latest post from the site's Substack (estate-substack.ts).
 *
 * Sources, gathered by estate-events.server.ts:
 * - Mondays with a page and a Luma link (src/lib/dp-roundups.ts, DP_ROUNDUP_EVENTS)
 * - the session plan (src/data/session-plan.json and the admin store): a confirmed subject for a Monday that has no
 *   entry above yet still shows, at the usual time, linked to /calendar
 * - featured events (src/data/estate-events.json), optionally limited to some sites
 *
 * Pure: no path-alias imports, so node --test can load this file directly.
 */

export type EstateEventKind = 'monday' | 'featured';

export type EstateEvent = {
  id: string;
  kind: EstateEventKind;
  /** Eyebrow: "Meta-Layer Monday", "Coordination Summit", … */
  label: string;
  title: string;
  subtitle: string;
  /** ISO */
  startsAt: string;
  /** ISO */
  endsAt: string;
  /** Where to RSVP or read more (https, or a path on the API's own site). */
  url: string;
  /** "RSVP on Luma", "See the calendar", … */
  cta: string;
  /** Optional cover image (https, or a path on the API's own site). */
  image: string | null;
  /** A day with no set hours yet (a save-the-date): shown as a date, without times. */
  allDay?: boolean;
  /** Date not final: shown as "Tentative". */
  tentative?: boolean;
};

/** A Monday that has its own entry (dp-roundups.ts). */
export type MondayInput = {
  date: string;
  title: string;
  subtitle?: string | null;
  startsAt: string;
  endsAt: string;
  lumaUrl?: string | null;
  pageHref?: string | null;
};

export type PlanInput = { date: string; subject: string; status: string };

/** One entry of src/data/estate-events.json. */
export type FeaturedInput = {
  id: string;
  label?: string;
  title: string;
  subtitle?: string;
  startsAt: string;
  endsAt?: string;
  url: string;
  cta?: string;
  image?: string | null;
  /** Host suffixes or publication keys (gometa, layers, …) that show it. Omitted: every estate site. */
  sites?: string[];
  /** Days before it starts that it enters the carousel. Default 60. */
  showDaysBefore?: number;
  /** A day with no set hours yet: give startsAt as that day's midnight (with offset) and leave endsAt out. */
  allDay?: boolean;
  tentative?: boolean;
};

export const MONDAY_LABEL = 'Meta-Layer Monday';
/** Usual Monday time when the plan names a subject but no entry exists yet (Pacific). */
export const MONDAY_START = '10:00';
export const MONDAY_MINUTES = 90;
export const CALENDAR_URL = '/calendar';

function time(iso: string | null | undefined): number {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? t : NaN;
}

/** Pacific offset for a yyyy-mm-dd date (US rules: PDT from the 2nd Sunday of March to the 1st Sunday of November). */
export function pacificOffset(date: string): '-07:00' | '-08:00' {
  const [y, m, d] = date.split('-').map(Number);
  const nthSunday = (month: number, n: number) => {
    const first = new Date(Date.UTC(y, month - 1, 1)).getUTCDay();
    return 1 + ((7 - first) % 7) + 7 * (n - 1);
  };
  if (m < 3 || m > 11) return '-08:00';
  if (m > 3 && m < 11) return '-07:00';
  if (m === 3) return d >= nthSunday(3, 2) ? '-07:00' : '-08:00';
  return d < nthSunday(11, 1) ? '-07:00' : '-08:00';
}

/** "Retrospective on the experiment: did it work?" → title before the first colon, the rest (capitalised) as subtitle. */
export function splitSubject(subject: string): { title: string; subtitle: string } {
  const s = subject.trim();
  const i = s.indexOf(': ');
  if (i > 0 && i <= 80) {
    const rest = s.slice(i + 2);
    return { title: s.slice(0, i), subtitle: rest.charAt(0).toUpperCase() + rest.slice(1) };
  }
  return { title: s, subtitle: '' };
}

function isMondayDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(`${date}T12:00:00Z`).getUTCDay() === 1;
}

/** The next Meta-Layer Monday that has not ended: its own entry first, else a confirmed subject in the plan. */
export function nextMonday(mondays: readonly MondayInput[], plan: readonly PlanInput[], now: Date): EstateEvent | null {
  const at = now.getTime();
  const entries = mondays
    .filter((m) => time(m.endsAt) > at)
    .sort((a, b) => time(a.startsAt) - time(b.startsAt));
  const entryDates = new Set(mondays.map((m) => m.date));
  const planned = plan
    .filter((p) => p.status === 'confirmed' && p.subject?.trim() && isMondayDate(p.date) && !entryDates.has(p.date))
    .map((p) => {
      const startsAt = new Date(`${p.date}T${MONDAY_START}:00${pacificOffset(p.date)}`).toISOString();
      return { p, startsAt, endsAt: new Date(Date.parse(startsAt) + MONDAY_MINUTES * 60_000).toISOString() };
    })
    .filter((x) => time(x.endsAt) > at)
    .sort((a, b) => time(a.startsAt) - time(b.startsAt));

  const entry = entries[0];
  const plan0 = planned[0];
  if (entry && (!plan0 || time(entry.startsAt) <= time(plan0.startsAt))) {
    const url = entry.lumaUrl || entry.pageHref || CALENDAR_URL;
    return {
      id: `monday-${entry.date}`,
      kind: 'monday',
      label: MONDAY_LABEL,
      title: entry.title,
      subtitle: entry.subtitle || '',
      startsAt: new Date(time(entry.startsAt)).toISOString(),
      endsAt: new Date(time(entry.endsAt)).toISOString(),
      url,
      cta: entry.lumaUrl ? 'RSVP on Luma' : 'See the details',
      image: null,
    };
  }
  if (plan0) {
    const { title, subtitle } = splitSubject(plan0.p.subject);
    return {
      id: `monday-${plan0.p.date}`,
      kind: 'monday',
      label: MONDAY_LABEL,
      title,
      subtitle,
      startsAt: plan0.startsAt,
      endsAt: plan0.endsAt,
      url: `${CALENDAR_URL}#planned-${plan0.p.date}`,
      cta: 'See the calendar',
      image: null,
    };
  }
  return null;
}

function safeUrl(u: unknown): string | null {
  if (typeof u !== 'string' || !u.trim()) return null;
  const s = u.trim();
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    return new URL(s).protocol === 'https:' ? s : null;
  } catch {
    return null;
  }
}

/** Does a featured event show on this site? `site` is the host; `pub` the site's publication key. */
export function featuredShowsOn(f: Pick<FeaturedInput, 'sites'>, site: string | null, pub: string | null): boolean {
  if (!f.sites || !f.sites.length) return true;
  const host = (site || '').toLowerCase();
  return f.sites.some((s) => {
    const v = s.toLowerCase();
    return v === pub || (host && (host === v || host.endsWith(`.${v}`)));
  });
}

/** Featured events that are on (not ended, within their lead time) for this site, soonest first. */
export function featuredEvents(list: readonly FeaturedInput[], now: Date, site: string | null, pub: string | null): EstateEvent[] {
  const at = now.getTime();
  const out: EstateEvent[] = [];
  for (const f of list) {
    const start = time(f.startsAt);
    const end = f.endsAt ? time(f.endsAt) : start + (f.allDay ? 24 * 60 : 60) * 60_000;
    const url = safeUrl(f.url);
    if (!f.id || !f.title || !Number.isFinite(start) || !Number.isFinite(end) || !url) continue;
    if (end <= at) continue;
    if (start - (f.showDaysBefore ?? 60) * 86_400_000 > at) continue;
    if (!featuredShowsOn(f, site, pub)) continue;
    out.push({
      id: `featured-${f.id}`,
      kind: 'featured',
      label: f.label || 'Coming up',
      title: f.title,
      subtitle: f.subtitle || '',
      startsAt: new Date(start).toISOString(),
      endsAt: new Date(end).toISOString(),
      url,
      cta: f.cta || 'Learn more',
      image: safeUrl(f.image ?? null),
      ...(f.allDay ? { allDay: true } : {}),
      ...(f.tentative ? { tentative: true } : {}),
    });
  }
  return out.sort((a, b) => time(a.startsAt) - time(b.startsAt));
}

/** The carousel: the next Monday first, then featured events soonest first. */
export function estateEvents(input: {
  mondays: readonly MondayInput[];
  plan: readonly PlanInput[];
  featured: readonly FeaturedInput[];
  now: Date;
  site?: string | null;
  pub?: string | null;
  limit?: number;
}): EstateEvent[] {
  const monday = nextMonday(input.mondays, input.plan, input.now);
  const rest = featuredEvents(input.featured, input.now, input.site ?? null, input.pub ?? null);
  return [...(monday ? [monday] : []), ...rest].slice(0, input.limit ?? 6);
}
