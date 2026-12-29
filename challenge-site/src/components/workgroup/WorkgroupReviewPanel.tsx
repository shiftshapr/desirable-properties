'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DiscussPatchLink from '@/components/DiscussPatchLink';
import { useAuth } from '@/lib/auth-context';
import ActivityPatchPreview from '@/components/workgroup/ActivityPatchPreview';
import ReviewCommentsSection from '@/components/workgroup/ReviewCommentsSection';
import PrepublishCheck from '@/components/workgroup/PrepublishCheck';
import ReviewAskDeepi from '@/components/workgroup/ReviewAskDeepi';
import AnchorSuggestion from '@/components/workgroup/AnchorSuggestion';
import { InlineMarkdown, PassageMarkdown } from '@/components/BookMarkdown';
import { plainSnippet } from '@/lib/note-markdown';
import ReviewReviseForm from '@/components/workgroup/ReviewReviseForm';
import { isMtpItem } from '@/lib/dp-mtp';
import ReviewMoreInfo from '@/components/workgroup/ReviewMoreInfo';
import UserDateTime from '@/components/UserDateTime';
import SectionLabel from '@/components/workgroup/SectionLabel';
import WorkingRevisionEmail from '@/components/workgroup/WorkingRevisionEmail';
import type {
  ReviewQueueItem,
  ReviewQueueResponse,
  ReviewStyleCheck,
  ReviewVote,
} from '@/lib/workgroup-review-types';
import {
  changedNotice,
  decidesItem,
  groupReview,
  reviewHeadline,
  waitingFor,
  whatYouDid,
  yourCall,
  type ReviewGroup,
  type ReviewViewer,
} from '@/lib/workgroup-review-focus';
import { STYLE_GUIDE, STYLE_GUIDE_VERSION } from '@/data/dp-style-guide';
import { VERSION_MARKER_LABEL, versionMarkerLabel } from '@/lib/dp-v11';
import { DEFER_LABEL, VERSION_IN_REVIEW } from '@/lib/version-in-review';
import { padHref } from '@/lib/pads/proposal-pad-core';

type Props = {
  workgroupId: string;
  workgroupSlug: string;
  dpId: string | null;
  canEdit: boolean;
  isMember: boolean;
  signedIn: boolean;
  /** 'mtp': only this chapter's MTP proposals, without the chapter-wide header and publish tools. */
  only?: 'mtp';
  /** A link to one proposal (?proposal=): open it and scroll to it. */
  focusProposalId?: string | null;
};

/** Sign in again and come back to this tab. */
function signInAgain() {
  const here = window.location.pathname + window.location.search + window.location.hash;
  window.location.assign(`/login?next=${encodeURIComponent(here)}`);
}

