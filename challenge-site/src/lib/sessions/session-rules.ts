/**
 * Process rules decided by the community in the 16 November 2026 ballot (results published 23 November):
 * question 2, correction window 48 hours (18 of 24); question 3, voting period 72 hours (21 of 24).
 * Sessions held from 23 November on use these. The 16 November session itself ran a 24-hour review.
 */
export const REVIEW_WINDOW_HOURS = 48;
export const VOTING_PERIOD_HOURS = 72;

/**
 * Council screening (host's rule for the pilot, 24 Nov 2026, inside the 16 Nov ballot's "published screening criteria,
 * and written reasons for anything held back"): no objection, per question. Each draft ballot question goes to the
 * ballot unless a member of the interim council objects to that question on the session page, with a reason, in the
 * SCREENING_HOURS after the review closes (not during the review). Objections are public, next to the question, with the member's name and
 * reason; never by email. A member may withdraw their own objection before the close (the record is kept). A question
 * with a standing objection at the close is held back, with the reasons listed. If the council does not act, every
 * question goes to the ballot as drafted. Mechanism: src/lib/screening/screening-core.ts.
 */
export const SCREENING_HOURS = 24;
/**
 * Rules decided in the 23 November 2026 ballot (6 voters; results published 30 November, 7:45 AM PT; no quorum
 * applied to that ballot). Sessions from 30 November on use these.
 * - Question 1: the quorum for pilot ballots is 25% of the voting body (4 of 6). The voting body is the people the
 *   session emails go to (76 on 25 November, so 19 votes). Applied from the 30 Nov ballot
 *   (BallotDefinition.quorum): below it, every question's outcome is 'below_quorum' and carries on to the next week.
 * - Question 2: an option needs a second from another participant before it goes into the draft ballot (5 to 0).
 * - Question 3: draft ballot options are written in plain English first, before formal wording (6 to 0).
 * - Questions 4 to 8: an optional 30-second check-in; one major inquiry per session; Deepi raises its hand when it
 *   has something to add; opt-in text reminders; transcripts published on the session page and kept (all passed).
 * - Question 9: after the front matter, the book club reads chapters the group picks (4 of 6).
 */
export const QUORUM_SHARE_OF_VOTING_BODY = 0.25;
export const OPTION_NEEDS_SECOND = true;
export const SECONDING_RULE = 'an option goes into the draft ballot only once another participant has seconded it';

export const SCREENING_RULE =`no objection, per question: each draft question goes to the ballot unless a council member objects to it on the session page, with a reason, within ${SCREENING_HOURS} hours of the review closing`;
