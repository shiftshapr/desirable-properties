/**
 * Version 1.1 steering to-do list (owner, 17 Dec 2026): "make it as easy as possible to get V1.1 in the bag for the
 * steering committee ... easy to see what all needs to be done ... distinguish glossary items."
 *
 * Gov Hub's public GET /api/doc/steering/v11/ lists every open proposal on the DP chapters and the front matter with
 * its kind, who decides it and how far it has got. This file normalises that answer and filters it; it has no
 * server-only imports so the node tests can load it.
 */

export type V11Kind = 'glossary' | 'mtp' | 'title' | 'text';
export type V11DecidedBy = 'steering' | 'co_editors';
export type V11Filter = 'all' | 'mine' | 'second' | 'glossary' | 'mtp' | 'text' | 'steering' | 'co_editors' | 'front' | 'refit';

export const KIND_LABEL: Record<V11Kind, string> = {
  glossary: 'Glossary term',
  mtp: 'MTP',
  title: 'Chapter title',
  text: 'Text change',
};

export type V11Said = { name: string; decision: string; note: string; revisedText: string; mine: boolean; at: string | null };

export type V11Item = {
  id: string;
  kind: V11Kind;
  patchMode: string;
  decidedBy: V11DecidedBy;
  originalText: string;
  proposedText: string;
  rationale: string;
  authorName: string;
  createdAt: string | null;
  coEditorApprovals: number;
  coEditorApprovalsNeeded: number;
  steeringVotes: number;
  steeringVotesNeeded: number;
  steeringState: string | null;
  steeringCanComplete: boolean;
  viewerHasActed: boolean;
  viewerCanAct: boolean;
  /** What this person already did on it (approve, or their vote), and when. */
  viewerDecision: string | null;
  viewerDecidedAt: string | null;
  approvedBy: string[];
  /** This person's comment on their own vote. */
  viewerNote: string | null;
  /** The contributor this was filed for, when another account filed it. */
  creditedName: string;
  /** 'changed': the passage it edits has been reworded since, so it cannot go in until somebody points it at the new text. */
  passageState: 'ok' | 'changed' | 'unknown';
  stuckReason: string | null;
  /** Comments and own wordings left with votes and approvals; Gov Hub sends them to steering members only. */
  comments: V11Said[];
  /** The newest wording a member voted for, which everyone votes on now; null while the original stands. */
  currentWording: { text: string; by: string; at: string | null } | null;
  /** Votes given before that wording: history, they no longer count. */
  earlierVotes: V11Said[];
};

/** A proposal held for a version after the one it was filed in. */
export type V11Held = {
  id: string;
  version: string;
  /** Its version is the one being made now: it waits for a steering member to bring it onto the list. */
  due: boolean;
  key: string;
  mlNumber: string;
  documentTitle: string;
  kind: V11Kind;
  text: string;
  authorName: string;
  canBringBack: boolean;
};

/** A proposal this person decided on for the version in progress that is no longer open. */
export type V11Finished = {
  id: string;
  mlNumber: string;
  documentTitle: string;
  kind: V11Kind;
  text: string;
  decision: string;
  decidedAt: string | null;
  status: string;
};

export type V11Doc = {
  key: string;
  mlNumber: string;
  title: string;
  kind: 'dp' | 'front_matter';
  workgroupSlug: string | null;
  decidedBy: V11DecidedBy;
  coEditorCount: number;
  open: number;
  items: V11Item[];
};

export type V11Totals = {
  open: number;
  kinds: Record<V11Kind, number>;
  steering: number;
  coEditors: number;
  needsOneMore: number;
  steeringCanComplete: number;
  steeringReady: number;
  noActionYet: number;
  viewerToAct: number;
};

export type V11Todo = {
  /** The edition in progress; the list moves on by itself when one is published. */
  version: string;
  frozen: boolean;
  freezeAt: string | null;
  votesNeeded: number;
  members: string[];
  source: string | null;
  viewerIsSteering: boolean;
  viewerFinished: V11Finished[];
  held: V11Held[];
  documents: V11Doc[];
  totals: V11Totals;
};

