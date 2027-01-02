// North Star: the Desirable Properties workflows, for other groups. What the interest form on /north-star asks.
// Pure rules only (no database, no Next.js), so node --test, the form, the admin list and the API share them.

export const NORTH_STAR_HREF = '/north-star';

export const INTEREST_LIMITS = { name: 80, email: 200, group: 120, link: 300, purpose: 1500 } as const;

/** The four workflows, in the order a group meets them. Keys are stored: never change one. */
export const WORKFLOWS = [
  { key: 'call', title: 'Call for input', short: 'Ask one question and gather answers' },
  { key: 'proposals', title: 'Open proposals and review', short: 'Let anyone propose a change, with reviewers who decide' },
  { key: 'weekly', title: 'The weekly cycle', short: 'Meet, check the record, vote, carry it forward' },
  { key: 'edition', title: 'Published editions', short: 'Turn it into a book or document with versions' },
] as const;
export type WorkflowKey = (typeof WORKFLOWS)[number]['key'];

export const GROUP_SIZES = [
  ['under-20', 'Fewer than 20 people'],
  ['20-100', '20 to 100'],
  ['100-1000', '100 to 1,000'],
  ['over-1000', 'More than 1,000'],
  ['unsure', 'Not sure yet'],
] as const;

export const TIMINGS = [
  ['soon', 'In the next three months'],
  ['this-year', 'Later this year'],
  ['exploring', 'Just exploring'],
] as const;

export const INTEREST_STATUSES = ['new', 'contacted', 'closed'] as const;
export type InterestStatus = (typeof INTEREST_STATUSES)[number];

export type InterestInput = {
  name: string;
  email: string;
  group: string;
  link: string;
  purpose: string;
  /** Empty means "not sure yet". */
  workflows: WorkflowKey[];
  size: string;
  timing: string;
};

const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const str = (value: unknown) => (typeof value === 'string' ? value : '');
const line = (value: unknown) => str(value).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Keeps line breaks, which help in a longer answer. */
const text = (value: unknown) =>
  str(value).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
const oneOf = (options: readonly (readonly [string, string])[], value: unknown) =>
  options.some(([key]) => key === value) ? (value as string) : '';

/** A web address as https, or null. "example.org" is read as https. */
export function cleanLink(value: string): string | null {
  if (/\s/.test(value)) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || !/\.[a-z]/i.test(u.hostname)) return null;
    return u.href.length <= INTEREST_LIMITS.link ? u.href : null;
  } catch {
    return null;
  }
}

/** Clean what the form sent. `website` is a honeypot: a value there means a bot. */
export function readInterest(
  body: unknown,
): { ok: true; value: InterestInput; bot: boolean } | { ok: false; error: string; message: string } {
  const o = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const fail = (error: string, message: string) => ({ ok: false as const, error, message });
  const name = line(o.name);
  const email = line(o.email).toLowerCase();
  const group = line(o.group);
  const rawLink = line(o.link);
  const purpose = text(o.purpose);

  if (!name) return fail('no_name', 'Tell us your name.');
  if (!EMAIL.test(email)) return fail('bad_email', 'Check the email address, so we can write back.');
  if (!group) return fail('no_group', 'Tell us which group or community this is for.');
  if (!purpose) return fail('no_purpose', 'Say in a sentence or two what you would use it for.');
  const long = Object.entries({ name, email, group, purpose }).find(
    ([key, value]) => value.length > INTEREST_LIMITS[key as keyof typeof INTEREST_LIMITS],
  );
  if (long) return fail('too_long', `One answer is too long. Keep it under ${INTEREST_LIMITS[long[0] as keyof typeof INTEREST_LIMITS]} characters.`);
  const link = rawLink ? cleanLink(rawLink) : '';
  if (link === null) return fail('bad_link', 'Check the link, or leave it empty.');

  const picked = Array.isArray(o.workflows) ? o.workflows : [];
  return {
    ok: true,
    bot: Boolean(line(o.website)),
    value: {
      name,
      email,
      group,
      link,
      purpose,
      workflows: WORKFLOWS.map((w) => w.key).filter((key) => picked.includes(key)),
      size: oneOf(GROUP_SIZES, o.size),
      timing: oneOf(TIMINGS, o.timing),
    },
  };
}
