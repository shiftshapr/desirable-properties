/**
 * Proposer pads (/pads/propose/<slug>): one private page per outside proposer, where they decide the DP proposals we
 * drafted from what they sent. The pad is configured and stored in Gov Hub (routes/proposer_pads_api.py); this site
 * shows it and forwards the signed-in member's actions with their own session. Pure: scripts/proposer-pad.test.mjs.
 *
 * Owner decisions, 6 Dec 2026: the pad lives on desirableproperties.org and is configured via Gov Hub; a card question
 * goes only to the preparer until the proposer shares it with the workgroup; one email per change; co-editors or
 * steering can mark an open question settled. Approval files a proposal; it does not put it in the book.
 */
import { diffWords, type DiffOp } from '@/lib/textDiff';

export type PadNote = {
  id: string;
  kind: 'comment' | 'question' | 'reply';
  author: string;
  role: string;
  body: string;
  private: boolean;
  sharedAt: string | null;
  parentId: string | null;
  createdAt: string | null;
};

export type PadCard = {
  n: number;
  id: string;
  dp: string;
  draftRef: string;
  group: string | null;
  section: string | null;
  title: string;
  patchMode: 'replace' | 'insert' | 'insert_after';
  originalText: string;
  proposedText: string;
  rationale: string;
  version: number;
  seedText: string;
  editedBy: string | null;
  status: 'open' | 'approved' | 'declined' | 'filed';
  declineReason: string | null;
  filed: { proposalId: string; status: string; label: string; reviewNote?: string | null } | null;
  notes: PadNote[];
  can: { edit: boolean; decide: boolean; ask: boolean; reply: boolean; useSuggestion?: boolean; redraft?: boolean; suggest?: boolean };
  suggestion?: PadSuggestion | null;
};

/**
 * A new wording offered for a card after the proposer answered a question (or on request, or written by the
 * preparer). Never applied until the proposer uses it. Gov Hub: services/proposer_pad_redraft.py.
 */
export type PadSuggestion = {
  id: string;
  status: 'queued' | 'running' | 'ready' | 'no_change' | 'failed' | 'applied' | 'held';
  trigger: 'answer' | 'comment' | 'redraft' | 'preparer';
  questionN: number | null;
  proposedText: string | null;
  rationale: string | null;
  explanation: string | null;
  byRole: 'assistant' | 'preparer';
  byName: string | null;
  automatic: boolean;
  stale: boolean;
  createdAt: string | null;
  /** Words the redraft brought in from none of the proposer's text, answers, comments, the card or the chapter.
   * Such a redraft is held: only the preparer sees it, and releases or dismisses it (owner, 7 Dec 2026). */
  heldTerms?: string[] | null;
};

/** Where a question comes from: the proposer's own words, or the cards whose narrowing it asks them to accept. */
export type QuestionSource = { quote: string } | { cards: number[] };

export type PadQuestion = {
  n: number;
  id: string;
  text: string;
  affects: number[];
  answer: string | null;
  /** 'yes' / 'no' when answered with the buttons; null for a written answer. */
  choice?: 'yes' | 'no' | null;
  source?: QuestionSource | null;
  answeredAt: string | null;
  status: 'open' | 'answered' | 'settled';
  settledBy: string | null;
  settledAt: string | null;
  comments: PadNote[];
  can: { answer: boolean; comment: boolean; settle: boolean };
};

export type ProposerPad = {
  slug: string;
  title: string;
  proposerName: string;
  intro: string | null;
  source: { title: string | null; text: string | null; url: string | null };
  evaluation: { summary: string | null; url: string | null };
  window: { label: string | null; closesAt: string | null; closed: boolean };
  preparedBy: string;
  viewer: { roles: string[]; label: string };
  questions: PadQuestion[];
  cards: PadCard[];
  counts: { open: number; approved: number; declined: number; filed: number };
  copy: { approve: string; file: string };
  /** A new pad is a draft only the preparer sees until they approve it (owner, 7 Dec 2026). */
  draft?: boolean;
  /** A Substack author's pad, claimed with a one-time code posted from their Substack account (Canopi spec F). */
  claim?: PadClaimView | null;
  can: { file: boolean; approve?: boolean };
};

export type PadClaim = {
  id: string;
  code: string;
  status: 'pending' | 'verified' | 'rejected' | 'expired';
  expiresAt: string | null;
  createdAt: string | null;
  name?: string | null;
  email?: string | null;
  evidenceUrl?: string | null;
  decidedBy?: string | null;
  decidedAt?: string | null;
};

export type PadClaimView = {
  open: boolean;
  claimed: boolean;
  handle: string;
  postUrl: string | null;
  commentUrl: string | null;
  days: number;
  /** The viewer's own claim (a signed-in person who is not yet the proposer). */
  mine?: PadClaim | null;
  can?: { request: boolean };
  /** Every claim, for the preparer. */
  claims?: PadClaim[];
};

