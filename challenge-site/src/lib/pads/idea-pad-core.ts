/**
 * Idea pads (Gov Hub pad kind `idea`, interface-gov-hub docs/IDEA-PADS.md): one person develops a rough idea into a
 * proposal, from their own words. Gov Hub keeps everything and decides who may do what; this site shows the pad at
 * /pads/ideas/<slug> and forwards the member's reads and actions with their own session.
 */

export const IDEA_PAD_LAYER = 'the-overweb';
export const IDEA_SECTION = 'idea';

const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,79}$/;
const ID_RE = /^[A-Za-z0-9-]{1,40}$/;

export const IDEA_ACTIONS = [
  'answer', 'edit', 'use', 'dismiss', 'ready', 'reopen', 'open', 'close',
  'comment', 'hide', 'invite', 'uninvite', 'suggest', 'release', 'proposed',
] as const;
export type IdeaAction = (typeof IDEA_ACTIONS)[number];

export function isIdeaSlug(slug: string): boolean {
  return SLUG_RE.test(String(slug || ''));
}

/** The Gov Hub path for a read or an action, or null when it is not one of the pad's own. */
export function ideaPadApiPath(slug: string, parts: string[], method: 'GET' | 'POST'): string | null {
  if (!isIdeaSlug(slug)) return null;
  const base = `/api/pads/${IDEA_PAD_LAYER}/${slug}/idea/${IDEA_SECTION}/`;
  const p = (parts || []).map((s) => String(s || ''));
  if (method === 'GET') {
    if (p.length === 0) return base;
    if (p.length === 1 && p[0] === 'me') return `${base}me/`;
    return null;
  }
  if (p.length === 1 && (IDEA_ACTIONS as readonly string[]).includes(p[0])) return `${base}${p[0]}/`;
  return null;
}

export function publicIdeasApiPath(): string {
  return `/api/pads/${IDEA_PAD_LAYER}/idea-pads/`;
}

export function isId(v: unknown): v is string {
  return typeof v === 'string' && ID_RE.test(v);
}

/** ``by``: who said it, when it is not the person (an opportunity pad quotes everyone in the conversation). */
export type IdeaQuote = { id: string; text: string; at: string | null; href: string | null; by?: string | null };
export type IdeaField = { id: string; label: string; hint: string | null; text: string; from: string[] };
export type IdeaQuestion = { id: string; text: string; quote: { id: string; words: string | null }; affects: string[] };
export type IdeaContent = {
  person: string;
  /** Owner, 16 Dec 2026: "an opportunity pad" is the same pad under another name. Missing means an idea pad. */
  variant?: 'idea' | 'opportunity' | null;
  intro: string | null;
  next: string | null;
  siteUrl: string | null;
  source: { title: string | null; href: string | null };
  quotes: IdeaQuote[];
  fields: IdeaField[];
  questions: IdeaQuestion[];
  /** "What already exists": written by the hosts, never by the person (Gov Hub docs/IDEA-PADS.md). Optional. */
  exists?: IdeaExists | null;
};
export type IdeaExistsStatus = 'live' | 'built' | 'planned';
export type IdeaExistsItem = {
  id: string;
  title: string;
  text: string;
  status: IdeaExistsStatus;
  since: string | null;
  links: { label: string; href: string }[];
  relatesTo: string[];
};
export type IdeaExists = { title: string; intro: string | null; asOf: string | null; items: IdeaExistsItem[] };

/** Owner, 15 Dec 2026: say clearly what is live and what is still planned. */
export const EXISTS_STATUS_LABEL: Record<IdeaExistsStatus, string> = {
  live: 'Live',
  built: 'Built, not released yet',
  planned: 'Planned, not built',
};

/** Items grouped live, then built, then planned, each group keeping the pad's order. */
/** A link that points at a picture (http(s) or same-site path); shown as the picture itself on the pad. */
export function isPictureLink(href: string): boolean {
  return /^(https?:\/\/|\/(?!\/))/i.test(href) && /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(href);
}

export function existsGroups(ex: IdeaExists | null | undefined): { status: IdeaExistsStatus; items: IdeaExistsItem[] }[] {
  if (!ex || !Array.isArray(ex.items)) return [];
  return (['live', 'built', 'planned'] as const)
    .map((status) => ({ status, items: ex.items.filter((i) => i.status === status) }))
    .filter((g) => g.items.length > 0);
}
export type IdeaAnswer = { choice: 'yes' | 'no' | null; text: string | null; at: string | null };
export type IdeaSuggestion = {
  id: string;
  status: 'queued' | 'offered' | 'held';
  fields: Record<string, string> | null;
  explanation: string | null;
  byRole: 'assistant' | 'host';
  byName: string | null;
  questionId: string | null;
  heldTerms: string[];
  at: string | null;
};
export type IdeaComment = { id: string; by: string; role: string; at: string | null; body?: string; hidden?: string };
export type IdeaInvite = { id: string; email: string; name: string | null; invitedBy: string | null; at: string | null };
export type IdeaState = {
  title: string;
  content: IdeaContent;
  version: number;
  status: 'developing' | 'ready' | 'proposed';
  open: boolean;
  openedAt: string | null;
  fields: Record<string, string>;
  answers: Record<string, IdeaAnswer>;
  credit: 'name' | 'link' | null;
  readyAt: string | null;
  proposedAt: string | null;
  proposedHref: string | null;
  proposedNote: string | null;
  history: { version: number; byRole: string; byName: string | null; note: string | null; at: string | null; fields: Record<string, string> }[];
  me: { signedIn: boolean; owner: boolean; host: boolean; invited: boolean; canComment: boolean; ownerSet: boolean };
  comments: IdeaComment[];
  suggestions?: IdeaSuggestion[];
  invites?: IdeaInvite[];
};

export const STATUS_LABEL: Record<IdeaState['status'], string> = {
  developing: 'Being developed',
  ready: 'Ready to propose',
  proposed: 'Proposed',
};

/** The text a field shows now: the person's version once there is one, else the starting text. */
export function currentText(field: IdeaField, state: IdeaState | null): string {
  if (state && Object.prototype.hasOwnProperty.call(state.fields, field.id)) return state.fields[field.id] || '';
  return field.text || '';
}

/** "Yes", "No. <their words>" or "<their words>". */
export function answerLine(a: IdeaAnswer | undefined): string {
  if (!a) return '';
  const choice = a.choice ? a.choice.charAt(0).toUpperCase() + a.choice.slice(1) : '';
  return [choice, a.text || ''].filter(Boolean).join(choice && a.text ? '. ' : '');
}

/** Which fields changed between two versions, in the pad's field order. */
export function changedFields(fields: IdeaField[], before: Record<string, string>, after: Record<string, string>): string[] {
  return fields.filter((f) => (before[f.id] || '') !== (after[f.id] || '')).map((f) => f.id);
}

/** A line for the group emails: "LaRahna Hughes: How we are together (3 comments)". */
export function ideaMailLine(i: { person: string; title: string; comments: number }): string {
  const n = i.comments === 1 ? '1 comment' : `${i.comments} comments`;
  return `${i.person}: ${i.title}${i.comments ? ` (${n})` : ''}`;
}
