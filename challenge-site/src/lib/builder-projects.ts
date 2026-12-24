// Projects that builders register on /builders: what they are making, which properties they focus on, and a link.
// Pure rules only (no database, no Next.js), so node --test, the form and the API share them.
import { BUILDER_GROUPS } from '@/data/builders';

export const PROJECT_LIMITS = { name: 80, summary: 400, builder: 80, url: 300, contact: 200 } as const;

export const PROJECT_STATUSES = ['new', 'approved', 'declined'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** What the page shows. */
export type BuilderProject = {
  id: string;
  name: string;
  summary: string;
  /** Numbers of the properties it focuses on, ascending. */
  dps: number[];
  /** A person, team or organization, or empty. */
  builder: string;
  repoUrl: string;
  linkUrl: string;
};

/** What the form sends. `contact` is never shown on the page. */
export type ProjectInput = Omit<BuilderProject, 'id'> & { contact: string };

const DP_NAMES = new Map(BUILDER_GROUPS.flatMap((g) => g.items.map((i) => [i.dp, i.name] as const)));
export const dpName = (dp: number): string => DP_NAMES.get(dp) ?? '';

const EMAIL_IN_TEXT = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;

const clean = (value: unknown) =>
  (typeof value === 'string' ? value : '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** A public https address, or null. "github.com/me/app" is read as https. */
export function cleanProjectUrl(value: unknown): string | null {
  const raw = clean(value);
  if (!raw || raw.length > PROJECT_LIMITS.url || /\s/.test(raw)) return null;
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (u.protocol === 'http:') u.protocol = 'https:';
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
  // A name with a dot, and not an IP address or a local name.
  if (!/^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z][a-z0-9-]*[a-z0-9]$/i.test(u.hostname) || /\.(local|localhost|internal|test)$/i.test(u.hostname)) return null;
  return u.href.length <= PROJECT_LIMITS.url ? u.href : null;
}

/** "github.com/me/app": how a link reads on the page. */
export function linkLabel(url: string): string {
  const u = new URL(url);
  const text = `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`;
  return text.length > 48 ? `${text.slice(0, 47)}…` : text;
}

/** Clean a registration from the form. `website` is a honeypot: a value there means a bot. */
export function readProjectRegistration(
  body: unknown,
): { ok: true; value: ProjectInput; bot: boolean } | { ok: false; error: string; message: string } {
  const o = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const fail = (error: string, message: string) => ({ ok: false as const, error, message });

  const name = clean(o.name);
  const summary = clean(o.summary);
  const builder = clean(o.builder);
  const contact = clean(o.contact);
  if (!name) return fail('no_name', 'Give your project a name.');
  if (!summary) return fail('no_summary', 'Say in a sentence or two what it does.');
  const long = ([['name', name], ['summary', summary], ['builder', builder], ['contact', contact]] as const).find(
    ([key, text]) => text.length > PROJECT_LIMITS[key],
  );
  if (long) return fail('too_long', `Keep the ${long[0] === 'summary' ? 'description' : long[0]} under ${PROJECT_LIMITS[long[0]]} characters.`);
  if ([name, summary, builder].some((t) => EMAIL_IN_TEXT.test(t))) {
    return fail('email_in_text', 'Leave email addresses out of the parts we show. Use the private email box.');
  }
  if (contact && !EMAIL.test(contact)) return fail('bad_contact', 'Check the email address.');

  const dps = [...new Set((Array.isArray(o.dps) ? o.dps : []).map(Number))].filter((n) => DP_NAMES.has(n)).sort((a, b) => a - b);
  if (!dps.length) return fail('no_dps', 'Pick at least one property it focuses on.');

  const repoUrl = clean(o.repoUrl) ? cleanProjectUrl(o.repoUrl) : '';
  const linkUrl = clean(o.linkUrl) ? cleanProjectUrl(o.linkUrl) : '';
  if (repoUrl === null) return fail('bad_repo', 'Check the code link. It should be a public web address.');
  if (linkUrl === null) return fail('bad_link', 'Check the other link. It should be a public web address.');
  if (!repoUrl && !linkUrl) return fail('no_link', 'Add at least one link where people can learn more.');

  return { ok: true, value: { name, summary, dps, builder, repoUrl, linkUrl, contact }, bot: Boolean(clean(o.website)) };
}