/** Who is only looking: a signed-in person on an unclaimed Substack pad, not the proposer or a reviewer. */
export function isClaimantOnly(roles: string[]): boolean {
  const r = new Set(roles || []);
  return r.has('claimant') && !['proposer', 'preparer', 'coeditor', 'steering'].some((x) => r.has(x));
}

/** A reader who is not signed in (or signed in but not part of this pad): Gov Hub's read-only 'public' view. */
export function isVisitor(roles: string[]): boolean {
  const r = roles || [];
  return r.length === 1 && r[0] === 'public';
}

/** Where the author should post their code: a reply to the preparer's comment if we have it, else their post. */
export function claimPostTarget(c: PadClaimView): string | null {
  return c.commentUrl || c.postUrl || null;
}

/**
 * What a signed-out visitor reads on a pad. The page cannot tell yet whose pad it is, so the words must work both for
 * proposers we emailed and for Substack authors we only invited in a comment. "Sign in with the email address we wrote
 * to" left Substack authors wondering which address and why the next screen wanted one (Tim Giardino, 9 Dec 2026).
 */
export const SIGN_IN_COPY: { intro: string; emailed: string; substack: string; privacy: string } = {
  intro: 'To open this pad, sign in with an email address. There is no password: we send a one-time code to that address.',
  emailed: 'If we emailed you about this pad, use that address.',
  substack:
    'If we invited you in a Substack comment, any address you like works. Once you are in, the pad gives you a short claim code to post as a reply on Substack, so we know the pad is yours.',
  privacy: 'Only the person who prepared the pad sees your address. It is never posted on the pad or on Substack.',
};

export const SIGN_IN_AGAIN_COPY =
  'Your sign-in has expired. Sign in again with the same email address you used before, and the pad opens here.';

const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,79}$/;
const NOTE_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPadSlug(slug: string): boolean {
  return SLUG_RE.test(String(slug || ''));
}

/**
 * The Gov Hub path for one pad action, or null when the request is not one of the pad's own actions. The proxy only
 * ever forwards these, so a crafted path cannot reach any other Gov Hub endpoint with the member's session.
 */
export function proposerPadApiPath(slug: string, parts: string[], method: 'GET' | 'POST'): string | null {
  if (!isPadSlug(slug)) return null;
  const base = `/api/proposer-pads/${slug}/`;
  const p = (parts || []).map((s) => String(s || ''));
  if (method === 'GET') return p.length === 0 ? base : null;
  if (p.length === 1 && ['file', 'approve', 'claim'].includes(p[0])) return `${base}${p[0]}/`;
  if (p.length === 3 && p[0] === 'claims' && NOTE_ID_RE.test(p[1]) && ['verify', 'reject'].includes(p[2])) {
    return `${base}claims/${p[1].toLowerCase()}/${p[2]}/`;
  }
  if (p.length === 3 && p[0] === 'questions' && /^\d{1,2}$/.test(p[1]) && ['answer', 'comments', 'settle'].includes(p[2])) {
    return `${base}questions/${Number(p[1])}/${p[2]}/`;
  }
  if (p.length === 3 && p[0] === 'cards' && /^\d{1,2}$/.test(p[1]) && ['edit', 'decide', 'questions', 'redraft', 'suggestions'].includes(p[2])) {
    return `${base}cards/${Number(p[1])}/${p[2]}/`;
  }
  if (
    p.length === 5 && p[0] === 'cards' && /^\d{1,2}$/.test(p[1]) && p[2] === 'questions' && NOTE_ID_RE.test(p[3]) &&
    ['replies', 'share'].includes(p[4])
  ) {
    return `${base}cards/${Number(p[1])}/questions/${p[3].toLowerCase()}/${p[4]}/`;
  }
  if (
    p.length === 5 && p[0] === 'cards' && /^\d{1,2}$/.test(p[1]) && p[2] === 'suggestions' && NOTE_ID_RE.test(p[3]) &&
    ['use', 'dismiss', 'restore', 'release'].includes(p[4])
  ) {
    return `${base}cards/${Number(p[1])}/suggestions/${p[3].toLowerCase()}/${p[4]}/`;
  }
  return null;
}

export const STATUS_LABEL: Record<PadCard['status'], string> = {
  open: 'Not decided',
  approved: 'Approved for filing',
  declined: 'Declined',
  filed: 'Filed',
};

/** How a card's change reads in one line. */
export function changeKind(card: Pick<PadCard, 'patchMode'>): string {
  if (card.patchMode === 'insert') return 'Adds new text above the passage';
  if (card.patchMode === 'insert_after') return 'Adds new text below the passage';
  return 'Replaces the passage';
}

/** The diff a card shows: for a replacement, the passage against the new text; for an insert, all new text. */
export function cardDiff(card: Pick<PadCard, 'patchMode' | 'originalText' | 'proposedText'>): DiffOp[] {
  if (card.patchMode === 'replace') return diffWords(card.originalText, card.proposedText);
  return [{ type: 'ins', text: card.proposedText }];
}

