'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AnsweredRow, CarriedCard, ItemCard, type Flash } from '@/components/steering/SteeringSweep';
import { useAuth } from '@/lib/auth-context';
import {
  agreesWith,
  DECISION_LABEL,
  normalizeIssues,
  REVIEW_LABEL,
  STEERING_TABS,
  steeringTab,
  type SteeringCarriedItem,
  type SteeringDecision,
  type SteeringFinding,
  type SteeringIssueGroup,
  type SteeringIssues as Issues,
  type SteeringItem,
  type SteeringReviewDecision,
} from '@/lib/dp-steering';
import { DEFER_LABEL } from '@/lib/version-in-review';

const SEVERITY_TONE: Record<string, string> = {
  high: 'border-rose-800/70 text-rose-200',
  medium: 'border-amber-700/70 text-amber-200',
  low: 'border-slate-700 text-slate-300',
};

/** What each review stage's analysis is called. */
const ANALYSIS_NAME: Record<string, string> = { 'stage-2': 'cross-DP', 'stage-3': 'style', final: 'final read' };

type FindingItem = SteeringFinding['items'][number];
type FindingCarried = SteeringFinding['carried'][number];

type IssuesResult = { data: Issues } | { error: { text: string; code?: string } };

async function fetchIssues(stageKey?: string): Promise<IssuesResult> {
  try {
    const res = await fetch(`/api/steering/issues${stageKey ? `?stage=${encodeURIComponent(stageKey)}` : ''}`, { cache: 'no-store' });
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    if (!res.ok) return { error: { text: body.error || `Steering ${res.status}`, code: body.code } };
    return { data: normalizeIssues(body) };
  } catch (err) {
    return { error: { text: err instanceof Error ? err.message : 'Steering data unavailable' } };
  }
}

/**
 * /steering/issues: Stage 2 by issue. The cross-DP check's findings in their groups; under each, the
 * fixes it filed (voted on like any proposal, each with Ask Deepi) and the accepted changes it flagged.
 */
