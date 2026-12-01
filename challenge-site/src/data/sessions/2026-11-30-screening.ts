import draftData from '@/data/sessions/2026-11-30-draft.json';
import { SESSION_2026_11_30 as SESSION } from '@/data/sessions/2026-11-30';
import { screeningDefinition, type ScreeningDefinition } from '@/lib/screening/screening-core';
import { SCREENING_HOURS } from '@/lib/sessions/session-rules';

/**
 * Council screening of the 30 Nov draft ballot: objections only after the review closes; the window runs from review close (3 Dec 04:00 UTC) for SCREENING_HOURS, to 4 Dec 04:00 UTC.
 */
const reviewClose = SESSION.phaseHistory.find((e) => e.phase === 'Community verification closed');
if (!SESSION.draftVisibleAt || !reviewClose) throw new Error('30 Nov session: draftVisibleAt and review close are required');

export const SCREENING_2026_11_30: ScreeningDefinition = screeningDefinition({
  slug: SESSION.slug,
  draftVisibleAt: SESSION.draftVisibleAt,
  reviewClosesAt: reviewClose.at,
  hours: SCREENING_HOURS,
  questions: (draftData as { ballot: { questions: Array<{ n: number; question: string }> } }).ballot.questions,
});
