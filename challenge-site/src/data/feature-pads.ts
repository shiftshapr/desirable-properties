/**
 * Feature pads shown on this site. A feature pad is a Gov Hub pad (kind `custom`) about one feature or idea: what it
 * is, what exists and what does not, requirements anyone can propose and support, and a discussion. Its content lives
 * in Gov Hub (seeded from interface-gov-hub scripts/feature_pads/<slug>.json with scripts/seed_feature_pad.py); this
 * site renders it with Gov Hub's own pad script, so the two never drift. Add an entry here once the pad is published
 * on the Gov Hub this environment reads (GOVHUB_BASE_URL).
 */
export type FeaturePad = {
  slug: string;
  /** Gov Hub layer that holds the pad. */
  layer: string;
  title: string;
  description: string;
};

export const FEATURE_PADS: readonly FeaturePad[] = [
  {
    slug: 'first-class-communities',
    layer: 'the-overweb',
    // Title and description as in interface-gov-hub scripts/feature_pads/first-class-communities.json.
    title: 'First-class communities',
    description:
      'A summary of Working Paper 01 and the Layers post: communities that carry their identity, members, knowledge and decisions across the tools they use. What exists, what does not, and requirements anyone can propose or support.',
  },
];

export const FEATURE_PADS_PATH = '/pads/features';

export function featurePadHref(slug: string): string {
  return `${FEATURE_PADS_PATH}/${encodeURIComponent(slug)}`;
}

export function getFeaturePad(slug: string): FeaturePad | null {
  return FEATURE_PADS.find((p) => p.slug === slug) ?? null;
}
