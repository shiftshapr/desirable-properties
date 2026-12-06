'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import {
  alphaKey,
  glossaryAction,
  glossaryPassage,
  glossaryPassageError,
  glossaryTermOf,
  parseTerm,
  type GlossaryResponse,
  type GlossaryTerm,
} from '@/lib/dp-glossary';
import type { ReviewQueueItem, ReviewQueueResponse } from '@/lib/workgroup-review-types';

type Props = {
  workgroupId: string;
  dpId: string | null;
  isMember: boolean;
  signedIn: boolean;
};

const ACTION_LABEL = { add: 'New term', edit: 'Reworded', remove: 'Remove' } as const;

function isOpen(item: ReviewQueueItem): boolean {
  return ['pending', 'canopi_only'].includes(String(item.status).toLowerCase());
}

/**
 * The chapter glossary (owner, 2026-12-05): the terms as they stand in the next revision draft, and
 * the glossary bundle, one proposal per term. Deciders (both co-editors, or steering votes after the
 * freeze) approve terms one by one or all at once; each approval is the same Gov Hub accept the
 * Review tab uses. Members propose new terms, rewordings and removals.
 */
export default function WorkgroupGlossaryPanel(props: Props) {
  const [terms, setTerms] = useState<GlossaryTerm[] | null>(null);
  const [review, setReview] = useState<ReviewQueueResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resultByKey, setResultByKey] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [noteByKey, setNoteByKey] = useState<Record<string, string>>({});
  /** The term being proposed: original = '' for a new term, else the passage being changed. */
  const [form, setForm] = useState<{ original: string; term: string; definition: string; rationale: string } | null>(null);
  const { user, checked } = useAuth();
  const base = `/api/workgroups/${encodeURIComponent(props.workgroupId)}`;

  const reload = useCallback(async () => {
    try {
      const [g, r] = await Promise.all([
        fetch(`${base}/glossary`, { cache: 'no-store' }).then(async (res) => {
          const body = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(body.error || 'Glossary unavailable');
          return body as GlossaryResponse;
        }),
        fetch(`${base}/review`, { cache: 'no-store' }).then(async (res) => {
          const body = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(body.error || 'Proposals unavailable');
          return body as ReviewQueueResponse;
        }),
      ]);
      setTerms(g.terms);
      setReview(r);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Glossary unavailable');
    }
  }, [base]);

  useEffect(() => {
    // reload() sets state only after its fetches resolve, as the Review tab's does.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload, user?.id, checked]);

  const items = (review?.items || []).filter((i) => i.patchMode === 'glossary');
  const open = items
    .filter(isOpen)
    .sort((a, b) => alphaKey(glossaryTermOf(a) || '').localeCompare(alphaKey(glossaryTermOf(b) || '')));
  const closed = items.filter((i) => !isOpen(i));
  const steeringVotes = Boolean(review?.editorialFreeze && review.isSteering);
  const canDecide = Boolean(review?.isCoEditor);
  const mineApproved = (item: ReviewQueueItem) =>
    steeringVotes
      ? Boolean(item.steering?.votes.some((v) => v.mine && v.decision === 'accept'))
      : Boolean(review?.viewerGovhubUserId && item.approvals.some((a) => a.userId === review.viewerGovhubUserId));
  const approvable = open.filter((i) => i.canPromote && !mineApproved(i));

  async function decide(item: ReviewQueueItem, action: 'promote' | 'drop'): Promise<boolean> {
    const note = (noteByKey[item.key] || '').trim();
    const res = await fetch(`${base}/review/pick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, govhubProposalId: item.govhubProposalId, itemKey: item.key, note }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    setResultByKey((m) => ({
      ...m,
      [item.key]: { ok: res.ok, text: res.ok ? String(body.message || 'Done.') : String(body.error || 'Gov Hub update failed') },
    }));
    return res.ok;
  }

  async function decideOne(item: ReviewQueueItem, action: 'promote' | 'drop') {
    if (action === 'drop' && !(noteByKey[item.key] || '').trim()) {
      setResultByKey((m) => ({ ...m, [item.key]: { ok: false, text: 'Write a note before declining. The author reads it.' } }));
      return;
    }
    setBusy(item.key);
    await decide(item, action);
    setBusy(null);
    await reload();
  }

  async function approveAll() {
    setBusy('all');
    setNotice(null);
    let ok = 0;
    const failed: string[] = [];
    for (const item of approvable) {
      setNotice(`Approving ${ok + failed.length + 1} of ${approvable.length}…`);
      if (await decide(item, 'promote')) ok += 1;
      else failed.push(glossaryTermOf(item) || 'a term');
    }
    setNotice(
      `${steeringVotes ? 'Voted to accept' : 'Approved'} ${ok} of ${approvable.length}.` +
        (failed.length ? ` Not approved: ${failed.join(', ')} (see the message under each).` : ''),
    );
    setBusy(null);
    await reload();
  }

  async function submitForm() {
    if (!form) return;
    const removing = Boolean(form.original) && !form.term.trim() && !form.definition.trim();
    const passage = removing ? '' : glossaryPassage(form.term, form.definition);
    const problem = removing ? null : glossaryPassageError(passage);
    if (problem) {
      setNotice(problem);
      return;
    }
    setBusy('form');
    setNotice(null);
    const res = await fetch(`${base}/glossary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ original: form.original, passage, rationale: form.rationale }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(null);
    if (!res.ok) {
      setNotice(body.error || 'Could not file the proposal');
      return;
    }
    setForm(null);
    setNotice('Proposed. It is in the glossary bundle below.');
    await reload();
  }

  const canPropose = props.signedIn && props.isMember;
  return (
    <div className="space-y-6">
      <header className="space-y-2 border-b border-slate-800 pb-5">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-cyan-400">Glossary</p>
        <h2 className="text-xl font-semibold text-white">Chapter glossary{props.dpId ? ` · ${props.dpId}` : ''}</h2>
        <p className="max-w-3xl text-sm text-slate-400">
          The terms this chapter defines, in a Glossary section at its end; the book&apos;s composite glossary is
          built from every chapter&apos;s. Each term is its own proposal, so each keeps its own discussion. Together the
          open ones are this chapter&apos;s glossary bundle:{' '}
          {steeringVotes
            ? 'two steering members must agree on each term.'
            : 'each term goes into the next revision draft (not live) once both co-editors approve it.'}{' '}
          Deciders can approve the whole bundle at once.
        </p>
      </header>

      {error ? (
        <p className="rounded-lg border border-rose-900/50 bg-rose-950/20 px-4 py-3 text-sm text-rose-200">{error}</p>
      ) : null}
      {notice ? <p className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200">{notice}</p> : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Glossary bundle {review ? `· ${open.length} open` : ''}
          </h3>
          {canDecide && approvable.length > 1 ? (
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void approveAll()}
              className="rounded-lg bg-cyan-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-cyan-700 disabled:opacity-50"
            >
              {busy === 'all' ? 'Approving…' : `${steeringVotes ? 'Vote accept on' : 'Approve'} all ${approvable.length}`}
            </button>
          ) : null}
        </div>
        {review && !open.length ? (
          <p className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-4 text-sm text-slate-300">
            No open glossary proposals for this chapter.
          </p>
        ) : null}
        <ul className="space-y-3">
          {open.map((item) => {
            const action = glossaryAction(item);
            const now = parseTerm(item.proposedText);
            const before = action === 'add' ? null : parseTerm(item.originalText);
            const mine = mineApproved(item);
            return (
              <li key={item.key} className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 text-sm">
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  <span className="rounded border border-cyan-800/60 px-1.5 py-0.5 text-cyan-200">{ACTION_LABEL[action]}</span>{' '}
                  {item.authorName}
                  {item.approvals.length ? ` · approved by ${item.approvals.map((a) => a.userName).join(', ')}` : ''}
                </p>
                {now ? (
                  <p className="mt-2 text-slate-100">
                    <strong className="text-white">{now.term}</strong>: {now.definition}
                  </p>
                ) : null}
                {before ? (
                  <p className={`mt-2 ${action === 'remove' ? 'text-slate-200' : 'text-slate-500'}`}>
                    {action === 'remove' ? 'Removes ' : 'Was: '}
                    <span className={action === 'remove' ? 'line-through' : ''}>
                      <strong>{before.term}</strong>: {before.definition}
                    </span>
                  </p>
                ) : null}
                {item.rationale ? <p className="mt-2 text-xs text-slate-400">{item.rationale}</p> : null}
                {!item.canPromote && item.promoteBlockReason ? (
                  <p className="mt-2 text-xs text-amber-200">{item.promoteBlockReason}</p>
                ) : null}
                {canDecide ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={mine || !item.canPromote || Boolean(busy)}
                      onClick={() => void decideOne(item, 'promote')}
                      className="rounded-lg bg-cyan-800 px-3 py-1 text-xs font-medium text-white hover:bg-cyan-700 disabled:opacity-50"
                    >
                      {mine ? (steeringVotes ? 'You voted accept' : 'Approved by you') : busy === item.key ? 'Saving…' : 'Approve'}
                    </button>
                    <input
                      value={noteByKey[item.key] || ''}
                      onChange={(e) => setNoteByKey((m) => ({ ...m, [item.key]: e.target.value }))}
                      placeholder="Note (required to decline)"
                      className="min-w-[14rem] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() => void decideOne(item, 'drop')}
                      className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                ) : null}
                {resultByKey[item.key]?.text ? (
                  <p className={`mt-2 text-xs ${resultByKey[item.key].ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {resultByKey[item.key].text}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            In the next revision draft {terms ? `· ${terms.length} terms` : ''}
          </h3>
          {canPropose && !form ? (
            <button
              type="button"
              onClick={() => setForm({ original: '', term: '', definition: '', rationale: '' })}
              className="rounded-lg border border-cyan-800 px-3 py-1.5 text-sm text-cyan-200 hover:bg-cyan-950"
            >
              Propose a term
            </button>
          ) : null}
        </div>
        {form ? (
          <div className="space-y-2 rounded-xl border border-cyan-900/60 bg-cyan-950/20 p-4 text-sm">
            <p className="text-xs text-slate-400">
              {form.original
                ? 'Reword the term, or clear both fields to propose removing it.'
                : 'One term and a one-paragraph definition, in the chapter’s own words where it has them.'}
            </p>
            <input
              value={form.term}
              onChange={(e) => setForm({ ...form, term: e.target.value })}
              placeholder="Term"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
            />
            <textarea
              value={form.definition}
              onChange={(e) => setForm({ ...form, definition: e.target.value })}
              placeholder="Definition. *See also:* Related term."
              rows={3}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
            />
            <input
              value={form.rationale}
              onChange={(e) => setForm({ ...form, rationale: e.target.value })}
              placeholder="Why (optional): where the chapter defines or uses it"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy === 'form'}
                onClick={() => void submitForm()}
                className="rounded-lg bg-cyan-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-cyan-700 disabled:opacity-50"
              >
                {busy === 'form' ? 'Proposing…' : 'Propose'}
              </button>
              <button type="button" onClick={() => setForm(null)} className="rounded-lg px-3 py-1.5 text-sm text-slate-300">
                Cancel
              </button>
            </div>
          </div>
        ) : null}
        {terms && !terms.length ? (
          <p className="text-sm text-slate-400">This chapter has no Glossary section yet.</p>
        ) : null}
        {terms?.length ? (
          <dl className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/40">
            {terms.map((t) => (
              <div key={t.term} className="flex gap-3 px-4 py-3 text-sm">
                <div className="flex-1">
                  <dt className="font-semibold text-white">{t.term}</dt>
                  <dd className="mt-1 text-slate-300">{t.definition}</dd>
                </div>
                {canPropose ? (
                  <button
                    type="button"
                    onClick={() => setForm({ original: t.passage, term: t.term, definition: t.definition, rationale: '' })}
                    className="self-start text-xs text-cyan-300 hover:underline"
                  >
                    Change
                  </button>
                ) : null}
              </div>
            ))}
          </dl>
        ) : null}
      </section>

      {closed.length ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-white">Decided</h3>
          <ul className="space-y-1 text-sm text-slate-400">
            {closed.map((item) => (
              <li key={item.key}>
                {glossaryTermOf(item) || 'Term'} · {ACTION_LABEL[glossaryAction(item)].toLowerCase()} · {item.status}
                {item.decision?.note ? ` · ${item.decision.note}` : ''}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
