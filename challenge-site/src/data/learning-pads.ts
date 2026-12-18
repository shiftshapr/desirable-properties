/**
 * Learning pads shown on this site. A learning pad is a Gov Hub pad of kind `learning` (interface-gov-hub
 * docs/LEARNING-PADS.md): a lesson with pictures and a video, check questions, practice, homework, a glossary and a
 * one-pager. Its content lives in Gov Hub (seeded from interface-gov-hub scripts/learning_pads/<slug>.json); this site
 * renders it with Gov Hub's own pad script, so the two never drift.
 *
 * Do not add pads here any more (17 Dec 2026). Tick "Show on desirableproperties.org" in the Gov Hub pad builder and
 * set the session dates there: the site reads that list (src/lib/pads/site-pads.server.ts), staging from the staging
 * Gov Hub, production after the pad is promoted. This list only keeps pads from before then on the site until their
 * switch is on in production Gov Hub; Gov Hub's entry wins for a pad in both.
 */
export type LearningPad = {
  slug: string;
  /** Gov Hub layer that holds the pad. */
  layer: string;
  title: string;
  description: string;
  /** Session dates (YYYY-MM-DD) whose subject this pad prepares; shown in the opening co-leads' prep kit. */
  forSessions?: readonly string[];
};

export const LEARNING_PADS: readonly LearningPad[] = [
  {
    slug: 'bridges',
    layer: 'the-overweb',
    // Title and description as in interface-gov-hub scripts/learning_pads/bridges.json.
    title: 'Bridges: how meaning and trust travel across the web',
    description:
      'A learning pad on bridges, from the 14 December 2026 listening session: a picture lesson, the talk itself, check questions, practice, homework, a glossary and a one-pager.',
    // 4 Jan 2027 is "the bridge" in the Q1 season plan (src/data/session-plan.json).
    forSessions: ['2026-12-14', '2027-01-04'],
  },
];

export const LEARNING_PADS_PATH = '/pads/learn';

export function learningPadHref(slug: string): string {
  return `${LEARNING_PADS_PATH}/${encodeURIComponent(slug)}`;
}

export function getLearningPad(slug: string): LearningPad | null {
  return LEARNING_PADS.find((p) => p.slug === slug) ?? null;
}
