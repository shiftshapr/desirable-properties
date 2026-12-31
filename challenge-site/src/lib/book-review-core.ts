/**
 * The review round of the edition in progress (Daveed, 30 Dec 2026), as Gov Hub's /api/doc/steering/book-review/
 * answers it. Pure: shared by the /steering panel and its tests.
 */
export type ReviewComment = {
  id: string;
  name: string;
  mine: boolean;
  railKey: string | null;
  page: string | null;
  body: string;
  createdAt: string | null;
  answer: 'changed' | 'no_change' | 'later' | null;
  answerNote: string | null;
  answeredBy: string | null;
};
export type ReviewApproval = { name: string; mine: boolean; note: string | null; createdAt: string | null; earlierPdf: boolean };
export type BookReview = {
  edition: { id: string; label: string };
  openItems: number;
  pdf: { pages: number; bytes: number; readyAt: string | null; parts: string[] } | null;
  making: { state: 'requested' | 'building' | 'failed'; requestedAt: string | null; reason: string | null } | null;
  commentsCloseAt: string | null;
  commentsOpen: boolean;
  approvalsNeeded: number;
  viewerIsSteering: boolean;
  commentCount: number;
  approvalCount: number;
  comments: ReviewComment[] | null;
  approvals: ReviewApproval[] | null;
  /** Steering members only, once there is a PDF. An older Gov Hub leaves it out. */
  release?: { blockers: string[]; draftsLeft: number } | null;
};
export type ReleaseAnswer = { released: string | null; next?: string; draftsLeft: number };
export type ReviewEdits = Array<{
  railKey: string;
  mlNumber: string | null;
  edits: Array<{ under: string | null; before: string | null; after: string | null }>;
}>;

/** Gov Hub's answer, or null when there is no edition in progress or it is an older Gov Hub. */
export function readBookReview(raw: unknown): BookReview | null {
  const r = raw as BookReview | null;
  return r && typeof r === 'object' && r.edition && typeof r.edition.id === 'string' ? r : null;
}

const PART_NAMES: Record<string, string> = {
  edition: 'Edition and license',
  foreword: 'Foreword',
  about: 'About This Digital Monument',
  'ml-draft-026': 'Introduction',
  rights: 'Rights',
  applications: 'Applications',
  acknowledgements: 'Acknowledgements',
};
const PART_ORDER = ['edition', 'foreword', 'about', 'ml-draft-026', 'rights'];

export function partName(rail: string): string {
  const dp = rail.match(/^dp0*(\d+)$/);
  return dp ? `DP${dp[1]}` : PART_NAMES[rail] || rail;
}

/** The parts in the order the book prints them. */
export function sortParts(parts: string[]): string[] {
  const rank = (k: string) => {
    const dp = k.match(/^dp0*(\d+)$/);
    if (dp) return 100 + Number(dp[1]);
    const i = PART_ORDER.indexOf(k);
    return i >= 0 ? i : k === 'applications' ? 200 : 300;
  };
  return [...parts].sort((a, b) => rank(a) - rank(b));
}

export const ANSWER_LABEL: Record<NonNullable<ReviewComment['answer']>, string> = {
  changed: 'Changed in the book',
  no_change: 'No change',
  later: 'For a later version',
};

/** "Thursday, December 31, 11:00 AM PT": the same words for everyone, whatever their time zone. */
export function deadlineText(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = d.toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long', month: 'long', day: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' });
  return `${day}, ${time.replace(/\u202f/g, ' ')} PT`;
}
