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
export type V11Filter = 'all' | 'mine' | 'second' | 'glossary' | 'mtp' | 'text' | 'steering' | 'co_editors' | 'front';

export const KIND_LABEL: Record<V11Kind, string> = {
  glossary: 'Glossary term',
  mtp: 'MTP',
  title: 'Chapter title',
  text: 'Text change',
};

export type V11Item = {
  id: string;
  kind: V11Kind;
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
  frozen: boolean;
  freezeAt: string | null;
  votesNeeded: number;
  members: string[];
  source: string | null;
  viewerIsSteering: boolean;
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

function normalizeItem(raw: unknown): V11Item | null {
  const r = obj(raw);
  const id = str(r.id);
  if (!id) return null;
  return {
    id,
    kind: kindOf(r.kind),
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
    frozen: r.frozen === true,
    freezeAt: str(r.freeze_at) || null,
    votesNeeded: num(r.votes_needed) || 2,
    members: arr(r.members).map((m) => str(obj(m).name)).filter(Boolean),
    source: str(r.source) || null,
    viewerIsSteering: r.viewer_is_steering === true,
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
  { key: 'front', label: 'Front matter' },
];

export function parseFilter(raw: string | string[] | undefined | null): V11Filter {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return FILTERS.some((f) => f.key === v) ? (v as V11Filter) : 'all';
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
    default:
      return true;
  }
}

/** Documents with their matching items, documents with none dropped. Glossary terms sort after the other items. */
export function filterTodo(todo: V11Todo, filter: V11Filter): V11Doc[] {
  return todo.documents
    .map((doc) => {
      const items = doc.items.filter((i) => matchesFilter(doc, i, filter));
      items.sort((a, b) => Number(a.kind === 'glossary') - Number(b.kind === 'glossary'));
      return { ...doc, items };
    })
    .filter((doc) => doc.items.length > 0);
}

export function countFor(todo: V11Todo, filter: V11Filter): number {
  return todo.documents.reduce((n, d) => n + d.items.filter((i) => matchesFilter(d, i, filter)).length, 0);
}

/** Where a person goes to decide an item: the steering page for steering items, the DP's Review tab otherwise. */
export function decideHref(doc: V11Doc, item: V11Item): string | null {
  if (item.decidedBy === 'steering') return `/steering/${doc.mlNumber}`;
  if (!doc.workgroupSlug) return null;
  return `/workgroups/${doc.workgroupSlug}?tab=${item.kind === 'glossary' ? 'glossary' : 'review'}&proposal=${encodeURIComponent(item.id)}`;
}

/** Short progress text: "1 of 2 co-editor approvals", "1 of 2 steering votes", "Ready to carry out". */
export function progressText(item: V11Item): string {
  if (item.decidedBy === 'steering') {
    if (item.steeringState === 'ready') return 'Agreed, being carried out';
    if (item.steeringState === 'split') return `${item.steeringVotes} steering votes, not yet in agreement`;
    return `${item.steeringVotes} of ${item.steeringVotesNeeded || 2} steering votes`;
  }
  return `${item.coEditorApprovals} of ${item.coEditorApprovalsNeeded || 2} co-editor approvals`;
}
