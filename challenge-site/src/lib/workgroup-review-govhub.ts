import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import type { GovHubDraftProposal } from '@/lib/govhub';
import type {
  ReviewHistory,
  ReviewQuestion,
  ReviewSectionChange,
  ReviewWorkingRevision,
} from '@/lib/workgroup-review-types';

export function draftRefFromDocumentHref(href?: string | null): string | null {
  const raw = String(href || '').trim();
  if (!raw) return null;
  const match = raw.match(/\/doc\/draft\/([^/?#]+)/i);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function draftRefFromLabel(label?: string | null): string | null {
  const match = String(label || '').match(/\bML-Draft-\d+\b/i);
  return match ? match[0] : null;
}

export async function workgroupCanEdit(
  workgroupId: string,
  idToken: string | null | undefined,
): Promise<boolean> {
  if (!idToken) return false;
  try {
    const res = await fetch(
      `${GOVHUB_PUBLIC_BASE_URL}/api/workgroups/${encodeURIComponent(workgroupId)}/`,
      {
        headers: { Authorization: `Bearer ${idToken}`, Accept: 'application/json' },
        cache: 'no-store',
      },
    );
    if (!res.ok) return false;
    // can_review = coordinator or co-editor (Gov Hub); older Gov Hub builds only send can_edit.
    const data = (await res.json()) as { can_edit?: boolean; can_review?: boolean };
    return Boolean(data.can_review ?? data.can_edit);
  } catch {
    return false;
  }
}

/**
 * `light` skips Gov Hub's applicability check (1-5 s per document; rows then carry applicability null): for callers
 * that only count or match proposals. `status` keeps only those statuses. Older Gov Hubs ignore both.
 */
export async function fetchDraftProposalsFresh(
  draftRef: string,
  opts: { light?: boolean; status?: string } = {},
): Promise<GovHubDraftProposal[]> {
  const ref = String(draftRef || '').trim();
  if (!ref) return [];
  const q = new URLSearchParams();
  if (opts.light) q.set('light', '1');
  if (opts.status) q.set('status', opts.status);
  const qs = q.toString() ? `?${q}` : '';
  try {
    const res = await fetch(
      `${GOVHUB_PUBLIC_BASE_URL}/api/doc/draft/${encodeURIComponent(ref)}/proposals/${qs}`,
      { cache: 'no-store', headers: { Accept: 'application/json' } },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { proposals?: GovHubDraftProposal[] };
    return data.proposals || [];
  } catch {
    return [];
  }
}

type GovHubJson = Record<string, unknown>;

async function govHubAuthed(
  path: string,
  idToken: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; data: GovHubJson }> {
  const res = await fetch(`${GOVHUB_PUBLIC_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
      ...(init?.headers || {}),
    },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as GovHubJson;
  return { ok: res.ok, status: res.status, data };
}

export async function fetchWorkingRevision(
  draftRef: string,
  idToken: string,
): Promise<ReviewWorkingRevision> {
  const empty: ReviewWorkingRevision = {
    exists: false,
    revisionNumber: null,
    appliedCount: 0,
    unpublished: false,
    canPublish: false,
    publishBlockReason: 'No revision draft yet. Promote at least one proposal first. That does not publish.',
  };
  try {
    const result = await govHubAuthed(
      `/api/doc/draft/${encodeURIComponent(draftRef)}/working-revision/`,
      idToken,
    );
    if (result.status === 404) {
      return {
        ...empty,
        publishBlockReason:
          'Gov Hub has no working-revision publish API on this host yet.',
      };
    }
    if (!result.ok) {
      return {
        ...empty,
        publishBlockReason:
          String(result.data.error || `Working revision ${result.status}`),
      };
    }
    const working = (result.data.working_revision || null) as {
      revision_number?: string;
      applied_proposal_count?: number;
      unpublished?: boolean;
    } | null;
    const applied = Number(working?.applied_proposal_count || 0);
    const exists = Boolean(result.data.exists && working);
    return {
      exists,
      revisionNumber: working?.revision_number || null,
      appliedCount: applied,
      unpublished: Boolean(working?.unpublished),
      canPublish: exists && applied > 0,
      publishBlockReason:
        exists && applied > 0
          ? null
          : 'Publish is a later step. Promote at least one proposal into the revision draft first.',
    };
  } catch (error) {
    return {
      ...empty,
      publishBlockReason: error instanceof Error ? error.message : 'Working revision unavailable',
    };
  }
}

export async function acceptGovHubProposal(
  draftRef: string,
  proposalId: string,
  idToken: string,
  note?: string,
): Promise<{ ok: boolean; status: number; error?: string; data: GovHubJson }> {
  const result = await govHubAuthed(
    `/api/doc/draft/${encodeURIComponent(draftRef)}/proposals/${encodeURIComponent(proposalId)}/accept/`,
    idToken,
    { method: 'POST', body: JSON.stringify(note ? { note } : {}) },
  );
  return {
    ok: result.ok,
    status: result.status,
    error: result.ok ? undefined : String(result.data.error || `Accept failed (${result.status})`),
    data: result.data,
  };
}

export async function declineGovHubProposal(
  draftRef: string,
  proposalId: string,
  idToken: string,
  note?: string,
): Promise<{ ok: boolean; status: number; error?: string; data: GovHubJson }> {
  const result = await govHubAuthed(
    `/api/doc/draft/${encodeURIComponent(draftRef)}/proposals/${encodeURIComponent(proposalId)}/decline/`,
    idToken,
    { method: 'POST', body: JSON.stringify(note ? { note } : {}) },
  );
  return {
    ok: result.ok,
    status: result.status,
    error: result.ok ? undefined : String(result.data.error || `Decline failed (${result.status})`),
    data: result.data,
  };
}

/** The author takes back their own pending proposal (Gov Hub checks authorship). */
export async function withdrawGovHubProposal(
  draftRef: string,
  proposalId: string,
  idToken: string,
  note?: string,
): Promise<{ ok: boolean; status: number; error?: string; data: GovHubJson }> {
  const result = await govHubAuthed(
    `/api/doc/draft/${encodeURIComponent(draftRef)}/proposals/${encodeURIComponent(proposalId)}/withdraw/`,
    idToken,
    { method: 'POST', body: JSON.stringify(note ? { note } : {}) },
  );
  return {
    ok: result.ok,
    status: result.status,
    error: result.ok ? undefined : String(result.data.error || `Withdraw failed (${result.status})`),
    data: result.data,
  };
}

export async function publishWorkingRevision(
  draftRef: string,
  idToken: string,
  whatChanged?: string,
): Promise<{ ok: boolean; status: number; error?: string; data: GovHubJson }> {
  const result = await govHubAuthed(
    `/api/doc/draft/${encodeURIComponent(draftRef)}/working-revision/publish/`,
    idToken,
    {
      method: 'POST',
      body: JSON.stringify(whatChanged ? { what_changed: whatChanged } : {}),
    },
  );
  return {
    ok: result.ok,
    status: result.status,
    error: result.ok ? undefined : String(result.data.error || `Publish failed (${result.status})`),
    data: result.data,
  };
}


/** The viewer's co-editor standing on a DP workgroup (Gov Hub co-editors list). */
export type ViewerCoEditor = {
  /** Viewer may decide this DP's proposals now: a co-editor, or after the editorial freeze a steering member. */
  isCoEditor: boolean;
  govhubUserId: string | null;
  /** Approvals a proposal needs now: every co-editor seat, or one steering approval after the freeze. */
  seatsTotal: number;
  editorialFreeze: boolean;
  isSteering: boolean;
  canSignoffTitles: boolean;
};

const NO_VIEWER: ViewerCoEditor = {
  isCoEditor: false,
  govhubUserId: null,
  seatsTotal: 2,
  editorialFreeze: false,
  isSteering: false,
  canSignoffTitles: false,
};

export async function fetchViewerCoEditor(workgroupId: string, idToken: string): Promise<ViewerCoEditor> {
  try {
    const res = await fetch(
      `${GOVHUB_PUBLIC_BASE_URL}/api/workgroups/${encodeURIComponent(workgroupId)}/co-editors/`,
      { cache: 'no-store', headers: { Accept: 'application/json', ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}) } },
    );
    if (!res.ok) return NO_VIEWER;
    const data = (await res.json()) as {
      viewer_is_co_editor?: boolean;
      viewer_can_decide?: boolean;
      viewer_is_steering?: boolean;
      viewer_can_signoff_titles?: boolean;
      editorial_freeze?: boolean;
      viewer_user_id?: string | null;
      seats_total?: number;
      approvals_needed?: number;
    };
    return {
      // Gov Hub decides who acts now (co-editors, or the steering committee after the freeze);
      // older Gov Hub builds only send viewer_is_co_editor.
      isCoEditor: Boolean(data.viewer_can_decide ?? data.viewer_is_co_editor),
      govhubUserId: data.viewer_user_id || null,
      seatsTotal: Number(data.approvals_needed ?? data.seats_total) || 2,
      editorialFreeze: Boolean(data.editorial_freeze),
      isSteering: Boolean(data.viewer_is_steering),
      canSignoffTitles: Boolean(data.viewer_can_signoff_titles),
    };
  } catch {
    return NO_VIEWER;
  }
}

export async function fetchWorkgroupSummary(workgroupId: string, idToken?: string | null) {
  const headers: HeadersInit = { Accept: 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  const res = await fetch(
    `${GOVHUB_PUBLIC_BASE_URL}/api/workgroups/${encodeURIComponent(workgroupId)}/`,
    { cache: 'no-store', headers },
  );
  if (!res.ok) return null;
  return (await res.json()) as {
    id?: string;
    name?: string;
    slug?: string;
    document_href?: string | null;
    document_label?: string | null;
    can_edit?: boolean;
  };
}

/** The Gov Hub draft a DP workgroup edits (from its document link or ML-Draft label). */
export async function draftRefForWorkgroup(workgroupId: string, idToken?: string | null): Promise<string | null> {
  const headers: HeadersInit = { Accept: 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  const res = await fetch(`${GOVHUB_PUBLIC_BASE_URL}/api/workgroups/${encodeURIComponent(workgroupId)}/`, {
    cache: 'no-store',
    headers,
  });
  const wg = (await res.json().catch(() => ({}))) as { document_href?: string; document_label?: string };
  return draftRefFromDocumentHref(wg.document_href) || draftRefFromLabel(wg.document_label);
}

export type ReviseProposalInput = {
  proposedText: string;
  /** The passage the revised text replaces or goes next to; omit to keep the original's. */
  originalText?: string;
  /** replace | insert (above) | insert_after (below); omit to keep the original's. */
  patchMode?: 'replace' | 'insert' | 'insert_after';
  note: string;
};

/** A co-editor's revision: Gov Hub files a new version (with their approval) and closes the original. */
export async function reviseGovHubProposal(
  draftRef: string,
  proposalId: string,
  idToken: string,
  input: ReviseProposalInput,
): Promise<{ ok: boolean; status: number; error?: string; data: GovHubJson }> {
  const body: Record<string, string> = { proposed_text: input.proposedText, note: input.note };
  if (input.originalText) body.original_text = input.originalText;
  if (input.patchMode) body.patch_mode = input.patchMode;
  const result = await govHubAuthed(
    `/api/doc/draft/${encodeURIComponent(draftRef)}/proposals/${encodeURIComponent(proposalId)}/revise/`,
    idToken,
    { method: 'POST', body: JSON.stringify(body) },
  );
  return {
    ok: result.ok,
    status: result.status,
    error: result.ok ? undefined : String(result.data.error || `Revise failed (${result.status})`),
    data: result.data,
  };
}

/** Move a proposal to another chapter: Gov Hub files the text there, credited to the same author, and closes this one. */
export async function moveGovHubProposal(
  draftRef: string,
  proposalId: string,
  idToken: string,
  input: ReviseProposalInput & { target: string },
): Promise<{ ok: boolean; status: number; error?: string; data: GovHubJson }> {
  const result = await govHubAuthed(
    `/api/doc/draft/${encodeURIComponent(draftRef)}/proposals/${encodeURIComponent(proposalId)}/move/`,
    idToken,
    {
      method: 'POST',
      body: JSON.stringify({
        target: input.target,
        original_text: input.originalText,
        proposed_text: input.proposedText,
        patch_mode: input.patchMode || 'insert_after',
        note: input.note,
      }),
    },
  );
  return {
    ok: result.ok,
    status: result.status,
    error: result.ok ? undefined : String(result.data.error || `Move failed (${result.status})`),
    data: result.data,
  };
}

export type SplitPartInput = {
  /** The passage this part replaces or goes next to. */
  originalText: string;
  proposedText: string;
  patchMode: 'replace' | 'insert' | 'insert_after';
};

/** A co-editor splits one proposal into several with their own anchors (Gov Hub files each, with their approval). */
export async function splitGovHubProposal(
  draftRef: string,
  proposalId: string,
  idToken: string,
  parts: SplitPartInput[],
  note: string,
): Promise<{ ok: boolean; status: number; error?: string; data: GovHubJson }> {
  const result = await govHubAuthed(
    `/api/doc/draft/${encodeURIComponent(draftRef)}/proposals/${encodeURIComponent(proposalId)}/split/`,
    idToken,
    {
      method: 'POST',
      body: JSON.stringify({
        note,
        parts: parts.map((p) => ({ original_text: p.originalText, proposed_text: p.proposedText, patch_mode: p.patchMode })),
      }),
    },
  );
  return {
    ok: result.ok,
    status: result.status,
    error: result.ok ? undefined : String(result.data.error || `Split failed (${result.status})`),
    data: result.data,
  };
}

/** The chapter's Markdown blocks, for choosing where a revised proposal goes. */
export async function fetchChapterPassages(draftRef: string): Promise<string[]> {
  const res = await fetch(
    `${GOVHUB_PUBLIC_BASE_URL}/api/doc/draft/${encodeURIComponent(draftRef)}/chapter-passages/`,
    { cache: 'no-store', headers: { Accept: 'application/json' } },
  );
  if (!res.ok) throw new Error(`Chapter passages unavailable (${res.status})`);
  const data = (await res.json().catch(() => ({}))) as { passages?: unknown };
  return Array.isArray(data.passages) ? data.passages.filter((p): p is string => typeof p === 'string') : [];
}

/** The working revision's full text (members may read it; Gov Hub checks). Null when there is none. */
export async function fetchWorkingRevisionBody(
  draftRef: string,
  idToken: string,
): Promise<{ body: string; revisionNumber: string | null } | null> {
  const result = await govHubAuthed(`/api/doc/draft/${encodeURIComponent(draftRef)}/working-revision/`, idToken);
  if (!result.ok) throw new Error(String(result.data.error || `Working revision unavailable (${result.status})`));
  const working = result.data.working_revision as { body?: string; revision_number?: string } | null;
  if (!result.data.exists || !working) return null;
  return { body: String(working.body || ''), revisionNumber: working.revision_number || null };
}

/** A publisher's last edits to the working revision (Gov Hub applies those found exactly once). */
export async function applyWorkingRevisionEdits(
  draftRef: string,
  idToken: string,
  edits: Array<{ original_text: string; proposed_text: string; note: string }>,
  source: string,
): Promise<{ ok: boolean; status: number; error?: string; applied: number[]; skipped: Array<{ index: number; reason: string }> }> {
  const result = await govHubAuthed(
    `/api/doc/draft/${encodeURIComponent(draftRef)}/working-revision/edits/`,
    idToken,
    { method: 'POST', body: JSON.stringify({ edits, source }) },
  );
  return {
    ok: result.ok,
    status: result.status,
    error: result.ok ? undefined : String(result.data.error || `Edit failed (${result.status})`),
    applied: ((result.data.applied as Array<{ index: number }>) || []).map((a) => a.index),
    skipped: (result.data.skipped as Array<{ index: number; reason: string }>) || [],
  };
}

/** Email the working revision (Gov Hub sends; see services/working_revision_email.py). */
export async function emailWorkingRevision(
  draftRef: string,
  idToken: string,
  input: { audience: 'me' | 'external' | 'workgroup'; emails?: string[]; message?: string },
): Promise<{ ok: boolean; status: number; error?: string; sent: number; failed: number }> {
  const result = await govHubAuthed(
    `/api/doc/draft/${encodeURIComponent(draftRef)}/working-revision/email/`,
    idToken,
    { method: 'POST', body: JSON.stringify(input) },
  );
  return {
    ok: result.ok,
    status: result.status,
    error: result.ok ? undefined : String(result.data.error || `Email failed (${result.status})`),
    sent: Number(result.data.sent || 0),
    failed: Number(result.data.failed || 0),
  };
}

const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const rows = (v: unknown): GovHubJson[] =>
  Array.isArray(v) ? v.filter((x): x is GovHubJson => Boolean(x) && typeof x === 'object') : [];

/**
 * Which proposals had their section change after an approval, and which have unanswered questions. null when Gov Hub
 * is slow or older than this endpoint: the tab then simply shows neither.
 */
export async function fetchProposalChanges(
  draftRef: string,
): Promise<{ changes: Map<string, ReviewSectionChange>; openQuestions: Map<string, number> } | null> {
  try {
    const res = await fetch(`${GOVHUB_PUBLIC_BASE_URL}/api/doc/draft/${encodeURIComponent(draftRef)}/proposals/changes/`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      changes?: Record<string, { changed_after?: string[]; missing?: boolean }>;
      open_questions?: Record<string, number>;
    };
    return {
      changes: new Map(
        Object.entries(data.changes || {}).map(([id, c]) => [
          id,
          { changedAfter: c.changed_after || [], missing: Boolean(c.missing) },
        ]),
      ),
      openQuestions: new Map(Object.entries(data.open_questions || {})),
    };
  } catch {
    return null;
  }
}

function normalizeQuestion(q: GovHubJson): ReviewQuestion {
  return {
    id: String(q.id || ''),
    userName: strOrNull(q.user_name) || 'A member',
    text: String(q.text || ''),
    createdAt: strOrNull(q.created_at),
    answer: strOrNull(q.answer),
    answeredBy: strOrNull(q.answered_by),
    answeredAt: strOrNull(q.answered_at),
  };
}

/** One proposal's versions, approvals (the section then and now), earlier wordings and questions. */
export async function fetchProposalHistory(draftRef: string, proposalId: string): Promise<ReviewHistory | null> {
  const res = await fetch(
    `${GOVHUB_PUBLIC_BASE_URL}/api/doc/draft/${encodeURIComponent(draftRef)}/proposals/${encodeURIComponent(proposalId)}/history/`,
    { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(20_000) },
  );
  if (!res.ok) return null;
  const data = (await res.json()) as GovHubJson;
  return {
    writtenAgainst: strOrNull(data.written_against),
    currentVersion: strOrNull(data.current_version),
    approvals: rows(data.approvals).map((a) => ({
      userName: strOrNull(a.user_name) || 'A co-editor',
      createdAt: strOrNull(a.created_at),
      version: strOrNull(a.version),
      basis: a.basis === 'saved' ? 'saved' : 'approval_date',
      state: (['same', 'changed', 'missing', 'not_compared'] as const).find((s) => s === a.state) || 'unknown',
      sectionHeading: strOrNull(a.section_heading),
      diff: rows(a.diff).map((d) => ({
        op: d.op === 'del' || d.op === 'ins' ? d.op : 'same',
        text: String(d.text || ''),
      })),
    })),
    earlierWordings: rows(data.earlier_wordings).map((w) => ({
      id: String(w.id || ''),
      proposedText: String(w.proposed_text || ''),
      rewordedBy: strOrNull(w.reworded_by),
      rewordedAt: strOrNull(w.reworded_at),
      note: strOrNull(w.note),
    })),
    questions: rows(data.questions).map(normalizeQuestion),
  };
}

/** Ask a question about a decision, or (with questionId) answer one. Gov Hub checks who may. */
export async function postProposalQuestion(
  draftRef: string,
  proposalId: string,
  idToken: string,
  text: string,
  questionId?: string,
): Promise<{ ok: boolean; status: number; error?: string; question: ReviewQuestion | null }> {
  const base = `/api/doc/draft/${encodeURIComponent(draftRef)}/proposals/${encodeURIComponent(proposalId)}/questions/`;
  const result = await govHubAuthed(questionId ? `${base}${encodeURIComponent(questionId)}/answer/` : base, idToken, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
  return {
    ok: result.ok,
    status: result.status,
    error: result.ok ? undefined : String(result.data.error || `Could not save it (${result.status})`),
    question: result.ok && result.data.question ? normalizeQuestion(result.data.question as GovHubJson) : null,
  };
}
