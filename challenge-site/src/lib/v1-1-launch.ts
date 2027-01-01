import { V1_1_PUBLISHED_AT } from '@/lib/v1-1-timeline';

/**
 * The Version 1.1 launch pages, and when each one shows on desirableproperties.org.
 *
 * Releases into main can merge by themselves (docs/RELEASE-AUTOMERGE.md), so nothing here may go public just by being
 * merged. Each page has its own switch:
 *
 * - Landing page (/v1-1): shows once V1_1_PUBLISHED_AT is set in v1-1-timeline.ts. Until then /v1-1 stays the
 *   "Follow Version 1.1" page.
 * - Builders page (/builders): shows once BUILDERS_PAGE_LIVE is true. Until then it is "not found" in production.
 *
 * Staging always shows both: /builders, and /v1-1?preview=landing.
 */
export const BUILDERS_PAGE_LIVE = false;

export const BUILDERS_HREF = '/builders';
/** The PDF of the newest released edition (src/app/downloads). Becomes 1.1 when Gov Hub releases it. */
export const V1_1_PDF_HREF = '/downloads/latest/book.pdf';

/** Staging and local hosts, where unpublished pages can be looked at. Same rule as /press. */
export function isPreviewHost(host: string | null | undefined): boolean {
  return /^(staging\.|localhost(:|$)|127\.)/.test(host ?? '');
}

export function v11Published(now: Date, publishedAt: string | null = V1_1_PUBLISHED_AT): boolean {
  return Boolean(publishedAt && Date.parse(publishedAt) <= now.getTime());
}

export function showV11Landing(opts: {
  now: Date;
  host: string | null | undefined;
  preview?: string | string[];
  publishedAt?: string | null;
}): boolean {
  if (v11Published(opts.now, opts.publishedAt === undefined ? V1_1_PUBLISHED_AT : opts.publishedAt)) return true;
  return isPreviewHost(opts.host) && opts.preview === 'landing';
}

export function showBuildersPage(host: string | null | undefined, live: boolean = BUILDERS_PAGE_LIVE): boolean {
  return live || isPreviewHost(host);
}

/**
 * What is new in Version 1.1. An item shows in production only once `confirmed` is true, which means its text has its
 * steering approvals and is on Gov Hub's Version 1.1 list. Staging shows the rest with a "Waiting on approval" label.
 */
export type V11Change = { key: string; title: string; text: string; href?: string; cta?: string; confirmed: boolean };

export const V1_1_CHANGES: readonly V11Change[] = [
  {
    key: 'rights',
    title: 'Rights: The Why Beneath the Properties',
    text: 'A new opening chapter. It says what people should be able to count on, which properties carry each right, and how far each one is secured today. The community voted for it, 21 to 0.',
    href: 'https://book.desirableproperties.org/viewer/rights',
    cta: 'Read the chapter',
    confirmed: true,
  },
  {
    key: 'applications',
    title: 'What Becomes Possible',
    text: 'A new closing chapter. It follows real applications across many properties at once, from flood alerts that carry their proof to a prototype for city decisions. The community voted for it, 24 to 0.',
    href: 'https://book.desirableproperties.org/viewer/applications',
    cta: 'Read the chapter',
    confirmed: true,
  },
  {
    key: 'glossaries',
    title: 'A glossary in every chapter',
    text: 'The words each chapter leans on, defined in plain language where you meet them.',
    confirmed: true,
  },
  {
    key: 'chapters',
    title: 'Clearer chapters',
    text: 'Changes that readers and co-editors proposed since Version 1.0, each one on the record with its reason.',
    href: '/steering?show=front',
    cta: 'See the record',
    confirmed: true,
  },
  {
    key: 'paperback',
    title: 'A paperback',
    text: 'Printed on demand, with its own ISBN.',
    href: 'https://www.lulu.com/shop/meta-layer-initiative-and-vint-cerf/the-layered-web/paperback/product-w4n9y2k.html',
    cta: 'Order it from Lulu',
    confirmed: true,
  },
];

export function v11ChangesFor(preview: boolean, changes: readonly V11Change[] = V1_1_CHANGES): V11Change[] {
  return changes.filter((c) => c.confirmed || preview);
}