type Raw = Record<string, unknown>;
const KINDS: V11Kind[] = ['glossary', 'mtp', 'title', 'text'];

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function kindOf(v: unknown): V11Kind {
  return KINDS.includes(v as V11Kind) ? (v as V11Kind) : 'text';
}

const said = (raw: unknown): V11Said[] =>
  arr(raw).map(obj).map((c) => ({
    name: str(c.name) || 'Steering member', decision: str(c.decision), note: str(c.note),
    revisedText: str(c.revised_text), mine: c.mine === true, at: str(c.at) || null,
  }));

/** Two wordings are the same when only their spacing differs, as Gov Hub compares them. */
export function sameWording(a: string | null | undefined, b: string | null | undefined): boolean {
  const flat = (t: string | null | undefined) => (t || '').split(/\s+/).filter(Boolean).join(' ');
  return flat(a) === flat(b);
}

/** This person voted before the wording changed, so the new version needs their vote (owner, 29 Dec 2026). */
export function votedOnEarlierWording(item: V11Item): boolean {
  return !item.viewerHasActed && item.earlierVotes.some((v) => v.mine);
}

function normalizeItem(raw: unknown): V11Item | null {
  const r = obj(raw);
  const id = str(r.id);
  if (!id) return null;
  return {
    id,
    kind: kindOf(r.kind),
    patchMode: str(r.patch_mode),
    decidedBy: r.decided_by === 'steering' ? 'steering' : 'co_editors',
    originalText: str(r.original_text),
    proposedText: str(r.proposed_text),
    rationale: str(r.rationale),
    authorName: str(r.author_name),
    createdAt: str(r.created_at) || null,
    coEditorApprovals: num(r.co_editor_approvals),
    coEditorApprovalsNeeded: num(r.co_editor_approvals_needed),
    steeringVotes: num(r.steering_votes),
    steeringVotesNeeded: num(r.steering_votes_needed),
    steeringState: str(r.steering_state) || null,
    steeringCanComplete: r.steering_can_complete === true,
    viewerHasActed: r.viewer_has_acted === true,
    viewerCanAct: r.viewer_can_act === true,
    viewerDecision: str(r.viewer_decision) || null,
    viewerDecidedAt: str(r.viewer_decided_at) || null,
    approvedBy: arr(r.approved_by).map(str).filter(Boolean),
    viewerNote: str(r.viewer_note) || null,
    creditedName: str(r.credited_name),
    passageState: r.passage_state === 'changed' ? 'changed' : r.passage_state === 'ok' ? 'ok' : 'unknown',
    stuckReason: str(r.stuck_reason) || null,
    comments: said(r.comments).filter((c) => c.note || c.revisedText),
    currentWording: str(obj(r.current_wording).text)
      ? { text: str(obj(r.current_wording).text), by: str(obj(r.current_wording).by) || 'A steering member', at: str(obj(r.current_wording).at) || null }
      : null,
    earlierVotes: said(r.earlier_votes),
  };
}

