/**
 * Version 1.1 from the freeze to publication (30 Nov 2026 ballot, question 1, passed 23 to 2): frozen 14 December,
 * published by 31 December (free online and PDF, print-on-demand paperback with an ISBN), entered for the 2027
 * Nautilus Book Awards (deadline 8 February). What missed the freeze goes into Version 1.2. Shown on /v1-1.
 * When 1.1 is out, set V1_1_PUBLISHED_AT to the publication time: /v1-1 then becomes the landing page for the edition
 * (see v1-1-launch.ts, where each "what's new" item is confirmed first).
 */
export const V1_1_PUBLISHED_AT: string | null = '2027-01-01T06:27:48Z';

export type V11Step = { key: string; title: string; when: string; text: string; doneAt: string | null };

export const V1_1_STEPS: readonly V11Step[] = [
  {
    key: 'freeze',
    title: 'Frozen',
    when: '14 December 2026',
    text: 'No new changes to Version 1.1 after this date. Co-editors decided their open proposals before the freeze.',
    doneAt: '2026-12-15T08:00:00Z',
  },
  {
    key: 'review',
    title: 'Final review',
    when: 'From 15 December',
    text: 'Anything left open went to the council, which acts as the steering committee for 1.1. It is also reviewing the front matter and the Contents.',
    doneAt: V1_1_PUBLISHED_AT,
  },
  {
    key: 'publish',
    title: 'Published',
    when: '31 December 2026',
    text: 'Free online and as a PDF, with a print-on-demand paperback for sale and an ISBN.',
    doneAt: V1_1_PUBLISHED_AT,
  },
  {
    key: 'nautilus',
    title: 'Entered for the Nautilus Book Awards',
    when: 'By 8 February 2027',
    text: 'Entered in two categories: Global Transformation & Emerging Futures, and Science, Consciousness, Technology & Cosmology.',
    doneAt: null,
  },
];

export type V11StepState = 'done' | 'current' | 'upcoming';

/** Each step's state at `now`: done once its time has passed, the first step not done is current. */
export function v11StepStates(now: Date, steps: readonly V11Step[] = V1_1_STEPS): V11StepState[] {
  const done = steps.map((s) => Boolean(s.doneAt && Date.parse(s.doneAt) <= now.getTime()));
  const current = done.indexOf(false);
  return done.map((d, i) => (d ? 'done' : i === current ? 'current' : 'upcoming'));
}
