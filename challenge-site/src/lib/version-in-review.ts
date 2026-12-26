/**
 * The edition the steering committee is deciding now, and the words for a "defer" vote. The one place both are named,
 * so the next edition changes them here. Client-safe.
 *
 * Deferring closes the proposal without a change to the book. DEFER_LABEL names no version on purpose: Gov Hub still
 * records every deferral as "Carried to Version 1.1" (dp_steering_sweep.DEFER_NOTE), whichever edition is in review, so
 * a version here would promise what the record does not say. Name it once Gov Hub records the next edition.
 */
export const VERSION_IN_REVIEW = '1.1';
export const DEFER_LABEL = 'Defer';