export function normalizeV11Todo(raw: unknown): V11Todo {
  const r = obj(raw);
  const documents: V11Doc[] = arr(r.documents)
    .map((d) => {
      const doc = obj(d);
      const mlNumber = str(doc.ml_number);
      if (!mlNumber) return null;
      const items = arr(doc.items).map(normalizeItem).filter((i): i is V11Item => i !== null);
      return {
        key: str(doc.key) || mlNumber,
        mlNumber,
        title: str(doc.title) || mlNumber,
        kind: doc.kind === 'front_matter' ? 'front_matter' : 'dp',
        workgroupSlug: str(doc.workgroup_slug) || null,
        decidedBy: doc.decided_by === 'steering' ? 'steering' : 'co_editors',
        coEditorCount: num(doc.co_editor_count),
        open: items.length,
        items,
      } as V11Doc;
    })
    .filter((d): d is V11Doc => d !== null);
  const t = obj(r.totals);
  const kinds = obj(t.kinds);
  return {
    version: str(r.version) || '1.1',
    frozen: r.frozen === true,
    freezeAt: str(r.freeze_at) || null,
    votesNeeded: num(r.votes_needed) || 2,
    members: arr(r.members).map((m) => str(obj(m).name)).filter(Boolean),
    source: str(r.source) || null,
    viewerIsSteering: r.viewer_is_steering === true,
    viewerFinished: arr(r.viewer_finished)
      .map(obj)
      .filter((f) => str(f.id))
      .map((f) => ({
        id: str(f.id),
        mlNumber: str(f.ml_number),
        documentTitle: str(f.document_title),
        kind: kindOf(f.kind),
        text: str(f.proposed_text) || str(f.original_text),
        decision: str(f.viewer_decision),
        decidedAt: str(f.viewer_decided_at) || null,
        status: str(f.status),
      })),
    held: arr(r.held)
      .map(obj)
      .filter((h) => str(h.id) && str(h.version))
      .map((h) => ({
        id: str(h.id),
        version: str(h.version),
        due: h.due === true,
        key: str(h.key),
        mlNumber: str(h.ml_number),
        documentTitle: str(h.document_title),
        kind: kindOf(h.kind),
        text: str(h.proposed_text) || str(h.original_text),
        authorName: str(h.author_name),
        canBringBack: h.can_bring_back === true,
      })),
    documents,
    totals: {
      open: num(t.open),
      kinds: { glossary: num(kinds.glossary), mtp: num(kinds.mtp), title: num(kinds.title), text: num(kinds.text) },
      steering: num(t.steering),
      coEditors: num(t.co_editors),
      needsOneMore: num(t.needs_one_more),
      steeringCanComplete: num(t.steering_can_complete),
      steeringReady: num(t.steering_ready),
      noActionYet: num(t.no_action_yet),
      viewerToAct: num(t.viewer_to_act),
    },
  };
}

export const FILTERS: Array<{ key: V11Filter; label: string; steeringOnly?: boolean; signedIn?: boolean }> = [
  { key: 'all', label: 'Everything open' },
  { key: 'mine', label: 'Waiting on me', signedIn: true },
  { key: 'second', label: 'One approval from done' },
  { key: 'glossary', label: 'Glossary terms' },
  { key: 'mtp', label: 'MTPs' },
  { key: 'text', label: 'Text and titles' },
  { key: 'steering', label: 'Steering decides' },
  { key: 'co_editors', label: 'Co-editors decide' },
  { key: 'front', label: 'Front matter and Contents' },
  { key: 'refit', label: 'Needs a new place' },
];

export function parseFilter(raw: string | string[] | undefined | null): V11Filter {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return FILTERS.some((f) => f.key === v) ? (v as V11Filter) : 'all';
}

/**
 * What /steering opens on (owner, 22 Dec 2026): somebody who decides sees what is waiting on them; anyone else sees
 * everything open. ?show= always wins.
 */
export function openingFilter(todo: V11Todo | null, raw: string | string[] | undefined | null): V11Filter {
  if (raw) return parseFilter(raw);
  if (!todo) return 'all';
  const decides = todo.viewerIsSteering || todo.documents.some((d) => d.items.some((i) => i.viewerCanAct || i.viewerHasActed));
  return decides ? 'mine' : 'all';
}

/** Its passage was reworded by another accepted change, so accepting it as it stands would fail. */
export function needsRefit(item: Pick<V11Item, 'passageState'>): boolean {
  return item.passageState === 'changed';
}

/** One approval or vote away from being carried out. */
export function isOneFromDone(item: V11Item): boolean {
  if (item.decidedBy === 'steering') return item.steeringState === 'one';
  return item.coEditorApprovalsNeeded > 0 && item.coEditorApprovalsNeeded - item.coEditorApprovals === 1;
}

export function matchesFilter(doc: V11Doc, item: V11Item, filter: V11Filter): boolean {
  switch (filter) {
    case 'mine':
      return item.viewerCanAct;
    case 'second':
      return isOneFromDone(item);
    case 'glossary':
      return item.kind === 'glossary';
    case 'mtp':
      return item.kind === 'mtp';
    case 'text':
      return item.kind === 'text' || item.kind === 'title';
    case 'steering':
      return item.decidedBy === 'steering';
    case 'co_editors':
      return item.decidedBy === 'co_editors';
    case 'front':
      return doc.kind === 'front_matter';
    case 'refit':
      return needsRefit(item);
    default:
      return true;
  }
}

