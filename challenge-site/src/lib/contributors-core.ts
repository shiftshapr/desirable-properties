// Contributor pages (/p/<slug>): one page per person credited in The Layered Web.
// Public from the start: the name and credits as printed in the book. Everything else is the person's own: they add it,
// or they approve a draft. A draft (for example one made from their LinkedIn profile) is shown to nobody else.
// Pure rules only (no database, no Next.js), so node --test, the form and the API share them.

export type Contributor = { slug: string; name: string; credits: string[] };

export const CONTRIBUTOR_LIMITS = { headline: 160, bio: 1200, brings: 800, next: 600, linkLabel: 60, links: 6, url: 300, note: 800, contact: 200 } as const;

/** "Which of these describe you?" Stored as codes so they can be counted. */
export const BACKGROUNDS = {
  university: 'University or research institute',
  company: 'Company or industry',
  government: 'Government or public service',
  nonprofit: 'Nonprofit or civil society',
  community: 'Community organizing',
  arts: 'Arts, media or design',
  independent: 'Independent or self-employed',
  student: 'Student',
  other: 'Something else',
} as const;
export type Background = keyof typeof BACKGROUNDS;

export type ProfileLink = { label: string; url: string };
export type ContributorProfile = {
  headline: string;
  bio: string;
  /** What they bring. */
  brings: string;
  /** What they would like to work on next. */
  next: string;
  links: ProfileLink[];
  background: Background[];
  /** Their own choice: show the background on the page. Off means it is only counted. */
  backgroundPublic: boolean;
  /** Link their Canopi profile. */
  showCanopi: boolean;
};

export const EMPTY_PROFILE: ContributorProfile = {
  headline: '', bio: '', brings: '', next: '', links: [], background: [], backgroundPublic: false, showCanopi: true,
};

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

const clean = (value: unknown, max: number) =>
  (typeof value === 'string' ? value : '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, max);

/** A public https address, or null. "example.org/me" is read as https. */
export function cleanLinkUrl(value: unknown): string | null {
  const raw = clean(value, CONTRIBUTOR_LIMITS.url + 1);
  if (!raw || raw.length > CONTRIBUTOR_LIMITS.url || /\s/.test(raw)) return null;
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (u.protocol === 'http:') u.protocol = 'https:';
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
  if (!/^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z][a-z0-9-]*[a-z0-9]$/i.test(u.hostname) || /\.(local|localhost|internal|test)$/i.test(u.hostname)) return null;
  return u.href;
}

/** Clean what the form (or a draft import) sends. Says what is wrong rather than dropping it silently. */
export function readProfile(body: unknown): { ok: true; profile: ContributorProfile } | { ok: false; message: string } {
  const o = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const links: ProfileLink[] = [];
  for (const raw of Array.isArray(o.links) ? o.links : []) {
    const l = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const typed = clean(l.url, 1000);
    const label = clean(l.label, CONTRIBUTOR_LIMITS.linkLabel);
    if (!typed && !label) continue;
    const url = cleanLinkUrl(typed);
    if (!url) return { ok: false, message: `This link does not look like a web address: ${typed.slice(0, 80) || label}` };
    links.push({ label, url });
  }
  if (links.length > CONTRIBUTOR_LIMITS.links) return { ok: false, message: `Up to ${CONTRIBUTOR_LIMITS.links} links, please.` };
  const profile: ContributorProfile = {
    headline: clean(o.headline, CONTRIBUTOR_LIMITS.headline).replace(/\s+/g, ' '),
    bio: clean(o.bio, CONTRIBUTOR_LIMITS.bio),
    brings: clean(o.brings, CONTRIBUTOR_LIMITS.brings),
    next: clean(o.next, CONTRIBUTOR_LIMITS.next),
    links,
    background: [...new Set(Array.isArray(o.background) ? o.background : [])].filter((b): b is Background => typeof b === 'string' && Object.hasOwn(BACKGROUNDS, b)),
    backgroundPublic: o.backgroundPublic === true,
    showCanopi: o.showCanopi !== false,
  };
  const text = [profile.headline, profile.bio, profile.brings, profile.next, ...links.map((l) => `${l.label} ${l.url}`)].join('\n');
  if (EMAIL_RE.test(text)) return { ok: false, message: 'Please leave email addresses off the page. It is public and gets scraped.' };
  return { ok: true, profile };
}

/** What the public page may show of a published profile: a background the person keeps private is not in it at all. */
export function publicProfile(p: ContributorProfile | null): ContributorProfile | null {
  if (!p) return null;
  return p.backgroundPublic ? p : { ...p, background: [] };
}

/** How names are compared: case, accents, punctuation and spacing folded. */
export const nameKey = (name: string): string =>
  String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** A credit as printed, cut into text and links to the chapters it names ("DP4" -> /dp/dp4). */
export function creditParts(credit: string): { text: string; href?: string }[] {
  return credit.split(/(\bDP\d{1,2}\b)/).filter(Boolean).map((text) =>
    /^DP\d{1,2}$/.test(text) ? { text, href: `/dp/${text.toLowerCase()}` } : { text });
}

/** What Gov Hub says one account itself earned (services/dp_contributors.py, credits_of). */
export type AccountCredit = { name: string; proposed_dps: number[]; sections: string[]; co_edited_dps: number[]; steering: boolean };

const dps = (credits: string[], start: RegExp) =>
  new Set(credits.filter((c) => start.test(c)).flatMap((c) => [...c.matchAll(/\bDP(\d{1,2})\b/g)].map((m) => Number(m[1]))));

/**
 * The page a signed-in account may take by itself: Gov Hub lists the account under that printed name, and something
 * the account itself earned is among the printed credits. The name alone is never enough, since anyone can rename
 * their profile to a contributor's.
 */
export function ownPage(people: Contributor[], credits: AccountCredit[]): Contributor | null {
  for (const c of credits) {
    const person = people.find((p) => nameKey(p.name) === nameKey(c.name));
    if (!person) continue;
    const proposed = dps(person.credits, /^Proposals adopted/);
    const edited = dps(person.credits, /^Co-editor/);
    if (
      c.proposed_dps.some((d) => proposed.has(d)) ||
      c.co_edited_dps.some((d) => edited.has(d)) ||
      c.sections.some((s) => person.credits.some((x) => x.startsWith('Proposals adopted') && x.includes(s))) ||
      (c.steering && person.credits.includes('Steering committee'))
    ) return person;
  }
  return null;
}

/**
 * A Canopi profile found through the account may be linked before the person has been here only when it already shows
 * the printed name. Otherwise the link would tell readers that a handle and a name belong together.
 */
export const canopiNameMatches = (printed: string, canopiName: string | null | undefined): boolean =>
  Boolean(nameKey(printed)) && nameKey(printed) === nameKey(String(canopiName || ''));

/** How many people gave each background, for the estimate of who the book would have left out. Names nobody. */
export function countBackgrounds(profiles: ContributorProfile[]): { answered: number; counts: Record<Background, number> } {
  const counts = Object.fromEntries(Object.keys(BACKGROUNDS).map((k) => [k, 0])) as Record<Background, number>;
  let answered = 0;
  for (const p of profiles) {
    if (!p.background?.length) continue;
    answered++;
    for (const b of p.background) if (b in counts) counts[b]++;
  }
  return { answered, counts };
}

export const linkText = (l: ProfileLink): string => {
  if (l.label) return l.label;
  const u = new URL(l.url);
  const text = `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`;
  return text.length > 48 ? `${text.slice(0, 47)}…` : text;
};