export default function SteeringIssues({ embedded = false, stageKey }: { embedded?: boolean; stageKey?: string } = {}) {
  const [data, setData] = useState<Issues | null>(null);
  const [error, setError] = useState<{ text: string; code?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [flash, setFlash] = useState<Record<string, Flash>>({});
  const [showDecided, setShowDecided] = useState(false);
  const [onlyMine, setOnlyMine] = useState(true);
  const [withOptional, setWithOptional] = useState(false);
  const [opened, setOpened] = useState<Set<string>>(() => new Set());
  const openFinding = (key: string, on: boolean) =>
    setOpened((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const apply = useCallback((result: IssuesResult) => {
    if ('error' in result) setError(result.error);
    else {
      setData(result.data);
      setError(null);
    }
    setLoading(false);
  }, []);
  const load = useCallback(async () => apply(await fetchIssues(stageKey)), [apply, stageKey]);

  const { user, checked } = useAuth();
  useEffect(() => {
    let cancelled = false;
    void fetchIssues(stageKey).then((result) => {
      if (!cancelled) apply(result);
    });
    return () => {
      cancelled = true;
    };
  }, [apply, user?.id, checked, stageKey]);

  const say = (id: string, ok: boolean, text: string) => setFlash((f) => ({ ...f, [id]: { ok, text } }));

  async function act(id: string, busyKey: string, url: string, init: RequestInit, done: (body: Record<string, unknown>) => Flash) {
    setBusy(busyKey);
    say(id, true, '');
    try {
      const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
      const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) throw new Error(String(body.error || `Failed (${res.status})`));
      const result = done(body);
      say(id, result.ok, result.text);
      await load();
      return true;
    } catch (err) {
      say(id, false, err instanceof Error ? err.message : 'Failed');
      return false;
    } finally {
      setBusy(null);
    }
  }

  // A fix is a proposal on its own document: the vote goes to that document.
  const vote = (ml: string) => (item: SteeringItem, decision: SteeringDecision, opts: { revisedText?: string; note?: string; agrees?: boolean | null }) =>
    act(
      item.proposalId,
      `item:${item.proposalId}`,
      `/api/steering/${encodeURIComponent(ml)}/votes`,
      {
        method: 'POST',
        body: JSON.stringify({
          proposal_id: item.proposalId,
          decision,
          revised_text: decision === 'accept_revised' ? opts.revisedText : undefined,
          agrees_with_analysis: opts.agrees ?? agreesWith(item.analysis, decision, opts.revisedText),
          note: opts.note || undefined,
        }),
      },
      (body) => {
        const outcome = body.outcome as { error?: string | null } | null | undefined;
        const state = String(body.state || '');
        if (outcome?.error) return { ok: false, text: `Vote recorded. Two members agree, but carrying it out failed: ${outcome.error}` };
        return {
          ok: true,
          text:
            state === 'done' || outcome
              ? `Vote recorded. Two members agree: ${DECISION_LABEL[decision]} is carried out.`
              : state === 'split'
                ? 'Vote recorded. The votes differ, so another member’s vote settles it.'
                : 'Vote recorded. It needs a second steering member to agree.',
        };
      },
    );
  const withdrawVote = (ml: string) => (item: SteeringItem) =>
    void act(
      item.proposalId,
      `item:${item.proposalId}`,
      `/api/steering/${encodeURIComponent(ml)}/votes/${encodeURIComponent(item.proposalId)}`,
      { method: 'DELETE' },
      () => ({ ok: true, text: 'Your vote is withdrawn.' }),
    );
  const review = (item: SteeringCarriedItem, decision: SteeringReviewDecision, note: string) =>
    void act(
      item.proposalId,
      `carried:${item.proposalId}`,
      `/api/steering/stages/current/carried/${encodeURIComponent(item.proposalId)}`,
      { method: 'POST', body: JSON.stringify({ decision, note: note || undefined, stage_key: data?.stage?.key }) },
      (body) => {
        const it = (body.item || {}) as { decision?: string | null; state?: string };
        return {
          ok: true,
          text: it.decision
            ? `Review recorded. Two members agree: ${REVIEW_LABEL[it.decision as SteeringReviewDecision] || it.decision}.`
            : it.state === 'split'
              ? 'Review recorded. The reviews differ, so another member settles it.'
              : 'Review recorded. It needs a second steering member to agree.',
        };
      },
    );
  const withdrawReview = (item: SteeringCarriedItem) =>
    void act(
      item.proposalId,
      `carried:${item.proposalId}`,
      `/api/steering/stages/current/carried/${encodeURIComponent(item.proposalId)}`,
      { method: 'DELETE' },
      () => ({ ok: true, text: 'Your review is withdrawn.' }),
    );

  const closedStage = data?.stage?.status === 'closed';
  const readOnly = !data?.viewerIsSteering || closedStage;
  const findings = data?.groups.reduce((n, g) => n + g.findings.length, 0) || 0;
  // Stage 4 (Final read): one member's vote carries a fix or settles a decision; sign-off still needs two.
  const oneVote = data?.stage?.kind === 'signoff';
  const isOpen = (i: FindingItem) => steeringTab(i) === 'open';
  const carriedOpen = (c: FindingCarried) => c.tab === 'open';
  // A finding is settled once every fix and every flagged change under it is; one with neither stays listed.
  // A decision is settled once two members choose the same course.
  const settled = (f: SteeringFinding) =>
    f.needsDecision
      ? !!f.discussion.settledChoice
      : f.items.length
        ? !f.items.some(isOpen) // its fixes are decided: they deal with the changes it flagged
        : !f.carried.some(carriedOpen); // no fixes: settled once the changes it flagged are reviewed (or none)
  // Everything under a finding has your answer (or is carried out): it folds to one line.
  const answeredByMe = (f: SteeringFinding) => {
    const items = f.items.every((i) => !isOpen(i) || i.votes.some((v) => v.mine));
    const carried = f.carried.every((c) => c.tab !== 'open' || c.reviews.some((r) => r.mine) || Boolean(c.decision));
    const decision = !f.needsDecision || Boolean(f.discussion.myChoice);
    return !readOnly && items && carried && decision && (f.items.length > 0 || f.carried.length > 0 || f.needsDecision);
  };
  // Choosing the recommended course of a decision that carries fixes also approves those fixes
  // (they are the drafted part of that course); a second member still has to agree on each.
  const decide = async (f: SteeringFinding, choice: string | null, note: string) => {
    const ok = await act(
      f.key,
      `finding:${f.key}`,
      `/api/steering/issues/${encodeURIComponent(f.key)}/decision`,
      choice ? { method: 'POST', body: JSON.stringify({ choice, note: note || undefined }) } : { method: 'DELETE' },
      (body) => {
        const d = (body.discussion || {}) as { settled_choice?: string | null };
        if (!choice) return { ok: true, text: 'Your choice is withdrawn.' };
        return {
          ok: true,
          text: d.settled_choice
            ? d.settled_choice === choice
              ? 'Choice recorded. Two members agree, so this decision is settled.'
              : 'Choice recorded. Two other members already agree on a different course.'
            : 'Choice recorded. It needs a second steering member to choose the same.',
        };
      },
    );
    const pending = f.items.filter(needsMyVote);
    if (ok && choice && choice === recommendedKey(f) && pending.length) await approveItems(pending, `fixes:${f.key}`);
  };
  const comment = (f: SteeringFinding, text: string) =>
    act(
      f.key,
      `finding:${f.key}`,
      `/api/steering/issues/${encodeURIComponent(f.key)}/comments`,
      { method: 'POST', body: JSON.stringify({ body: text }) },
      () => ({ ok: true, text: 'Comment posted.' }),
    );
  // A group whose open fixes the analysis recommends as written can be approved in one click: one
  // accept vote from you on each open fix you have not voted on. A second member still has to agree.
  // What still needs the signed-in member: fixes without their vote, decisions without their choice
  // (and not yet settled), and, optionally, flagged accepted changes they have not reviewed.
  const needsMyVote = (i: FindingItem) => isOpen(i) && !i.votes.some((v) => v.mine);
  const needsMyChoice = (f: SteeringFinding) => f.needsDecision && !f.discussion.myChoice && !f.discussion.settledChoice;
  // Fixes attached to a decision carry out its recommended course: once you chose that course,
  // they count with the recommended fixes you can approve in one click.
  const followsMyChoice = (f: SteeringFinding) =>
    f.needsDecision && Boolean(f.discussion.myChoice) && f.discussion.myChoice === recommendedKey(f);
  const needsMyReview = (c: FindingCarried) => c.tab === 'open' && !c.reviews.some((r) => r.mine) && !c.decision;
  const needsMe = (f: SteeringFinding) =>
    f.items.some(needsMyVote) || needsMyChoice(f) || (withOptional && f.carried.some(needsMyReview));
  const allFindings = data?.groups.flatMap((g) => g.findings) || [];
  const myFixes = allFindings.flatMap((f) => f.items.filter(needsMyVote));
  const myRecommended = allFindings.flatMap((f) =>
    f.items.filter((i) => needsMyVote(i) && (followsMyChoice(f) || i.analysis?.recommendation === 'accept')),
  );
  const myDecisions = allFindings.filter(needsMyChoice);
  const myReviews = allFindings.flatMap((f) => f.carried.filter(needsMyReview));
  const filtering = onlyMine && !readOnly;
  const bundle = (g: SteeringIssueGroup) => {
    const open = g.findings.flatMap((f) => f.items).filter(isOpen);
    const mine = open.filter((i) => !i.votes.some((v) => v.mine));
    const asWritten = open.length > 0 && open.every((i) => i.analysis?.recommendation === 'accept');
    return { open, mine, asWritten };
  };
  const approveGroup = (g: SteeringIssueGroup) => approveItems(bundle(g).mine, `group:${g.key}`);
  async function approveItems(mine: FindingItem[], key: string) {
    setBusy(key);
    say(key, true, '');
    let ok = 0;
    const failed: string[] = [];
    for (const item of mine) {
      try {
        const res = await fetch(`/api/steering/${encodeURIComponent(item.mlNumber)}/votes`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ proposal_id: item.proposalId, decision: 'accept', agrees_with_analysis: true }),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(body.error || `Failed (${res.status})`);
        ok += 1;
      } catch (err) {
        failed.push(`${item.docKey || item.mlNumber}: ${err instanceof Error ? err.message : 'failed'}`);
      }
    }
    say(
      key,
      !failed.length,
      `${ok} vote${ok === 1 ? '' : 's'} recorded. ${oneVote ? 'In Stage 4 one vote carries each fix out.' : 'Each fix is carried out once a second member approves it.'}` +
        (failed.length ? ` ${failed.length} failed: ${failed.join('; ')}` : ''),
    );
    await load();
    setBusy(null);
  }
  const uncomment = (f: SteeringFinding, id: string) =>
    void act(
      f.key,
      `finding:${f.key}`,
      `/api/steering/issues/${encodeURIComponent(f.key)}/comments/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      () => ({ ok: true, text: 'Comment removed.' }),
    );

  return (
    <div className="mt-6 space-y-8">
      <header className="space-y-3 border-b border-slate-800 pb-5">
        {embedded ? (
          <h2 className="text-xl font-semibold text-white">
            {closedStage ? 'Bundles' : 'Bundles to settle'}
            {data?.stage ? <span className="ml-2 text-base font-normal text-slate-400">{data.stage.title}</span> : null}
          </h2>
        ) : (
          <>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-violet-300">
              Steering{data?.stage ? ` · ${data.stage.title}` : ''} · by issue
            </p>
            <h1 className="text-2xl font-semibold text-white sm:text-3xl">Cross-DP issues</h1>
          </>
        )}
        <p className="max-w-3xl text-sm text-slate-300">
          {data?.stage?.kind === 'signoff'
            ? 'The final read goes through each document’s finished text end to end; each later round re-checks only the documents that changed. '
            : data?.stage && ANALYSIS_NAME[data.stage.key]
              ? `The ${ANALYSIS_NAME[data.stage.key]} analysis read every accepted change. `
              : ''}
          Each bundle is one kind of fix across the chapters: its findings, the fixes they filed (voted on like any
          proposal) and the accepted changes they flagged.{' '}
          {oneVote
            ? 'In Stage 4 one steering member’s vote carries a fix out or settles a choice; each document is still signed off by two.'
            : 'Two steering members must agree before a fix is carried out.'}
          Settled bundles are hidden, and a bundle with nothing left for you folds to one line.
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <button type="button" onClick={() => void load()} className="text-slate-400 hover:text-slate-200">
            Refresh
          </button>
          <label className="flex items-center gap-2 text-slate-300">
            <input type="checkbox" checked={showDecided} onChange={(e) => setShowDecided(e.target.checked)} />
            Show settled bundles
          </label>
          {data?.run ? (
            <span className="text-xs text-slate-500">
              Analysis {data.run.label}
              {data.run.model ? ` (${data.run.model})` : ''}
            </span>
          ) : null}
        </div>
        {data && findings ? (
          <dl className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-3" aria-label="Fix totals">
            {STEERING_TABS.map((t) => (
              <div key={t.key} className="rounded-lg border border-slate-800 bg-slate-950/50 px-4 py-2 sm:min-w-32">
                <dt className="text-xs uppercase tracking-wide text-slate-500">Fixes {t.label.toLowerCase()}</dt>
                <dd className="text-2xl font-semibold text-white">{data.totals[t.key]}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </header>

      {data && findings && !readOnly ? (
        <section aria-label="What needs you" className="rounded-2xl border border-amber-700/60 bg-amber-950/20 p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-white">What needs you</h2>
          {myFixes.length || myDecisions.length ? (
            <ul className="mt-2 space-y-1 text-sm text-amber-50">
              <li>
                <strong>{myFixes.length}</strong> fix{myFixes.length === 1 ? '' : 'es'} waiting for your vote
                {myFixes.length ? ` (${myRecommended.length} recommended as written, ${myFixes.length - myRecommended.length} to judge one by one)` : ''}
              </li>
              <li>
                <strong>{myDecisions.length}</strong> decision{myDecisions.length === 1 ? '' : 's'} waiting for your choice
              </li>
              <li className="text-amber-100/80">
                {myReviews.length} flagged accepted change{myReviews.length === 1 ? '' : 's'} you could review (optional: any nobody reviews are
                kept when the stage closes)
              </li>
            </ul>
          ) : (
            <p className="mt-2 text-sm text-emerald-200">
              Nothing needs you right now: every fix has your vote and every decision has your choice.
              {myReviews.length ? ` ${myReviews.length} flagged accepted changes can still be reviewed (optional).` : ''}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            {myRecommended.length ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void approveItems(myRecommended, 'all')}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
              >
                {busy === 'all' ? 'Approving…' : `Approve all ${myRecommended.length} recommended fixes`}
              </button>
            ) : null}
            <label className="flex items-center gap-2 text-amber-50">
              <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
              Show only what needs me
            </label>
            <label className="flex items-center gap-2 text-amber-100/80">
              <input type="checkbox" checked={withOptional} onChange={(e) => setWithOptional(e.target.checked)} />
              Include optional reviews
            </label>
            {flash.all?.text ? <span className={flash.all.ok ? 'text-emerald-300' : 'text-rose-300'}>{flash.all.text}</span> : null}
          </div>
          {myRecommended.length ? (
            <p className="mt-2 text-xs text-amber-100/70">
              The button records your accept vote on every open fix the analysis recommends as written, across all
              bundles. {oneVote ? 'In Stage 4 that carries them out at once.' : 'A second member still has to approve each one before it is carried out.'}
            </p>
          ) : null}
        </section>
      ) : null}

      {loading && !data ? <p className="text-sm text-slate-400">Loading…</p> : null}
      {error ? (
        <p role="alert" className="rounded-lg border border-rose-900/50 bg-rose-950/20 px-4 py-3 text-sm text-rose-200">
          {error.text}
          {error.code === 'sign_in_again' || error.code === 'sign_in' ? (
            <>
              {' '}
              <a href="/login?next=%2Fsteering%2Fissues" className="underline hover:text-rose-100">
                Sign in again
              </a>
            </>
          ) : null}
        </p>
      ) : null}

      {data && !findings ? (
        <p
          className={`rounded-xl border px-4 py-5 text-sm ${
            data.stage?.status === 'open' && !data.rounds?.length && data.stage.kind !== 'proposals'
              ? 'border-amber-700/70 bg-amber-950/20 text-amber-50'
              : 'border-slate-800 bg-slate-950/40 text-slate-300'
          }`}
        >
          {data.stage?.status === 'open' && !data.rounds?.length && data.stage.kind !== 'proposals' ? (
            <strong className="mb-1 block text-base text-white">Next step: run the {ANALYSIS_NAME[data.stage.key] || 'stage'} analysis</strong>
          ) : null}
          {data.stage?.kind === 'signoff'
            ? data.rounds?.length
              ? `Round ${data.rounds.length} found nothing to fix in the ${data.rounds[data.rounds.length - 1].documentsRead} document${data.rounds[data.rounds.length - 1].documentsRead === 1 ? '' : 's'} it read.`
              : `The final read for ${data.stage.title} has not been run yet. Anything it finds will appear here in bundles; documents it finds clean go straight to sign-off.`
            : data.stage?.kind === 'review'
              ? `The ${ANALYSIS_NAME[data.stage.key] || 'stage'} analysis for ${data.stage.title} has not been run yet. Its findings will appear here in bundles, one box per kind of fix.`
              : 'This stage has no analysis bundles.'}
        </p>
      ) : null}

      {data && findings ? (
        <nav aria-label="Issue groups" className="flex flex-wrap gap-2 text-sm">
          {data.groups
            .filter((g) => !filtering || g.findings.some(needsMe))
            .map((g) => (
              <a key={g.key} href={`#group-${g.key}`} className="rounded-full border border-slate-700 px-3 py-1 text-slate-200 hover:border-slate-500">
                {g.title}{' '}
                <span className="text-slate-500">
                  ({filtering ? `${g.findings.filter(needsMe).length} need you` : g.findings.length})
                </span>
              </a>
            ))}
        </nav>
      ) : null}

      {data && findings && !showDecided && data.groups.every((g) => g.findings.every(settled)) ? (
        <p className="rounded-xl border border-emerald-900/60 bg-emerald-950/20 px-4 py-4 text-sm text-emerald-100">
          Every bundle in {data.stage?.title || 'this stage'} is settled. Tick &ldquo;Show settled bundles&rdquo; to see them.
        </p>
      ) : null}

      {data?.groups.map((group) => {
        const shown = filtering ? group.findings.filter(needsMe) : group.findings.filter((f) => showDecided || !settled(f));
        if (filtering && !shown.length) return null;
        // A bundle whose findings are all settled disappears (unless settled ones are shown); one with
        // nothing left for you folds to a line.
        const groupSettled = group.findings.every(settled);
        if (groupSettled && !showDecided && !filtering) return null;
        const nothingForMe = !filtering && !readOnly && group.findings.every((f) => settled(f) || answeredByMe(f));
        if (nothingForMe && !opened.has(`group:${group.key}`)) {
          const waiting = group.findings.filter((f) => !settled(f)).length;
          return (
            <AnsweredRow
              key={group.key}
              id={`group-${group.key}`}
              as="section"
              badge={groupSettled ? 'Settled' : 'Answered'}
              title={`${group.title} · ${group.findings.length} finding${group.findings.length === 1 ? '' : 's'}`}
              status={groupSettled ? 'settled' : `${waiting} waiting for a second member`}
              onExpand={() => openFinding(`group:${group.key}`, true)}
            />
          );
        }
        return (
          <section key={group.key} id={`group-${group.key}`} className="scroll-mt-24 space-y-4 rounded-2xl border border-violet-900/50 bg-violet-950/10 p-4 sm:p-5">
            <div>
              <h2 className="flex flex-wrap items-center gap-3 text-xl font-semibold text-white">
                {group.title}
                {nothingForMe ? (
                  <button
                    type="button"
                    onClick={() => openFinding(`group:${group.key}`, false)}
                    className="text-xs font-normal text-cyan-300 underline hover:text-cyan-200"
                  >
                    Collapse
                  </button>
                ) : null}
              </h2>
              {group.summary ? <p className="mt-1 max-w-3xl whitespace-pre-line text-sm text-slate-300">{group.summary}</p> : null}
              <p className="mt-1 text-xs text-slate-400">
                {group.findings.length} finding{group.findings.length === 1 ? '' : 's'} · {group.tabs.open} fix
                {group.tabs.open === 1 ? '' : 'es'} open · {group.tabs.accepted} accepted · {group.tabs.deferred} deferred ·{' '}
                {group.tabs.declined} declined
              </p>
            </div>
            {(() => {
              const b = bundle(group);
              if (readOnly || !b.asWritten) return null;
              if (!b.mine.length)
                return (
                  <p className="rounded-xl border border-slate-800 bg-slate-950/30 px-4 py-2 text-sm text-slate-400">
                    You have voted on all {b.open.length} open fix{b.open.length === 1 ? '' : 'es'} in this group; each is carried
                    out once a second member approves it.
                  </p>
                );
              return (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-800/60 bg-emerald-950/20 px-4 py-3 text-sm">
                  <span className="text-emerald-100">
                    {b.open.length} open fix{b.open.length === 1 ? '' : 'es'} in this group, all recommended as written.
                    {b.mine.length < b.open.length ? ` You have voted on ${b.open.length - b.mine.length}.` : ''}
                  </span>
                  <button
                    type="button"
                    disabled={!b.mine.length || busy !== null}
                    onClick={() => void approveGroup(group)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
                  >
                    {busy === `group:${group.key}` ? 'Approving…' : `Approve all ${b.mine.length} as written`}
                  </button>
                  {flash[`group:${group.key}`]?.text ? (
                    <span className={flash[`group:${group.key}`].ok ? 'text-emerald-300' : 'text-rose-300'}>
                      {flash[`group:${group.key}`].text}
                    </span>
                  ) : null}
                </div>
              );
            })()}
            {!shown.length ? (
              <p className="rounded-xl border border-slate-800 bg-slate-950/40 px-4 py-4 text-sm text-slate-300">
                Every finding in this group is settled.
              </p>
            ) : null}
            {shown.map((f) =>
              answeredByMe(f) && !opened.has(f.key) ? (
                <AnsweredRow
                  key={f.key}
                  as="div"
                  badge={settled(f) ? 'Settled' : 'Answered'}
                  title={f.title}
                  status={
                    settled(f)
                      ? 'settled'
                      : f.needsDecision
                        ? 'waiting for a second member to choose the same'
                        : 'waiting for a second member'
                  }
                  onExpand={() => openFinding(f.key, true)}
                />
              ) : (
              <article key={f.key} className="rounded-2xl border border-slate-700 bg-slate-900/40 p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {f.severity ? (
                    <span className={`rounded-full border px-2 py-0.5 ${SEVERITY_TONE[f.severity] || SEVERITY_TONE.low}`}>{f.severity}</span>
                  ) : null}
                  {f.type ? <span className="rounded-full border border-slate-700 px-2 py-0.5 text-slate-300">{f.type.replace(/_/g, ' ')}</span> : null}
                  {f.needsDecision ? (
                    <span className="rounded-full border border-violet-700/70 px-2 py-0.5 text-violet-200">Needs a steering decision</span>
                  ) : null}
                  {f.documents.length ? <span className="text-slate-400">{f.documents.join(', ')}</span> : null}
                  {answeredByMe(f) ? (
                    <button type="button" onClick={() => openFinding(f.key, false)} className="text-cyan-300 underline hover:text-cyan-200">
                      Collapse
                    </button>
                  ) : null}
                </div>
                <h3 className="mt-2 text-lg font-semibold text-white">{f.title}</h3>
                {f.summary ? <p className="mt-1 whitespace-pre-line text-sm text-slate-300">{f.summary}</p> : null}
                {f.noFixReason ? <p className="mt-2 whitespace-pre-line text-sm text-slate-400">No text fix: {f.noFixReason}</p> : null}
                <FindingDiscussion
                  finding={f}
                  readOnly={readOnly}
                  busy={busy === `finding:${f.key}`}
                  flash={flash[f.key]}
                  onDecide={decide}
                  onComment={(f, t) => comment(f, t).then(() => undefined)}
                  onUncomment={uncomment}
                />

                {f.items.length ? (
                  <div className="mt-4 space-y-2">
                    <h4 className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-400">
                      Fix{f.items.length === 1 ? '' : 'es'} ({f.items.length})
                    </h4>
                    {f.needsDecision && !readOnly && f.items.some(needsMyVote) ? (
                      followsMyChoice(f) ? (
                        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-800/60 bg-emerald-950/20 px-3 py-2 text-sm text-emerald-100">
                          <span className="min-w-0 flex-1">
                            These fixes carry out the course you chose. {f.items.filter(needsMyVote).length} still need your vote.
                          </span>
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => void approveItems(f.items.filter(needsMyVote), `fixes:${f.key}`)}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-40"
                          >
                            {busy === `fixes:${f.key}` ? 'Approving…' : `Approve these ${f.items.filter(needsMyVote).length}`}
                          </button>
                        </div>
                      ) : f.discussion.myChoice ? (
                        <p className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300">
                          You chose a course other than the recommended one, which these fixes carry out. Vote on each below: decline the ones your course does not want.
                        </p>
                      ) : (
                        <p className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300">
                          These fixes carry out the recommended course. Choosing it above approves them too.
                        </p>
                      )
                    ) : null}
                    {flash[`fixes:${f.key}`]?.text ? (
                      <p className={`text-sm ${flash[`fixes:${f.key}`]?.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{flash[`fixes:${f.key}`]?.text}</p>
                    ) : null}
                    <ul className="space-y-4">
                      {f.items.map((item) => (
                        <li key={item.proposalId} className="list-none space-y-1">
                          <DocumentLine item={item} />
                          <ul>
                            <ItemCard
                              ml={item.mlNumber}
                              item={item}
                              busy={busy}
                              flash={flash[item.proposalId]}
                              onVote={(it, d, o) => vote(item.mlNumber)(it, d, o).then(() => undefined)}
                              onWithdraw={withdrawVote(item.mlNumber)}
                              readOnly={readOnly}
                            />
                          </ul>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {f.carried.length ? (
                  <div className="mt-4 space-y-2">
                    <h4 className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-400">
                      Accepted change{f.carried.length === 1 ? '' : 's'} this finding flags ({f.carried.length})
                    </h4>
                    <ul className="space-y-4">
                      {f.carried.map((item) => (
                        <li key={item.proposalId} className="list-none space-y-1">
                          <DocumentLine item={item} />
                          <ul>
                            <CarriedCard
                              ml={item.mlNumber}
                              item={item}
                              readOnly={readOnly}
                              busy={busy === `carried:${item.proposalId}`}
                              flash={flash[item.proposalId]}
                              onReview={review}
                              onWithdraw={withdrawReview}
                            />
                          </ul>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </article>
              ),
            )}
          </section>
        );
      })}
    </div>
  );
}

function DocumentLine({ item }: { item: { mlNumber: string; docKey: string | null; docTitle: string | null } }) {
  return (
    <p className="text-xs text-slate-400">
      In{' '}
      <Link href={`/steering/${item.mlNumber}`} className="text-cyan-300 hover:text-cyan-200">
        {item.docKey ? `${item.docKey} · ` : ''}
        {item.docTitle || item.mlNumber}
      </Link>
    </p>
  );
}

function when(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/**
 * Under a finding: for one that needs a steering decision, its options (with the review's
 * recommendation) and each member's choice; two matching choices settle it. Any finding takes comments.
 */
/** The choice key ('option-N') of a decision's recommended course, or null. */
function recommendedKey(f: SteeringFinding): string | null {
  const rec = f.decision?.recommended?.trim();
  const options = f.decision?.options || [];
  if (!rec || !options.length) return null;
  const letter = /^([A-Z])(?:\b|:)/.exec(rec);
  if (letter && rec.length <= 3) {
    const n = letter[1].charCodeAt(0) - 64;
    if (n >= 1 && n <= options.length) return `option-${n}`;
  }
  const i = options.findIndex((o) => o.trim() === rec || o.trim().startsWith(rec) || rec.startsWith(o.trim()));
  return i >= 0 ? `option-${i + 1}` : null;
}

function FindingDiscussion({
  finding,
  readOnly,
  busy,
  flash,
  onDecide,
  onComment,
  onUncomment,
}: {
  finding: SteeringFinding;
  readOnly: boolean;
  busy: boolean;
  flash?: Flash;
  onDecide: (f: SteeringFinding, choice: string | null, note: string) => void;
  onComment: (f: SteeringFinding, text: string) => Promise<void>;
  onUncomment: (f: SteeringFinding, id: string) => void;
}) {
  const d = finding.discussion;
  const [choice, setChoice] = useState<string>(d.myChoice || '');
  const [note, setNote] = useState<string>(d.myNote || '');
  const [draft, setDraft] = useState('');
  const label = (key: string) => d.choices.find((c) => c.key === key)?.label || key;
  const short = (key: string) => (key.startsWith('option-') ? `Option ${key.slice(7)}` : key === 'defer' ? DEFER_LABEL : 'Something else');
  const changed = choice !== (d.myChoice || '') || (note.trim() || '') !== (d.myNote || '');
  const needsNote = choice === 'other' && !note.trim();
  const [showDecision, setShowDecision] = useState(false);
  const decisionFolded = finding.needsDecision && !readOnly && Boolean(d.myChoice) && !showDecision;

  return (
    <div className="mt-4 space-y-4">
      {decisionFolded && d.myChoice ? (
        <AnsweredRow
          as="div"
          badge={d.settledChoice ? 'Settled' : 'Chosen'}
          title={`Your choice: ${short(d.myChoice)}. ${label(d.myChoice)}`}
          status={d.settledChoice ? `settled: ${short(d.settledChoice)}` : 'waiting for a second member'}
          onExpand={() => setShowDecision(true)}
        />
      ) : finding.needsDecision ? (
        <div className="rounded-xl border border-violet-800/60 bg-violet-950/20 p-4">
          <h4 className="flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.15em] text-violet-200">
            Steering decision
            {d.myChoice && !readOnly ? (
              <button type="button" onClick={() => setShowDecision(false)} className="text-xs normal-case tracking-normal text-cyan-300 underline hover:text-cyan-200">
                Collapse
              </button>
            ) : null}
          </h4>
          {d.settledChoice ? (
            <p className="mt-2 rounded-lg border border-emerald-700/60 bg-emerald-950/30 px-3 py-2 text-sm text-emerald-100">
              Settled: {short(d.settledChoice)}. {label(d.settledChoice)}
            </p>
          ) : null}
          {finding.decision?.recommended ? (
            <p className="mt-2 whitespace-pre-line text-sm text-violet-100">
              <span className="font-semibold">Review recommends:</span> {finding.decision.recommended}
            </p>
          ) : null}
          <fieldset className="mt-3 space-y-2" disabled={readOnly || busy}>
            <legend className="sr-only">Choose a course</legend>
            {d.choices.map((c) => {
              const n = d.tally[c.key] || 0;
              return (
                <label
                  key={c.key}
                  className={`flex cursor-pointer gap-3 rounded-lg border px-3 py-2 text-sm ${
                    choice === c.key ? 'border-violet-500 bg-violet-900/30 text-white' : 'border-slate-700 text-slate-200'
                  } ${readOnly ? 'cursor-default' : ''}`}
                >
                  <input
                    type="radio"
                    name={`choice-${finding.key}`}
                    value={c.key}
                    checked={choice === c.key}
                    onChange={() => setChoice(c.key)}
                    className="mt-1 shrink-0"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{short(c.key)}.</span> {c.label}
                    {n ? (
                      <span className="ml-2 whitespace-nowrap text-xs text-violet-200">
                        {n} vote{n === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </span>
                </label>
              );
            })}
          </fieldset>
          {!readOnly ? (
            <div className="mt-3 space-y-2">
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={4000}
                placeholder={choice === 'other' ? 'Say what steering should do instead (required)' : 'Note on your choice (optional)'}
                className="w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy || !choice || needsNote || !changed}
                  onClick={() => onDecide(finding, choice, note.trim())}
                  className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-40"
                >
                  {d.myChoice ? 'Change my choice' : 'Record my choice'}
                </button>
                {d.myChoice ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setChoice('');
                      setNote('');
                      onDecide(finding, null, '');
                    }}
                    className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-400 disabled:opacity-40"
                  >
                    Withdraw my choice
                  </button>
                ) : null}
                <span className="text-xs text-slate-400">Two members choosing the same course settle it.</span>
              </div>
            </div>
          ) : null}
          {d.votes.length ? (
            <ul className="mt-3 space-y-1 text-sm text-slate-300">
              {d.votes.map((v) => (
                <li key={v.id}>
                  <span className="font-medium text-slate-100">{v.mine ? 'You' : v.voterName || 'A steering member'}</span>: {short(v.choice)}
                  {v.note ? <span className="text-slate-400"> · {v.note}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          {finding.decision?.note ? (
            <details className="mt-3 text-sm text-slate-400">
              <summary className="cursor-pointer text-slate-300">Second-pass reviewer’s note</summary>
              <p className="mt-1 whitespace-pre-line">{finding.decision.note}</p>
            </details>
          ) : null}
        </div>
      ) : null}

      {d.comments.length || !readOnly ? (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-400">
            Comments{d.comments.length ? ` (${d.comments.length})` : ''}
          </h4>
          {d.comments.length ? (
            <ul className="space-y-2">
              {d.comments.map((c) => (
                <li key={c.id} className="rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2 text-sm">
                  <p className="text-xs text-slate-400">
                    <span className="font-medium text-slate-200">{c.mine ? 'You' : c.authorName || 'A steering member'}</span>
                    {when(c.createdAt) ? ` · ${when(c.createdAt)}` : ''}
                    {c.mine && !readOnly ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onUncomment(finding, c.id)}
                        className="ml-2 text-xs text-slate-400 underline hover:text-slate-200 disabled:opacity-40"
                      >
                        Remove
                      </button>
                    ) : null}
                  </p>
                  <p className="mt-1 whitespace-pre-line text-slate-200">{c.body}</p>
                </li>
              ))}
            </ul>
          ) : null}
          {!readOnly ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={2}
                maxLength={4000}
                placeholder="Add a comment for the steering committee"
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
              />
              <button
                type="button"
                disabled={busy || !draft.trim()}
                onClick={() => void onComment(finding, draft.trim()).then(() => setDraft(''))}
                className="rounded-lg border border-slate-600 px-3 py-1.5 text-sm text-slate-100 hover:border-slate-400 disabled:opacity-40"
              >
                Post comment
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
      {flash?.text ? <p className={`text-sm ${flash.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{flash.text}</p> : null}
    </div>
  );
}