/** Documents with their matching items, documents with none dropped. Glossary terms sort after the other items. */
export function filterTodo(todo: V11Todo, filter: V11Filter): V11Doc[] {
  return todo.documents
    .map((doc) => {
      const items = doc.items.filter((i) => matchesFilter(doc, i, filter));
      // Text before glossary terms; within each, what is waiting on the reader, quickest to finish first.
      const rank = (i: V11Item) =>
        Number(i.kind === 'glossary') * 4 + (i.viewerHasActed ? 2 : i.viewerCanAct && isOneFromDone(i) ? 0 : 1);
      items.sort((a, b) => rank(a) - rank(b));
      return { ...doc, items };
    })
    .filter((doc) => doc.items.length > 0);
}

export function countFor(todo: V11Todo, filter: V11Filter): number {
  return todo.documents.reduce((n, d) => n + d.items.filter((i) => matchesFilter(d, i, filter)).length, 0);
}

export type V11FixSet = { doc: V11Doc; item: V11Item; edits: number; check: 'conflict' | 'style' };

/** The edit sets from the book-wide checks, shown and approved as one item. */
export type V11Fixes = {
  sets: V11FixSet[];
  /** The ones this person can still approve. */
  waiting: V11FixSet[];
  /** The ones this steering member declined on their own. Approving the item replaces those votes. */
  declined: V11FixSet[];
  edits: { conflict: number; style: number };
};

const BUNDLE_CHECK: Record<string, 'conflict' | 'style'> = { dedup_bundle: 'conflict', editorial_bundle: 'style' };

/**
 * One book-wide check files one edit set per chapter, because Gov Hub keeps a proposal inside one document. To the
 * people deciding, that is a single item (owner, 29 Dec 2026: "all create a new bundle"; 36 separate rows were not
 * that). Takes the sets out of the list and counts them as one. A lone set stays an ordinary row.
 */
export function splitFixes(todo: V11Todo): { todo: V11Todo; fixes: V11Fixes | null } {
  const sets = todo.documents.flatMap((doc) =>
    doc.items
      .filter((i) => BUNDLE_CHECK[i.patchMode] && !needsRefit(i))
      .map((item) => ({
        doc,
        item,
        edits: Number(/(\d+) (?:line )?edits?\b/.exec(item.proposedText)?.[1] || 1),
        check: BUNDLE_CHECK[item.patchMode],
      })),
  );
  if (sets.length < 2) return { todo, fixes: null };
  // Changes of substance first, so they are read first and go in before the punctuation.
  sets.sort((a, b) => Number(a.check === 'style') - Number(b.check === 'style'));
  const ids = new Set(sets.map((s) => s.item.id));
  const waiting = sets.filter((s) => s.item.viewerCanAct);
  const declined = sets.filter((s) => s.item.decidedBy === 'steering' && s.item.viewerDecision === 'decline');
  const sum = (check: string) => sets.reduce((n, s) => n + (s.check === check ? s.edits : 0), 0);
  const steering = sets.filter((s) => s.item.decidedBy === 'steering').length;
  const t = todo.totals;
  return {
    fixes: { sets, waiting, declined, edits: { conflict: sum('conflict'), style: sum('style') } },
    todo: {
      ...todo,
      documents: todo.documents.map((d) => {
        const items = d.items.filter((i) => !ids.has(i.id));
        return { ...d, items, open: items.length };
      }),
      totals: {
        ...t,
        open: t.open - sets.length + 1,
        kinds: { ...t.kinds, text: t.kinds.text - sets.length + 1 },
        steering: t.steering - steering,
        coEditors: t.coEditors - (sets.length - steering),
        viewerToAct: t.viewerToAct - waiting.length + (waiting.length ? 1 : 0),
      },
    },
  };
}

/** Whether the one book-wide item belongs under a filter. */
export function fixesMatch(fixes: V11Fixes | null, filter: V11Filter): boolean {
  if (!fixes) return false;
  if (filter === 'mine') return fixes.waiting.length > 0;
  if (filter === 'second') return fixes.sets.every((s) => isOneFromDone(s.item));
  return filter === 'all' || filter === 'text';
}

