/**
 * Learning pads shown on this site. A learning pad is a Gov Hub pad of kind `learning` (interface-gov-hub
 * docs/LEARNING-PADS.md): a lesson with pictures and a video, check questions, practice, homework, a glossary and a
 * one-pager. Its content lives in Gov Hub (seeded from interface-gov-hub scripts/learning_pads/<slug>.json); this site
 * renders it with Gov Hub's own pad script, so the two never drift. Add an entry here once the pad is published on the
 * Gov Hub this environment reads (GOVHUB_BASE_URL).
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