export default function WorkgroupReviewPanel({
  workgroupId,
  workgroupSlug,
  dpId,
  canEdit,
  isMember,
  signedIn,
  only,
  focusProposalId = null,
}: Props) {
  const [data, setData] = useState<ReviewQueueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [commentByKey, setCommentByKey] = useState<Record<string, string>>({});
  /** Co-editor decision note per item: optional to approve, required to decline. */
  const [noteByKey, setNoteByKey] = useState<Record<string, string>>({});
  const [whatChanged, setWhatChanged] = useState('');
  /** The pre-publish check has read the current working revision (required to publish when Claude is on). */
  const [checkCurrent, setCheckCurrent] = useState(false);
  /** The item whose Revise form is open (co-editors only). */
  const [revisingKey, setRevisingKey] = useState<string | null>(null);
  /** Set when Revise was opened from Claude's anchor flag, so the form starts at the suggested passage. */
  const [moveKey, setMoveKey] = useState<string | null>(null);
  /** Bumped on each Move click, so a second click on the same proposal scrolls again. */
  const [moveTick, setMoveTick] = useState(0);
  useEffect(() => {
    if (!moveKey) return;
    // The Revise form opens below Approve/Decline, off screen from the flag: bring it into view.
    const frame = requestAnimationFrame(() => {
      document.getElementById(`revise-${moveKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [moveKey, moveTick]);
  /** Everything but what needs this person starts closed; these are the ones they opened. */
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
  const toggleExpanded = (key: string) =>
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const [notice, setNotice] = useState<string | null>(null);
  /** null: closed unless a link points at a finished proposal. */
  const [finishedOpen, setFinishedOpen] = useState<boolean | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  /** Result of the last Approve/Decline on an item, shown next to it. */
  const [resultByKey, setResultByKey] = useState<Record<string, { ok: boolean; text: string }>>({});
  /** Style checks fetched this session, keyed by item; 'pending' while running, string on error. */
  const [styleByKey, setStyleByKey] = useState<Record<string, ReviewStyleCheck | 'pending' | { error: string }>>({});

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/workgroups/${encodeURIComponent(workgroupId)}/review`, {
        cache: 'no-store',
      });
      const body = (await res.json()) as ReviewQueueResponse & { error?: string };
      if (!res.ok) throw new Error(body.error || `Review ${res.status}`);
      setData(body);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The proposals could not be loaded');
    } finally {
      setLoading(false);
    }
  }, [workgroupId]);

  // Reload when the sign-in settles or changes: a load made while the session was still being
  // refreshed comes back anonymous, which hides Approve and Decline from co-editors.
  const { user, checked } = useAuth();
  useEffect(() => {
    void reload();
  }, [reload, user?.id, checked]);

  // Style checks run on the server; while some are still queued, reload a few times to show them.
  const pollsLeft = useRef(6);
  useEffect(() => {
    if (!data?.styleCheckEnabled) return;
    const waiting = data.items.some((i) => i.styleCheckable && !i.styleCheck && !i.styleCheckError);
    if (!waiting || pollsLeft.current <= 0) return;
    const timer = setTimeout(() => {
      pollsLeft.current -= 1;
      void reload();
    }, 20_000);
    return () => clearTimeout(timer);
  }, [data, reload]);

  async function runStyleCheckFor(itemKey: string, isCancelled: () => boolean = () => false) {
    setStyleByKey((prev) => ({ ...prev, [itemKey]: 'pending' }));
    try {
      const res = await fetch(`/api/workgroups/${encodeURIComponent(workgroupId)}/review/style-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemKey }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        check?: { id: string; createdAt: string; model: string | null; helpful: boolean | null; result: Omit<ReviewStyleCheck, 'id' | 'createdAt' | 'model' | 'helpful'> };
      };
      if (isCancelled()) return;
      if (!res.ok || !body.check?.result) throw new Error(body.error || 'Style check failed');
      const { id, createdAt, model, helpful, result } = body.check;
      setStyleByKey((prev) => ({ ...prev, [itemKey]: { id, createdAt, model, helpful, ...result } }));
    } catch (err) {
      if (!isCancelled()) {
        setStyleByKey((prev) => ({ ...prev, [itemKey]: { error: err instanceof Error ? err.message : 'Style check failed' } }));
      }
    }
  }

  async function rateStyle(itemKey: string, check: ReviewStyleCheck, helpful: boolean) {
    setStyleByKey((prev) => ({ ...prev, [itemKey]: { ...check, helpful } }));
    await fetch(`/api/workgroups/${encodeURIComponent(workgroupId)}/review/style-check/rate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checkId: check.id, helpful }),
    }).catch(() => undefined);
  }

  async function submitEval(item: ReviewQueueItem, vote: ReviewVote) {
    setBusyKey(item.key);
    setNotice(null);
    try {
      const res = await fetch(`/api/workgroups/${encodeURIComponent(workgroupId)}/review/eval`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemKey: item.key,
          vote,
          comment: commentByKey[item.key] || '',
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not save evaluation');
      await reload();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not save evaluation');
    } finally {
      setBusyKey(null);
    }
  }

  async function pick(item: ReviewQueueItem, action: 'promote' | 'drop') {
    if (!item.govhubProposalId) return;
    const note = (noteByKey[item.key] || '').trim();
    if (action === 'drop' && !note) return;
    setBusyKey(`${action}:${item.key}`);
    setNotice(null);
    setResultByKey((prev) => ({ ...prev, [item.key]: { ok: true, text: '' } }));
    try {
      const res = await fetch(`/api/workgroups/${encodeURIComponent(workgroupId)}/review/pick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          govhubProposalId: item.govhubProposalId,
          itemKey: item.key,
          note,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string; code?: string; workingRevision?: unknown };
      if (body.code === 'sign_in_again') {
        setData((prev) => (prev ? { ...prev, signInStale: true } : prev));
      }
      if (!res.ok) throw new Error(body.error || 'Gov Hub update failed');
      const text = steeringVotes
        ? String(body.message || 'Your vote is recorded.')
        : action === 'drop'
          ? 'Declined. The author can read your reason.'
          : body.workingRevision
            ? 'Approved. It is now in the next draft, which is not live yet.'
            : 'Approved. It goes into the next draft once the others it needs have approved too.';
      setNoteByKey((prev) => ({ ...prev, [item.key]: '' }));
      await reload();
      // The item has just folded away: say what happened at the top, where the next one now is.
      setNotice(text);
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Gov Hub update failed';
      setResultByKey((prev) => ({ ...prev, [item.key]: { ok: false, text } }));
    } finally {
      setBusyKey(null);
    }
  }

  /** A co-editor keeps the proposal where it is: Claude's anchor flag is dismissed. */
  async function keepAnchor(item: ReviewQueueItem) {
    setBusyKey(item.key);
    try {
      const res = await fetch(`/api/workgroups/${encodeURIComponent(workgroupId)}/review/anchor-dismiss`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ govhubProposalId: item.govhubProposalId }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || `Failed (${res.status})`);
      await reload();
    } catch (err) {
      setResultByKey((m) => ({ ...m, [item.key]: { ok: false, text: err instanceof Error ? err.message : 'Failed' } }));
    } finally {
      setBusyKey(null);
    }
  }

  async function withdraw(item: ReviewQueueItem) {
    if (!item.govhubProposalId) return;
    const note = (noteByKey[`withdraw:${item.key}`] || '').trim();
    setBusyKey(`withdraw:${item.key}`);
    setNotice(null);
    try {
      const res = await fetch(`/api/workgroups/${encodeURIComponent(workgroupId)}/review/withdraw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ govhubProposalId: item.govhubProposalId, note }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) throw new Error(body.error || 'Gov Hub update failed');
      setNotice(String(body.message || 'Proposal withdrawn.'));
      await reload();
    } catch (err) {
      setNotice(`Withdraw failed: ${err instanceof Error ? err.message : 'Gov Hub update failed'}`);
    } finally {
      setBusyKey(null);
    }
  }

  async function publish(skipCheck = false) {
    setBusyKey('publish');
    setNotice(null);
    try {
      const res = await fetch(`/api/workgroups/${encodeURIComponent(workgroupId)}/review/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ whatChanged, skipCheck }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) throw new Error(body.error || 'Publish failed');
      setNotice(String(body.message || 'Revision is now live'));
      setWhatChanged('');
      await reload();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Publish failed');
    } finally {
      setBusyKey(null);
    }
  }

  const allItems = useMemo(() => data?.items || [], [data]);
  const items =
    only === 'mtp'
      ? allItems.filter((i) => isMtpItem(i))
      : allItems.filter((i) => i.patchMode !== 'glossary');
  // A link to one proposal (?proposal=, from the steering page and the pads) opens it and scrolls to it, once.
  const focusKey = allItems.find((i) => i.govhubProposalId && i.govhubProposalId === focusProposalId)?.key || null;
  const focused = useRef(false);
  useEffect(() => {
    if (!focusKey || focused.current) return;
    focused.current = true;
    setExpandedKeys((prev) => new Set(prev).add(focusKey));
    requestAnimationFrame(() => {
      document.getElementById(`review-item-${focusKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [focusKey]);
  const working = data?.workingRevision;
  /** After the freeze, a steering member's Approve and Decline record steering votes (two of three agree). */
  const steeringVotes = Boolean(data?.editorialFreeze && data.isSteering);
  const viewer: ReviewViewer = {
    decides: Boolean(data?.isCoEditor),
    isSteering: Boolean(data?.isSteering),
    steeringVotes,
    frozen: Boolean(data?.editorialFreeze),
    canSignoffTitles: Boolean(data?.canSignoffTitles),
    isMember: Boolean(signedIn && isMember),
    govhubUserId: data?.viewerGovhubUserId || null,
    approvalsNeeded: data?.approvalsNeeded || 2,
  };
  const groups = groupReview(items, viewer);
  // Glossary terms are many small proposals; they are decided on the Glossary tab, not here.
  const glossary = groupReview(allItems.filter((i) => i.patchMode === 'glossary'), viewer);
  /** Something on this tab still waits for a steering decision. */
  const freezeOpen = items.some((i) => i.status === 'pending');
  const hasComposedDraft = Boolean(working?.exists && (working?.appliedCount || 0) > 0);

  const renderItem = (item: ReviewQueueItem, group: ReviewGroup) => {
    const declined = isClosed(item);
    /** Closed to one line until opened: everything except what this person still has to look at. */
    const folds = group !== 'needs' && group !== 'open';
    const open = !folds || expandedKeys.has(item.key);
    const decides = decidesItem(item, viewer);
    const mine = whatYouDid(item, viewer);
    const changed = changedNotice(item);
    const memberViews = (
      <>
      {item.evals.comments.length ? (
        <ul className="mt-3 space-y-1 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm text-slate-400">
          {item.evals.comments.map((row) => (
            <li key={`${row.userId}-${row.updatedAt}`}>
              <span className="text-slate-200">{row.userName}</span> ({row.vote}): {row.comment}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-slate-500">No member comments yet.</p>
      )}

      {signedIn && isMember ? (
        <div className="mt-4 space-y-2">
          <textarea
            value={commentByKey[item.key] || ''}
            onChange={(event) =>
              setCommentByKey((prev) => ({ ...prev, [item.key]: event.target.value }))
            }
            rows={2}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            placeholder="Optional member comment (workgroup only)"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyKey === item.key}
              onClick={() => void submitEval(item, 'yes')}
              className={`rounded-lg border px-3 py-1.5 text-sm ${
                item.evals.mine === 'yes'
                  ? 'border-emerald-600 bg-emerald-950/40 text-emerald-100'
                  : 'border-slate-700 text-slate-200 hover:border-emerald-700'
              }`}
            >
              Support
            </button>
            <button
              type="button"
              disabled={busyKey === item.key}
              onClick={() => void submitEval(item, 'no')}
              className={`rounded-lg border px-3 py-1.5 text-sm ${
                item.evals.mine === 'no'
                  ? 'border-rose-600 bg-rose-950/40 text-rose-100'
                  : 'border-slate-700 text-slate-200 hover:border-rose-700'
              }`}
            >
              Don&apos;t support
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-500">
          Join this workgroup to say whether you support this. Only the workgroup sees it.
        </p>
      )}
      </>
    );
    return (
    <li
      key={item.key}
      id={`review-item-${item.key}`}
      className={`scroll-mt-24 rounded-xl border ${
        item.key === focusKey ? 'border-cyan-600' : 'border-slate-800'
      } ${folds ? 'bg-slate-950/20 px-4 py-3' : 'bg-slate-950/40 p-4'}`}
    >
      {folds ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => toggleExpanded(item.key)}
          className="flex w-full items-start gap-2 text-left"
        >
          <span
            aria-hidden
            className={`mt-0.5 inline-block text-slate-400 transition-transform ${open ? 'rotate-90' : ''}`}
          >
            ›
          </span>
          <span className="min-w-0 flex-1 text-sm">
            <span className={isDeclined(item) ? 'text-rose-200' : group === 'acted' ? 'text-emerald-200' : 'text-slate-300'}>
              {group === 'acted' && mine ? (
                <>
                  {mine.text}
                  {mine.at ? <> on <UserDateTime value={mine.at} mode="date" /></> : null}
                </>
              ) : (
                rowStatus(item)
              )}
            </span>
            {group === 'acted' ? <span className="text-slate-300"> · waiting for {waitingFor(item, viewer)}</span> : null}
            {group === 'finished' && mine ? <span className="text-slate-400"> · {mine.text.toLowerCase()}</span> : null}
            <span className="text-slate-400"> · by {item.authorName}</span>
            {!open ? (
              <span className="mt-1 block truncate text-slate-400">
                {item.decision?.note ? `Reason: ${item.decision.note}` : snippet(item.insertText ?? item.proposedText)}
              </span>
            ) : null}
            {changed ? <span className="mt-1 block text-amber-200">{changed}</span> : null}
          </span>
        </button>
      ) : null}
      {open ? (
      <>
      {group === 'needs' ? (
        <p className="mb-3 rounded-lg border border-cyan-800/60 bg-cyan-950/30 px-3 py-2 text-sm text-cyan-50">
          <span className="font-semibold">Your call:</span> {yourCall(item, viewer)}
        </p>
      ) : null}
      <div className={`flex flex-wrap items-center gap-2 text-xs uppercase tracking-wide ${folds ? 'mt-3' : ''}`}>
        {item.sources.includes('canopi') ? (
          <span className="rounded border border-slate-700 px-1.5 py-0.5 text-slate-300">From book Discuss</span>
        ) : null}
        <span className="rounded border border-cyan-800/60 px-1.5 py-0.5 text-cyan-200">
          {kindLabel(item)}
        </span>
        {item.versionMarker === 'reopened_v11' ? (
          <span
            className="rounded border border-sky-700/70 px-1.5 py-0.5 text-sky-200"
            title="Carried to Version 1.1 by the steering committee on 11 to 12 Nov 2026; co-editors decide it now."
          >
            {VERSION_MARKER_LABEL.reopened_v11}
          </span>
        ) : null}
        {item.conflictCount > 1 ? (
          <span className="rounded border border-amber-800/60 px-1.5 py-0.5 text-amber-200">
            1 of {item.conflictCount} for this passage
          </span>
        ) : null}
        {folds ? null : <span className="text-slate-400">{rowStatus(item)}</span>}
      </div>
      {data?.editorialFreeze && data.isSteering && item.govhubProposalId && !declined ? (
        <SteeringChip item={item} href={data.steeringHref || null} />
      ) : null}
      <p className="mt-2 text-sm text-slate-200">
        {item.authorName}
        {item.revisedBy ? <span className="text-violet-200"> · revised by {item.revisedBy}</span> : null} 
      </p>
      {item.patchMode === 'bundle' ? (
        <StylePassEdits item={item} />
      ) : item.patchMode === 'dedup' ? (
        <DedupEdits item={item} />
      ) : (
        <>
        <SectionLabel section={item.section} />
        <ActivityPatchPreview
          removed={item.originalText || null}
          added={(item.insertText ?? item.proposedText) || null}
          mode={item.patchMode === 'insert' || item.insertText ? 'insert' : 'patch'}
          insertPosition={item.insertPosition}
        />
        </>
      )}
      {item.rationale ? (
        <p className="mt-2 whitespace-pre-line text-sm text-slate-400">
          <span className="text-slate-500">Rationale: </span>
          {item.rationale}
        </p>
      ) : null}
      {item.styleCheckable ? (
        <StyleNotes
          state={styleByKey[item.key] ?? item.styleCheck ?? (item.styleCheckError ? { error: item.styleCheckError } : null)}
          canAct={Boolean(signedIn && isMember)}
          onRun={() => void runStyleCheckFor(item.key)}
          onRate={(check, helpful) => void rateStyle(item.key, check, helpful)}
        />
      ) : null}
      {item.anchorEval && item.status === 'pending' ? (
        <AnchorFlag
          item={item}
          canAct={Boolean(data?.isCoEditor && item.govhubProposalId) && !busyKey}
          steering={viewer.frozen}
          onMove={() => {
            setMoveKey(item.key);
            setMoveTick((n) => n + 1);
            setRevisingKey(item.key);
          }}
          onKeep={() => void keepAnchor(item)}
        />
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        {data?.askEnabled && signedIn && (isMember || data.isCoEditor) ? (
          <ReviewAskDeepi
            workgroupId={workgroupId}
            item={item}
            canSplit={
              Boolean(data.isCoEditor && item.govhubProposalId) &&
              item.status === 'pending' &&
              item.patchMode !== 'bundle' &&
              item.patchMode !== 'dedup'
            }
            onSplit={(message) => {
              setNotice(message);
              void reload();
            }}
          />
        ) : null}
        {item.hrefs.book ? (
          <DiscussPatchLink href={item.hrefs.book} className="text-cyan-300 hover:text-cyan-200">
            Open on book Discuss
          </DiscussPatchLink>
        ) : null}
        {item.govhubProposalId ? (
          <a href={padHref(item.govhubProposalId)} className="text-cyan-300 hover:text-cyan-200">
            Open pad
          </a>
        ) : null}
{/* Gov Hub buttons hidden for now (owner, 2026-10-19: people find them confusing).
        {item.hrefs.govhub ? (
          <a
            href={item.hrefs.govhub}
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan-300 hover:text-cyan-200"
          >
            Open Gov Hub draft
          </a>
        ) : null}
*/}
      </div>

      <Decisions
        item={item}
        viewerGovhubUserId={data?.viewerGovhubUserId || null}
        needed={data?.approvalsNeeded || 2}
        steeringVotes={steeringVotes}
      />
      {changed && !folds ? <p className="mt-3 text-sm text-amber-200">{changed}</p> : null}
      {data?.historyEnabled && item.govhubProposalId ? (
        <ReviewMoreInfo
          workgroupId={workgroupId}
          proposalId={item.govhubProposalId}
          signedIn={signedIn}
          canAnswer={decides}
          canAsk={item.approvals.length > 0 || Boolean(item.decision?.by)}
          openQuestions={item.openQuestions || 0}
          startOpen={Boolean(item.openQuestions && decides)}
          onChanged={() => void reload()}
        />
      ) : null}

      {decides ? (
        <details className="mt-2 rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2 text-sm">
          <summary className="cursor-pointer text-slate-300 hover:text-white">
            {`What members think: ${item.evals.yes} for, ${item.evals.no} against${
              item.evals.comments.length ? `, ${item.evals.comments.length} commented` : ''
            }`}
          </summary>
          {memberViews}
        </details>
      ) : (
        memberViews
      )}

      {item.status === 'pending' &&
      item.govhubProposalId &&
      item.patchMode !== 'bundle' &&
      item.patchMode !== 'dedup' &&
      data?.viewerGovhubUserId &&
      item.authorGovhubUserId === data.viewerGovhubUserId ? (
        <div className="mt-4 space-y-2 border-t border-slate-800 pt-3">
          <p className="text-xs text-slate-500">
            This is your proposal. You can withdraw it while it is pending; it closes without a co-editor decision.
          </p>
          <label className="block text-xs text-slate-400">
            Why (optional, shown with the proposal)
            <input
              value={noteByKey[`withdraw:${item.key}`] || ''}
              onChange={(event) =>
                setNoteByKey((prev) => ({ ...prev, [`withdraw:${item.key}`]: event.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              placeholder="For example: folded into the dedup bundle"
            />
          </label>
          <button
            type="button"
            disabled={Boolean(busyKey)}
            onClick={() => void withdraw(item)}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:border-amber-600 disabled:opacity-50"
          >
            {busyKey === `withdraw:${item.key}` ? 'Withdrawing…' : 'Withdraw my proposal'}
          </button>
        </div>
      ) : null}

      {item.titleChange && item.status === 'pending' ? (
        <div className="mt-4 rounded-lg border border-amber-700/70 bg-amber-950/30 px-3 py-2 text-sm text-amber-100">
          <p className="font-semibold">Title change: the steering committee must agree</p>
          {steeringVotes ? (
            <p className="mt-1 text-amber-100/80">
              This proposal changes the chapter&apos;s title. After the freeze it is decided like any other proposal:
              two steering members must agree.
            </p>
          ) : (
          <p className="mt-1 text-amber-100/80">
            This proposal changes the chapter&apos;s title. It goes in only when every co-editor approves it and a
            steering committee member agrees.{' '}
            {item.steeringSignoff ? 'A steering member has agreed.' : 'No steering member has agreed yet.'}
          </p>
          )}
          {!data?.isCoEditor && data?.canSignoffTitles && !item.steeringSignoff ? (
            <button
              type="button"
              disabled={Boolean(busyKey)}
              onClick={() => void pick(item, 'promote')}
              className="mt-2 rounded-lg bg-amber-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600 disabled:opacity-50"
            >
              {busyKey === `promote:${item.key}` ? 'Saving…' : 'Agree to this title change (steering)'}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* MTPs are held for Version 1.1: the steering committee alone decides them (owner, 2026-11-09). */}
      {isMtpItem(item) && !data?.isSteering && item.status === 'pending' ? (
        <p className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-400">
          The steering committee decides Massive Transformational Purposes. This one is held for Version 1.1.
        </p>
      ) : null}

      {/* Decided proposals (accepted, declined, …) keep their status label; no Approve/Decline. */}
      {(isMtpItem(item) ? data?.isSteering : data?.isCoEditor) && ['pending', 'canopi_only'].includes(String(item.status).toLowerCase()) ? (
        <div className="mt-4 space-y-2 border-t border-slate-800 pt-3">
          <label className="block text-xs text-slate-400">
            Decision note{' '}
            <span className="text-slate-500">
              (required to decline; the author sees it ·{' '}
              <a href="/style-guide#co-editors" target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-300">
                style guide
              </a>
              )
            </span>
            <textarea
              value={noteByKey[item.key] || ''}
              onChange={(event) =>
                setNoteByKey((prev) => ({ ...prev, [item.key]: event.target.value }))
              }
              rows={2}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              placeholder="Why this decision?"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {(() => {
              // After the freeze, approvals recorded before it no longer count: "mine" is the steering vote.
              const mine = steeringVotes
                ? Boolean(item.steering?.votes.some((v) => v.mine && v.decision === 'accept'))
                : Boolean(
                    data?.viewerGovhubUserId && item.approvals.some((a) => a.userId === data.viewerGovhubUserId),
                  );
              return (
                <button
                  type="button"
                  disabled={mine || !item.canPromote || Boolean(busyKey)}
                  title={mine ? (steeringVotes ? 'You voted to accept this proposal' : 'You approved this proposal') : undefined}
                  onClick={() => void pick(item, 'promote')}
                  className="rounded-lg bg-cyan-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-cyan-700 disabled:opacity-50"
                >
                  {mine
                    ? steeringVotes
                      ? 'You voted accept'
                      : 'Approved by you'
                    : busyKey === `promote:${item.key}`
                      ? steeringVotes
                        ? 'Voting…'
                        : 'Approving…'
                      : 'Approve'}
                </button>
              );
            })()}
            <button
              type="button"
              disabled={
                !item.govhubProposalId ||
                item.status !== 'pending' ||
                !(noteByKey[item.key] || '').trim() ||
                Boolean(busyKey)
              }
              title={(noteByKey[item.key] || '').trim() ? undefined : 'Write a decision note first'}
              onClick={() => void pick(item, 'drop')}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:border-rose-700 disabled:opacity-50"
            >
              Decline
            </button>
            {steeringVotes ? (
              data?.steeringHref ? (
                <a
                  href={data.steeringHref}
                  className="rounded-lg border border-violet-800/70 px-3 py-1.5 text-sm text-violet-100 hover:border-violet-500"
                >
                  Accept revised or defer…
                </a>
              ) : null
            ) : item.govhubProposalId && item.status === 'pending' && item.patchMode !== 'bundle' && item.patchMode !== 'dedup' ? (
              <button
                type="button"
                disabled={Boolean(busyKey)}
                aria-expanded={revisingKey === item.key}
                onClick={() => {
                  setMoveKey(null);
                  setRevisingKey(revisingKey === item.key ? null : item.key);
                }}
                className="rounded-lg border border-violet-800/70 px-3 py-1.5 text-sm text-violet-100 hover:border-violet-500 disabled:opacity-50"
              >
                Approve with changes
              </button>
            ) : null}
          </div>
          {revisingKey === item.key ? (
            <div id={`revise-${item.key}`} className="scroll-mt-24">
            <ReviewReviseForm
              // A new key when Move is used, so a form that was already open restarts at the suggested passage.
              key={moveKey === item.key ? `move:${item.key}` : item.key}
              workgroupId={workgroupId}
              item={item}
              steering={steeringVotes}
              suggestion={moveKey === item.key ? item.anchorEval : null}
              onCancel={() => setRevisingKey(null)}
              onDone={(message) => {
                setRevisingKey(null);
                setNotice(message);
                void reload();
              }}
            />
            </div>
          ) : null}
          {resultByKey[item.key]?.text ? (
            <p
              role="status"
              className={`text-sm ${resultByKey[item.key].ok ? 'text-emerald-200' : 'text-rose-200'}`}
            >
              {resultByKey[item.key].text}
            </p>
          ) : null}
          {item.promoteBlockReason ? (
            <p className="text-xs text-amber-200">{item.promoteBlockReason}</p>
          ) : null}
        </div>
      ) : signedIn && data?.signInStale && item.status === 'pending' && item.govhubProposalId ? (
        <p className="mt-4 border-t border-slate-800 pt-3 text-xs text-amber-200">
          Your sign-in has expired.{' '}
          <button type="button" onClick={signInAgain} className="underline hover:text-amber-100">
            Sign in again
          </button>{' '}
          to approve or decline.
        </p>
      ) : signedIn && item.status === 'pending' && item.govhubProposalId ? (
        <p className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-500">
          Only this DP&apos;s co-editors approve or decline proposals. Claim an open seat at the top of the
          workgroup page.
        </p>
      ) : null}
      </>
      ) : null}
    </li>
    );
  };

  return (
    <div ref={topRef} className="scroll-mt-24 space-y-5">
      <header className="space-y-3">
        {only !== 'mtp' ? (
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-cyan-400">
            Review{dpId ? ` · ${dpId}` : ''}
          </p>
        ) : null}
        {data && !data.signInStale ? (
          <FocusBanner
            viewer={viewer}
            count={groups.needs.length}
            acted={groups.acted.length}
            open={groups.open.length}
            glossary={only === 'mtp' ? 0 : glossary.needs.length}
            glossaryHref={`/workgroups/${encodeURIComponent(workgroupSlug)}?tab=glossary`}
            signedIn={signedIn}
            canPublish={Boolean(only !== 'mtp' && canEdit && working?.canPublish)}
          />
        ) : null}
      </header>

      {data?.editorialFreeze ? (
        <section role="status" className="rounded-xl border border-violet-700/70 bg-violet-950/30 p-4">
          <h3 className="text-sm font-semibold text-violet-100">Editorial freeze for Version {VERSION_IN_REVIEW}</h3>
          <p className="mt-1 text-sm text-slate-300">
            {data.isSteering
              ? freezeOpen
                ? 'You are on the steering committee. Every open proposal gets a recorded decision, and two steering members must agree before it is carried out. Approve and Decline here record your vote; they do not act at once.'
                : 'You are on the steering committee, and nothing is open here, so this tab has nothing for you to vote on.'
              : 'The steering committee is now finishing this chapter, so approving, revising and declining are closed for co-editors. Thank you for your work on it.'}
          </p>
          {data.isSteering && data.steeringHref ? (
            <p className="mt-2 text-sm">
              {freezeOpen ? (
                <>
                  <a href={data.steeringHref} className="text-violet-200 underline hover:text-violet-100">
                    Open the steering sweep for this chapter
                  </a>
                  <span className="text-slate-400"> for the analysis, batches, Accept revised and {DEFER_LABEL}.</span>
                </>
              ) : (
                <Link href="/steering" className="text-violet-200 underline hover:text-violet-100">
                  See what is still open in the other chapters
                </Link>
              )}
            </p>
          ) : null}
          {data.isSteering && data.steeringError ? (
            <p className="mt-2 text-xs text-amber-200">Steering record unavailable: {data.steeringError}</p>
          ) : null}
        </section>
      ) : null}

      {data?.signInStale ? (
        <section role="alert" className="rounded-xl border border-amber-700/70 bg-amber-950/30 p-4">
          <h3 className="text-sm font-semibold text-amber-100">Your sign-in has expired</h3>
          <p className="mt-1 text-sm text-slate-300">
            Gov Hub no longer accepts it, so this tab can&apos;t tell that you&apos;re a co-editor or a member.
            Sign in again to approve, decline and vote.
          </p>
          <button
            type="button"
            onClick={signInAgain}
            className="mt-3 rounded-lg bg-amber-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-600"
          >
            Sign in again
          </button>
        </section>
      ) : null}

      {notice ? (
        <p role="status" className="rounded-lg border border-slate-700 bg-slate-950/50 px-4 py-3 text-sm text-slate-200">
          {notice}
        </p>
      ) : null}
      {loading && !data ? <p className="text-sm text-slate-400">Loading the proposals…</p> : null}
      {error ? (
        <p className="rounded-lg border border-rose-900/50 bg-rose-950/20 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <p className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-5 text-sm text-slate-300">
          {only === 'mtp'
            ? 'No MTP proposals for this chapter yet.'
            : 'No proposals for this chapter yet. Suggest a change on the book page and it shows up here.'}
        </p>
      ) : null}

      {SECTIONS.map(({ group, title, help }) => {
        const list = groups[group];
        if (!list.length) return null;
        // Finished is the long tail: one line until it is opened, or a link points into it.
        const hidden = group === 'finished' && !(finishedOpen ?? list.some((i) => i.key === focusKey));
        return (
          <section key={group} id={`review-${group}`} className="scroll-mt-24 space-y-3">
            {group === 'needs' ? null : (
              <div>
                <h3 className="text-base font-semibold text-white">
                  {title} <span className="font-normal text-slate-400">{list.length}</span>
                </h3>
                <p className="text-sm text-slate-400">
                  {help}{' '}
                  {group === 'finished' ? (
                    <button
                      type="button"
                      aria-expanded={!hidden}
                      onClick={() => setFinishedOpen(hidden)}
                      className="text-cyan-300 underline hover:text-cyan-200"
                    >
                      {hidden ? 'Show them' : 'Hide them'}
                    </button>
                  ) : null}
                </p>
              </div>
            )}
            {hidden ? null : (
              <ul className={group === 'needs' || group === 'open' ? 'space-y-4' : 'space-y-2'}>
                {list.map((item) => renderItem(item, group))}
              </ul>
            )}
          </section>
        );
      })}

      {only !== 'mtp' ? (
      <>
      {!canEdit && isMember && hasComposedDraft ? (
        <section className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
          <h3 className="text-sm font-semibold text-white">Working revision</h3>
          <p className="mt-1 text-sm text-slate-300">
            {working?.appliedCount} approved change{working?.appliedCount === 1 ? '' : 's'} merged in, not yet
            published.
          </p>
          <div className="mt-2">
            <WorkingRevisionEmail workgroupId={workgroupId} canEmailWorkgroup={false} />
          </div>
        </section>
      ) : null}

      {canEdit && hasComposedDraft ? (
        <section id="review-publish" className="scroll-mt-24 rounded-xl border border-violet-800/50 bg-violet-950/20 p-4">
          <h3 className="text-sm font-semibold text-violet-100">Publish revision</h3>
          <p className="mt-1 text-sm text-slate-300">
            Revision draft {working?.revisionNumber || ''} has {working?.appliedCount} promoted
            proposal{working?.appliedCount === 1 ? '' : 's'}. Publishing is the release step: it
            makes that draft the live Gov Hub / book text. Promoting a proposal is not publish.
          </p>
          <div className="mt-2">
            <WorkingRevisionEmail workgroupId={workgroupId} canEmailWorkgroup />
          </div>
          {data?.askEnabled ? (
            <PrepublishCheck workgroupId={workgroupId} onCurrent={setCheckCurrent} onEdited={() => void reload()} />
          ) : null}
          <label className="mt-3 block text-sm text-slate-300">
            Release note (optional)
            <input
              value={whatChanged}
              onChange={(event) => setWhatChanged(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              placeholder="Why this revision goes live now"
            />
          </label>
          <button
            type="button"
            disabled={!working?.canPublish || busyKey === 'publish' || (Boolean(data?.askEnabled) && !checkCurrent)}
            title={data?.askEnabled && !checkCurrent ? 'Run the pre-publish check first' : undefined}
            onClick={() => void publish()}
            className="mt-3 rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white hover:bg-violet-600 disabled:opacity-50"
          >
            {busyKey === 'publish' ? 'Publishing…' : 'Publish revision'}
          </button>
          {data?.askEnabled && !checkCurrent ? (
            <p className="mt-2 text-xs text-slate-400">
              Run the pre-publish check first.{' '}
              <button
                type="button"
                disabled={!working?.canPublish || busyKey === 'publish'}
                onClick={() => {
                  if (window.confirm('Publish without the pre-publish check?')) void publish(true);
                }}
                className="text-slate-500 underline hover:text-slate-300"
              >
                Publish without it
              </button>
            </p>
          ) : null}
        </section>
      ) : null}

      </>
      ) : null}

      {only !== 'mtp' ? (
      <ReviewCommentsSection
        workgroupId={workgroupId}
        canAct={Boolean(signedIn && isMember)}
        onFiled={() => void reload()}
      />
      ) : null}

      {only !== 'mtp' ? (
        <details className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm text-slate-300">
          <summary className="cursor-pointer font-semibold text-white">How review works</summary>
          <div className="mt-3 space-y-3">
        <ol className="max-w-3xl list-decimal space-y-1 pl-5 text-sm text-slate-300">
          <li>
            <strong className="font-semibold text-white">Approve or decline</strong>: co-editors
            decide. A proposal goes into the next revision draft when all of the DP&apos;s co-editors approve it.
            Declining needs a note the author can read. Nothing goes live yet.
            Please decide within 7 days of filing.
          </li>
          <li>
            <strong className="font-semibold text-white">Publish revision</strong>: a later, separate
            release. Only then does the draft become the live book / official text.
          </li>
        </ol>
        <p className="max-w-3xl text-sm text-slate-400">
          Proposals are read against the{' '}
          <a href="/style-guide" target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline hover:text-cyan-200">
            DP style guide
          </a>{' '}
          (v{STYLE_GUIDE_VERSION}). Co-editors: follow the{' '}
          <a href="/co-editors" target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline hover:text-cyan-200">
            step-by-step co-editor guide
          </a>
          , and see{' '}
          <a href="/style-guide#co-editors" target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-300">
            the guide&apos;s notes for co-editors
          </a>
          .
        </p>
          </div>
        </details>
      ) : null}
    </div>
  );
}

const STEERING_DECISION: Record<string, string> = {
  accept: 'accept',
  accept_revised: 'accept revised',
  decline: 'reject',
  defer: DEFER_LABEL.toLowerCase(),
  needs_person: 'a person decides',
};

const STEERING_STATE: Record<string, string> = {
  none: 'no steering votes',
  one: 'one steering vote, needs a second',
  split: 'steering split, the third vote settles it',
  ready: 'two agree, being carried out',
  done: 'decided by steering',
};

/** After the freeze, for steering members: the analysis's recommendation and the steering vote state. */
function SteeringChip({ item, href }: { item: ReviewQueueItem; href: string | null }) {
  const s = item.steering;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      {s?.recommendation ? (
        <span className="rounded border border-violet-700/70 bg-violet-950/30 px-1.5 py-0.5 text-violet-100">
          Recommends {STEERING_DECISION[s.recommendation] || s.recommendation}
          {s.confidence ? ` · ${s.confidence}` : ''}
        </span>
      ) : (
        <span className="rounded border border-slate-700 px-1.5 py-0.5 text-slate-400">Not analysed yet</span>
      )}
      {s?.stale ? (
        <span className="rounded border border-amber-600 px-1.5 py-0.5 text-amber-200" title="The chapter changed after the analysis">
          Stale
        </span>
      ) : null}
      <span className="text-slate-300">
        {STEERING_STATE[s?.state || 'none'] || s?.state}
        {s?.votes.length
          ? `: ${s.votes.map((v) => `${v.voterName}${v.mine ? ' (you)' : ''} ${STEERING_DECISION[v.decision] || v.decision}`).join(', ')}`
          : ''}
      </span>
      {s?.outcomeError ? <span className="text-rose-200">Not carried out: {s.outcomeError}</span> : null}
      {href ? (
        <a href={href} className="text-violet-200 underline hover:text-violet-100">
          Steering sweep
        </a>
      ) : null}
    </div>
  );
}

/** Who approved (visible to everyone), or the recorded decision once the proposal is closed. */
function Decisions({
  item,
  viewerGovhubUserId,
  needed,
  steeringVotes = false,
}: {
  item: ReviewQueueItem;
  viewerGovhubUserId: string | null;
  needed: number;
  /** After the freeze approvals stay in the history but do not count toward the steering decision. */
  steeringVotes?: boolean;
}) {
  if (item.approvals.length) {
    const names = item.approvals
      .map((a) => (a.userId === viewerGovhubUserId ? `${a.userName} (you)` : a.userName))
      .join(' and ');
    return (
      <div className="mt-3 rounded-lg border border-emerald-900/50 bg-emerald-950/20 px-3 py-2 text-sm">
        <p className="text-emerald-200">
          {steeringVotes && ['pending', 'canopi_only'].includes(String(item.status).toLowerCase()) ? (
            <>Approved before the freeze by {names}. These approvals stay on record but do not count toward the steering decision.</>
          ) : (
            <>Approved by {names} · {item.approvals.length} of {needed} co-editor approvals</>
          )}
        </p>
        {item.approvals
          .filter((a) => a.note)
          .map((a) => (
            <p key={a.userId} className="mt-1 text-slate-300">
              <span className="text-slate-400">{a.userName}:</span> {a.note}
            </p>
          ))}
      </div>
    );
  }
  if (item.decision && (item.decision.by || item.decision.note)) {
    return (
      <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm text-slate-300">
        <span className="capitalize text-slate-200">{item.status}</span>
        {item.decision.by ? <> by {item.decision.by}</> : null}
        {item.decision.note ? <>: {item.decision.note}</> : null}
      </div>
    );
  }
  return null;
}

const STYLE_RULE_LABELS: Record<string, string> = {
  non_normative_label: '“(Non-Normative)” label removed',
  meta_layer_case: 'Meta-Layer',
  en_dash: 'en dash',
  section_ref: '§ → Section',
};

/** Claude's anchor evaluation found a better place; co-editors move it (via Revise) or keep it. */
function AnchorFlag({
  item,
  canAct,
  onMove,
  onKeep,
  steering,
}: {
  item: ReviewQueueItem;
  canAct: boolean;
  steering: boolean;
  onMove: () => void;
  onKeep: () => void;
}) {
  const flag = item.anchorEval!;
  return <AnchorSuggestion flag={flag} canAct={canAct} onMove={onMove} onKeep={onKeep} steering={steering} />;
}

function kindLabel(item: ReviewQueueItem): string {
  if (item.patchMode === 'bundle') return 'style pass';
  if (item.patchMode === 'dedup') return 'dedup';
  if (item.patchMode === 'glossary') return 'glossary term';
  if (item.patchMode === 'insert' || item.insertText) return `new text ${item.insertPosition === 'below' ? 'below' : 'above'} a passage`;
  return 'text change';
}

/** A dedup bundle: deletions and merges grouped by finding, each with its reason. All or nothing. */
function DedupEdits({ item }: { item: ReviewQueueItem }) {
  const groups: Array<{ finding: string; edits: ReviewQueueItem['edits'] }> = [];
  for (const edit of item.edits) {
    const finding = edit.rule || 'Other';
    const last = groups[groups.length - 1];
    if (last && last.finding === finding) last.edits.push(edit);
    else groups.push({ finding, edits: [edit] });
  }
  return (
    <div className="mt-3 space-y-3 text-sm">
      <p className="text-slate-300">
        {item.originalText} Approving applies every edit below together. If the chapter has changed under any of
        them, nothing is applied.
      </p>
      {groups.map((group, g) => (
        <section key={g} className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2">
          <h4 className="text-xs uppercase tracking-wide text-slate-400">{group.finding}</h4>
          <ol className="mt-2 space-y-3">
            {group.edits.map((edit, i) => (
              <li key={i} className="space-y-1">
                {edit.note ? <p className="text-slate-300">{edit.note}</p> : null}
                <p className="whitespace-pre-wrap rounded bg-rose-950/30 px-2 py-1 text-rose-100">
                  <span className="mr-1 text-rose-300">{edit.proposedText.trim() ? '−' : 'Delete'}</span>
                  <span className={edit.proposedText.trim() ? '' : 'line-through decoration-rose-400/70'}>
                    {edit.originalText}
                  </span>
                </p>
                {edit.proposedText.trim() ? (
                  <p className="whitespace-pre-wrap rounded bg-emerald-950/30 px-2 py-1 text-emerald-100">
                    <span className="mr-1 text-emerald-300">+</span>
                    {edit.proposedText}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

/** A style-pass bundle: every line edit, before and after, approved together. */
function StylePassEdits({ item }: { item: ReviewQueueItem }) {
  return (
    <div className="mt-3 space-y-2">
      <p className="text-sm text-slate-300">
        {item.originalText}{' '}
        <a href="/style-guide" target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline hover:text-cyan-200">
          Style guide
        </a>
      </p>
      <details className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm">
        <summary className="cursor-pointer text-slate-200">
          Show all {item.edits.length} line edit{item.edits.length === 1 ? '' : 's'}
        </summary>
        <ol className="mt-3 space-y-3">
          {item.edits.map((edit, i) => (
            <li key={i} className="space-y-1">
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {(edit.rule || '')
                  .split(',')
                  .filter(Boolean)
                  .map((r) => STYLE_RULE_LABELS[r] || r)
                  .join(' · ')}
              </p>
              <p className="rounded bg-rose-950/30 px-2 py-1 text-rose-100">
                <span className="mr-1 text-rose-300">−</span>
                {edit.originalText}
              </p>
              <p className="rounded bg-emerald-950/30 px-2 py-1 text-emerald-100">
                <span className="mr-1 text-emerald-300">+</span>
                {edit.proposedText}
              </p>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}

const SECTION_TITLES: Record<string, string> = Object.fromEntries(STYLE_GUIDE.map((sec) => [sec.id, sec.title]));

/** AI style notes on a proposal, for co-editors. Advisory: co-editors decide. */
function StyleNotes({
  state,
  canAct,
  onRun,
  onRate,
}: {
  state: ReviewStyleCheck | 'pending' | { error: string } | null | undefined;
  canAct: boolean;
  onRun: () => void;
  onRate: (check: ReviewStyleCheck, helpful: boolean) => void;
}) {
  if (!state) {
    return <p className="mt-3 text-xs text-slate-500">Style check queued. It runs automatically and appears here.</p>;
  }
  if (state === 'pending') {
    return <p className="mt-3 text-xs text-slate-500">Checking against the style guide…</p>;
  }
  if ('error' in state) {
    return (
      <p className="mt-3 text-xs text-slate-500">
        Style check unavailable ({state.error}) It retries automatically.{' '}
        {canAct ? (
          <button type="button" onClick={onRun} className="underline hover:text-slate-300">
            Try again
          </button>
        ) : null}
      </p>
    );
  }
  const check = state;
  return (
    <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-sm">
      <p className="text-xs uppercase tracking-wide text-slate-500">
        Style notes · AI, advisory{check.model ? ` · ${check.model}` : ''}
      </p>
      <p className={`mt-1 ${check.verdict === 'ok' ? 'text-emerald-200' : 'text-slate-200'}`}>
        <InlineMarkdown>{check.summary}</InlineMarkdown>
      </p>
      {check.notes.length ? (
        <ul className="mt-2 space-y-1.5">
          {check.notes.map((n, i) => (
            <li key={i} className="text-slate-300">
              <a
                href={`/style-guide#${n.section}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mr-1 text-xs text-cyan-300 underline hover:text-cyan-200"
              >
                {SECTION_TITLES[n.section] || n.section}
              </a>
              <InlineMarkdown>{n.issue}</InlineMarkdown>{' '}
              <span className="text-slate-400">
                → <InlineMarkdown>{n.fix}</InlineMarkdown>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {check.suggestedText ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs text-slate-400">Suggested wording</summary>
          <PassageMarkdown className="mt-1 rounded bg-emerald-950/30 px-2 py-1">{check.suggestedText}</PassageMarkdown>
        </details>
      ) : null}
      {canAct ? (
        <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
          Were these notes helpful?
          <button
            type="button"
            onClick={() => onRate(check, true)}
            className={`rounded border px-2 py-0.5 ${check.helpful === true ? 'border-emerald-600 text-emerald-200' : 'border-slate-700 hover:border-emerald-700'}`}
          >
            Yes
          </button>
          <button
            type="button"
            onClick={() => onRate(check, false)}
            className={`rounded border px-2 py-0.5 ${check.helpful === false ? 'border-rose-600 text-rose-200' : 'border-slate-700 hover:border-rose-700'}`}
          >
            No
          </button>
        </p>
      ) : null}
    </div>
  );
}

function isDeclined(item: ReviewQueueItem): boolean {
  return String(item.status).toLowerCase() === 'declined';
}

/** Closed without going in: declined, considered, orphaned (its passage is gone), or withdrawn by its author. These start collapsed. */
function isClosed(item: ReviewQueueItem): boolean {
  return ['declined', 'considered', 'orphaned', 'withdrawn'].includes(String(item.status).toLowerCase());
}

const CLOSED_LABEL: Record<string, string> = {
  declined: 'Declined',
  considered: 'Modified',
  orphaned: 'Original text not found',
  withdrawn: 'Withdrawn by author',
};

/** A deferral still closed as considered reads as carried to the version it waits for, not as modified. */
function closedLabel(item: ReviewQueueItem): string {
  if (item.versionMarker && item.versionMarker !== 'reopened_v11') return versionMarkerLabel(item.versionMarker);
  return CLOSED_LABEL[String(item.status).toLowerCase()] || item.status;
}

const snippet = (text: string, max = 140) => plainSnippet(text, max);

const OPEN_LABEL: Record<string, string> = {
  pending: 'Open',
  accepted: 'Approved, in the next draft',
  incorporated: 'Approved, in the published text',
  canopi_only: 'Not filed yet',
  filed_elsewhere: 'Filed in another chapter',
};

/** Where a proposal stands, in plain words. */
function rowStatus(item: ReviewQueueItem): string {
  return OPEN_LABEL[String(item.status).toLowerCase()] || closedLabel(item);
}

/** The groups in reading order; "needs" has the banner above it instead of a heading. */
const SECTIONS: Array<{ group: ReviewGroup; title: string; help: string }> = [
  { group: 'needs', title: 'Needs you', help: '' },
  { group: 'open', title: 'Open for your view', help: 'Say whether you support each one, and why.' },
  { group: 'acted', title: 'You’ve done your part', help: 'Nothing more is needed from you on these. Each line says what it is waiting for.' },
  { group: 'elsewhere', title: 'Open, but not decided here', help: 'Somebody else decides these, or they are not filed yet. Open one to see why.' },
  { group: 'finished', title: 'Finished', help: 'Already decided. Open one to see the decision and who made it.' },
];

function BannerLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="text-cyan-200 underline hover:text-white">
      {children}
    </a>
  );
}

/** Top of the tab: who you are here, how many things need you, and where to go next. */
function FocusBanner({
  viewer,
  count,
  acted,
  open,
  glossary,
  glossaryHref,
  signedIn,
  canPublish,
}: {
  viewer: ReviewViewer;
  count: number;
  acted: number;
  open: number;
  glossary: number;
  glossaryHref: string;
  signedIn: boolean;
  canPublish: boolean;
}) {
  const acts = viewer.decides || count > 0;
  const role = viewer.isSteering
    ? 'You decide here as a steering member.'
    : viewer.decides
      ? 'You decide here as a co-editor.'
      : viewer.isMember
        ? 'You are a member here: you can support proposals and comment on them.'
        : signedIn
          ? 'Join this workgroup to support proposals and comment on them.'
          : 'Sign in to see what needs you.';
  return (
    <div
      className={`rounded-xl border p-4 sm:p-5 ${
        count ? 'border-cyan-600/70 bg-cyan-950/30' : acts ? 'border-emerald-800/70 bg-emerald-950/20' : 'border-slate-800 bg-slate-950/40'
      }`}
    >
      <h2 className="text-2xl font-semibold text-white">{reviewHeadline(count, viewer)}</h2>
      <p className="mt-1 text-sm text-slate-300">
        {role}{' '}
        {count
          ? 'For each one: approve it, approve it with changes, or decline it with a short reason. It then moves out of your way.'
          : acts
            ? 'No proposal in this chapter is waiting for you.'
            : open
              ? `${open} ${open === 1 ? 'proposal is' : 'proposals are'} open.`
              : 'Nothing is open right now.'}
      </p>
      <ul className="mt-2 space-y-1 text-sm text-slate-300">
        {glossary ? (
          <li>
            {glossary} glossary {glossary === 1 ? 'term also needs' : 'terms also need'} you, on the{' '}
            <BannerLink href={glossaryHref}>Glossary tab</BannerLink>.
          </li>
        ) : null}
        {acted ? (
          <li>
            {acted} you already decided {acted === 1 ? 'is' : 'are'} waiting on others.{' '}
            <BannerLink href="#review-acted">See what for</BannerLink>
          </li>
        ) : null}
        {!count && canPublish ? (
          <li>
            Next step: the approved changes are ready to publish.{' '}
            <BannerLink href="#review-publish">Go to Publish revision</BannerLink>
          </li>
        ) : null}
        {!count && viewer.decides ? (
          <li>
            Looking for what is next? <BannerLink href="/steering?show=mine">See what needs you in the other chapters</BannerLink>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