/** Where a person goes to decide an item: the steering page for steering items, the DP's Review tab otherwise. */
export function decideHref(doc: V11Doc, item: V11Item): string | null {
  if (item.decidedBy === 'steering') return `/steering/${doc.mlNumber}`;
  if (!doc.workgroupSlug) return null;
  return `/workgroups/${doc.workgroupSlug}?tab=${item.kind === 'glossary' ? 'glossary' : 'review'}&proposal=${encodeURIComponent(item.id)}`;
}

const stuck = (item: V11Item) => needsRefit(item) || Boolean(item.stuckReason);

/** Short progress text: "1 of 2 co-editor approvals", "1 of 2 steering votes", "Ready to carry out". */
export function progressText(item: V11Item): string {
  if (item.decidedBy === 'steering') {
    if (item.steeringState === 'ready') return stuck(item) ? 'Agreed, but it could not go in' : 'Agreed, being carried out';
    if (item.steeringState === 'split') return `${item.steeringVotes} steering votes, not yet in agreement`;
    return `${item.steeringVotes} of ${item.steeringVotesNeeded || 2} steering votes`;
  }
  return `${item.coEditorApprovals} of ${item.coEditorApprovalsNeeded || 2} co-editor approvals`;
}

/** Open items this person already decided on, with their documents. */
export function actedItems(todo: V11Todo): Array<{ doc: V11Doc; item: V11Item }> {
  return todo.documents.flatMap((doc) => doc.items.filter((i) => i.viewerHasActed).map((item) => ({ doc, item })));
}

const DID: Record<string, string> = {
  approve: 'You approved',
  accept: 'You voted to accept',
  accept_revised: 'You voted to accept with changes',
  decline: 'You declined',
  defer: 'You voted to defer',
  reword: 'You reworded it',
};

export function whatYouDid(decision: string | null, bySteering = false): string {
  if (decision === 'decline' && bySteering) return 'You voted to decline';
  return DID[decision || ''] || 'You acted on this';
}

export const FINISHED_LABEL: Record<string, string> = {
  accepted: 'approved, in the next draft',
  incorporated: 'approved, in the published text',
  declined: 'declined',
  considered: 'replaced by a new wording',
  withdrawn: 'withdrawn by its author',
  orphaned: 'closed, its passage is gone',
};

const more = (n: number) => `${n} more ${n === 1 ? 'approval' : 'approvals'}`;

/** What an item this person already acted on is waiting for. */
export function waitingOn(item: V11Item): string {
  if (item.decidedBy === 'steering') {
    if (item.steeringState === 'ready') {
      return stuck(item) ? 'agreed, but it could not go in because its passage has changed' : 'agreed, being carried out';
    }
    if (item.steeringState === 'split') return 'and the votes differ: a member can switch, or another member can settle it';
    return 'waiting for a second steering member';
  }
  return `waiting for ${more(Math.max(1, (item.coEditorApprovalsNeeded || 2) - item.coEditorApprovals))}`;
}

/** What this person's decision would do, said before they decide. */
export function yourCall(item: V11Item): string {
  if (item.decidedBy === 'steering') {
    if (votedOnEarlierWording(item)) return 'The wording has changed since you voted, so the new version needs your vote.';
    if (item.steeringState === 'split') return 'The votes differ, so your vote settles it.';
    if (item.steeringState === 'one') return 'One member has voted. If you agree, it is carried out.';
    return `No votes yet. ${item.steeringVotesNeeded || 2} members have to agree.`;
  }
  const left = (item.coEditorApprovalsNeeded || 2) - item.coEditorApprovals;
  const who = item.approvedBy.length ? item.approvedBy.join(' and ') : 'Somebody';
  if (!item.coEditorApprovals) return `Nobody has approved it yet. After you, it needs ${more(Math.max(0, left - 1))}.`;
  return left <= 1 ? `${who} already approved. Yours is the last approval it needs.` : `${who} already approved. After you, it needs ${more(left - 1)}.`;
}

/** Gov Hub's list sends at most this much of a text (services/dp_v11_steering.py SNIPPET_CHARS), on one line. */
const GOVHUB_CLIP = 600;
/** What a row shows before "Show more". */
export const ROW_CHARS = 240;