/** The Step 4 list: what filing will do now. */
export function reviewSummary(pad: Pick<ProposerPad, 'cards' | 'questions'>): {
  approved: number[];
  declined: number[];
  open: number[];
  filed: number[];
  openQuestions: number;
  waitingCardQuestions: number;
} {
  const by = (s: PadCard['status']) => pad.cards.filter((c) => c.status === s).map((c) => c.n);
  const waiting = pad.cards.reduce((acc, c) => {
    const roots = c.notes.filter((x) => x.kind === 'question');
    return acc + roots.filter((r) => !c.notes.some((x) => x.parentId === r.id && x.role !== 'Proposer')).length;
  }, 0);
  return {
    approved: by('approved'),
    declined: by('declined'),
    open: by('open'),
    filed: by('filed'),
    openQuestions: pad.questions.filter((q) => q.status === 'open').length,
    waitingCardQuestions: waiting,
  };
}

/** Cards in their groups, keeping card order (a group is one proposal that spans several passages). */
export function groupCards(cards: PadCard[]): Array<{ label: string | null; cards: PadCard[] }> {
  const out: Array<{ label: string | null; cards: PadCard[] }> = [];
  for (const c of cards) {
    const last = out[out.length - 1];
    if (last && c.group && last.label === c.group) last.cards.push(c);
    else out.push({ label: c.group, cards: [c] });
  }
  return out;
}

/** Book viewer link for a card's chapter (dp22 → /viewer/dp22 on the book site). */
export function chapterHref(dp: string, bookBase = 'https://book.desirableproperties.org'): string {
  const n = Number(String(dp || '').replace(/\D/g, ''));
  return n >= 1 && n <= 24 ? `${bookBase}/viewer/dp${n}` : bookBase;
}

/** Encode one text-fragment term: everything but unreserved characters, plus the fragment's own - , & delimiters. */
function fragmentTerm(text: string): string {
  return encodeURIComponent(text).replace(/-/g, '%2D').replace(/,/g, '%2C').replace(/&/g, '%26');
}

/**
 * Link straight to a card's passage in the chapter, highlighted, with a URL text fragment (#:~:text=start,end).
 * Markdown marks are dropped because the fragment matches the rendered text. Long passages use the first and
 * last few words, so small formatting differences in the middle don't break the match. Browsers without text
 * fragments just open the chapter.
 */
export function passageHref(dp: string, passage: string, bookBase?: string): string {
  const chapter = chapterHref(dp, bookBase);
  const plain = String(passage || '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>]/g, ' ')
    .replace(/^\s*[-+]\s+/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain || chapter.endsWith('.org')) return chapter;
  const words = plain.split(' ');
  if (words.length <= 10) return `${chapter}#:~:text=${fragmentTerm(plain)}`;
  return `${chapter}#:~:text=${fragmentTerm(words.slice(0, 5).join(' '))},${fragmentTerm(words.slice(-5).join(' '))}`;
}

/** True while any card's redraft is still being written (the page polls until none is). */
export function redraftPending(pad: Pick<ProposerPad, 'cards'>): boolean {
  return pad.cards.some((c) => c.suggestion && (c.suggestion.status === 'queued' || c.suggestion.status === 'running'));
}

/** Where a suggestion came from, in one line for the card. */
export function suggestionSource(s: Pick<PadSuggestion, 'trigger' | 'questionN' | 'byRole' | 'byName'>): string {
  if (s.byRole === 'preparer') return `Suggested by ${s.byName || 'the preparer'}`;
  if (s.trigger === 'answer' && s.questionN) return `Suggested from your answer to question ${s.questionN}`;
  if (s.trigger === 'comment' && s.questionN) return `Suggested from the discussion of question ${s.questionN}`;
  return 'Suggested from your answers and the discussion';
}

/** The line under a question that says where it comes from. */
export function questionSourceLine(source: QuestionSource | null | undefined, isProposer: boolean): string | null {
  if (!source) return null;
  if ('quote' in source && source.quote) return `${isProposer ? 'From your text' : 'From the proposer\'s text'}: \u201c${source.quote}\u201d`;
  if ('cards' in source && source.cards?.length) {
    return `About how proposal${source.cards.length > 1 ? 's' : ''} ${source.cards.join(', ')} narrow${source.cards.length > 1 ? '' : 's'} ${isProposer ? 'your' : 'the'} proposal`;
  }
  return null;
}

/** The body Gov Hub's answer endpoint takes for a button answer (yes / no) or a written one. */
export function answerBody(choice: 'yes' | 'no' | null, words: string): { choice?: 'yes' | 'no'; answer?: string } {
  const w = String(words || '').trim();
  if (choice) return w ? { choice, answer: w } : { choice };
  return { answer: w };
}