/** True when the list's copy of a text was cut short, so the rest has to be read from the proposal itself. */
export function isClipped(text: string): boolean {
  return text.length >= GOVHUB_CLIP - 1 && text.trimEnd().endsWith('…');
}

type Texts = Pick<V11Item, 'kind' | 'originalText' | 'proposedText'> & { rationale?: string };

/**
 * True when the list's copy is all there is. Glossary passages are one paragraph; any other text may have had its
 * paragraphs joined on the way, so it is read again before anybody relies on it.
 */
export function listHasWholeText(item: Texts): boolean {
  return item.kind === 'glossary' && !isClipped(item.proposedText) && !isClipped(item.originalText)
    && !(item.rationale || '').trimEnd().endsWith('…');
}

/** Whether "Show more" would add anything to the row: a longer text, or the wording it replaces. */
export function hasMore(item: Texts): boolean {
  if (item.kind !== 'glossary') return true;
  const isEdit = Boolean(item.proposedText.trim()) && !/^##\s/.test(item.originalText.trim());
  return isEdit || (item.proposedText || item.originalText).length > ROW_CHARS;
}

export type FullChange = { mode: 'replace' | 'insert_before' | 'insert_after' | 'glossary_add'; original: string; proposed: string };
export type FullText = { proposedText: string; rationale: string; changes: FullChange[] };

/** Label for the existing passage and for the new text, in plain words. */
export function changeLabels(c: FullChange): { was: string | null; now: string | null } {
  if (c.mode === 'glossary_add') return { was: null, now: 'New term' };
  if (c.mode === 'insert_after') return { was: 'Goes in after this passage', now: 'New text' };
  if (c.mode === 'insert_before') return { was: 'Goes in before this passage', now: 'New text' };
  return c.proposed.trim() ? { was: 'Now', now: 'Proposed' } : { was: 'Removes', now: null };
}

/** The full change from the list alone, for an item whose text is all there. */
export function fullTextFromList(item: Texts): FullText {
  const add = /^##\s/.test(item.originalText.trim());
  return {
    proposedText: item.proposedText,
    rationale: item.rationale || '',
    changes: [{ mode: add ? 'glossary_add' : 'replace', original: item.originalText, proposed: item.proposedText }],
  };
}

/** '1.2' -> '1.3'. */
export function versionAfter(current: string): string {
  const [major, minor] = current.split('.').map(Number);
  return `${major || 1}.${(minor || 0) + 1}`;
}

/** A version after `current`, written like 1.3 or 2.0 (Gov Hub checks it against the edition in progress). */
export function isLaterVersion(v: string, current = '1.1'): boolean {
  const m = /^(\d{1,2})\.(\d)$/.exec(String(v || '').trim());
  const [major, minor] = current.split('.').map(Number);
  return Boolean(m) && (Number(m![1]) > major || (Number(m![1]) === major && Number(m![2]) > minor));
}

/** The steps a steering member can take on an item, in the order they are shown. */
export type SteeringStep = 'accept' | 'edit' | 'decline' | 'refit' | 'comment' | 'hold';

export function steeringSteps(item: V11Item): SteeringStep[] {
  const steps: SteeringStep[] = [];
  const moved = needsRefit(item) && item.kind !== 'glossary';
  // Accepting a passage that has moved would fail, so fitting it to the new text comes first.
  if (moved) steps.push('refit');
  if (item.decidedBy === 'steering') {
    // After voting, the other decisions stay on offer, so a vote can be changed here (owner, 29 Dec 2026).
    const voted = item.viewerHasActed ? item.viewerDecision : null;
    // 'accept' is a vote for the newest wording, so whoever is already on it is not offered it again.
    const onIt = Boolean(item.currentWording && item.comments.some((c) => c.mine && sameWording(c.revisedText, item.currentWording?.text)));
    if (!moved && voted !== 'accept' && !onIt) steps.push('accept');
    if (!moved) steps.push('edit');
    if (voted !== 'decline') steps.push('decline');
  }
  if (item.viewerHasActed) steps.push('comment');
  steps.push('hold');
  return steps;
}
