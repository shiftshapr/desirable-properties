'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { refreshSessionIdToken } from '@/lib/web3auth-login';
import {
  cardDiff,
  cardList,
  changeKind,
  passageHref,
  groupCards,
  redraftPending,
  reviewSummary,
  STATUS_LABEL,
  type PadCard,
  type PadNote,
  type PadQuestion,
  type ProposerPad,
} from '@/lib/pads/proposer-pad-core';

/**
 * The proposer pad page (spec: Canopi docs/planning/PROPOSAL_PAD_SPEC.md; owner decisions 6 Dec 2026). Everything is
 * read from and written to Gov Hub through /api/pads/propose/<slug>/…; Gov Hub decides who may do what, and the
 * buttons only show what it allows.
 */
type LoadState = { kind: 'loading' } | { kind: 'signin' } | { kind: 'expired' } | { kind: 'missing' } | { kind: 'error'; text: string } | { kind: 'ready'; pad: ProposerPad };

const box = 'rounded-xl border border-slate-800 bg-slate-900/40 p-4';
const btn = 'rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50';
const btnMain = `${btn} bg-emerald-600 text-white hover:bg-emerald-500`;
const btnQuiet = `${btn} border border-slate-600 text-slate-200 hover:bg-slate-800`;
const field = 'w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100';

function when(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** Built from the slug, not window.location: the button is rendered on the server too, where there is no location,
 * and the server's fallback href survived hydration and sent people to /pads after signing in (6 Dec 2026). */
function signInHref(slug: string): string {
  return `/login?next=${encodeURIComponent(`/pads/propose/${slug}`)}`;
}

function SignIn({ slug }: { slug: string }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 text-slate-200">
      <h1 className="text-2xl font-bold text-white">Your proposal pad</h1>
      <p className="mt-3">Sign in with the email address we wrote to, and the pad opens here.</p>
      <p className="mt-4">
        <a className={btnMain} href={signInHref(slug)}>
          Sign in
        </a>
      </p>
    </main>
  );
}

/**
 * The site session (cookie) outlives the Gov Hub sign-in token it carries (about an hour). Gov Hub then answers 401
 * although the header still shows the person signed in, and /login sends them straight back here (6 Dec 2026).
 * So on a 401 we refresh the token once and retry before asking them to sign in again.
 */
async function fetchWithFreshToken(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (res.status !== 401) return res;
  const refreshed = await refreshSessionIdToken().catch(() => false);
  return refreshed ? fetch(url, init) : res;
}

function SignInAgain({ onSignIn, busy }: { onSignIn: () => void; busy: boolean }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 text-slate-200">
      <h1 className="text-2xl font-bold text-white">Your proposal pad</h1>
      <p className="mt-3">Your sign-in has expired. Sign in again with the email address we wrote to, and the pad opens here.</p>
      <p className="mt-4">
        <button type="button" className={btnMain} disabled={busy} onClick={onSignIn}>
          {busy ? 'Signing in…' : 'Sign in again'}
        </button>
      </p>
    </main>
  );
}

function Notes({ notes }: { notes: PadNote[] }) {
  if (!notes.length) return null;
  return (
    <ul className="mt-2 space-y-2">
      {notes.map((n) => (
        <li key={n.id} className={`rounded-lg border border-slate-800 p-2 text-sm ${n.parentId ? 'ml-6' : ''}`}>
          <p className="text-xs text-slate-400">
            {n.author} · {n.role} · {when(n.createdAt)}
            {n.private ? ' · private: only you and the preparer see this' : n.sharedAt ? ' · shared with the workgroup' : ''}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-slate-200">{n.body}</p>
        </li>
      ))}
    </ul>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-800 pt-6" aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="text-xl font-bold text-white">
        <span className="mr-2 text-emerald-400">{n}.</span>
        {title}
      </h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export default function ProposerPadClient({ slug }: { slug: string }) {
  const { user, checked, login, logout, loginBusy } = useAuth();
  const [reload, setReload] = useState(0);
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [busy, setBusy] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Record<number, boolean>>({});
  const [showSource, setShowSource] = useState(false);
  const base = `/api/pads/propose/${encodeURIComponent(slug)}`;

  useEffect(() => {
    if (!checked || !user) return;
    let cancelled = false;
    fetchWithFreshToken(`${base}/`, { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.status === 401) setState({ kind: 'expired' });
        else if (res.status === 404) setState({ kind: 'missing' });
        else if (!res.ok || !data.pad) setState({ kind: 'error', text: data.error || 'The pad could not be loaded.' });
        else setState({ kind: 'ready', pad: data.pad as ProposerPad });
      })
      .catch(() => {
        if (!cancelled) setState({ kind: 'error', text: 'The pad could not be loaded. Try again in a moment.' });
      });
    return () => {
      cancelled = true;
    };
  }, [checked, user, base, reload]);

  // While an answer is updating the proposals (the AI takes up to a minute), check again every few seconds.
  const pending = state.kind === 'ready' && redraftPending(state.pad);
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => setReload((n) => n + 1), 4000);
    return () => clearTimeout(t);
  }, [pending, state]);

  const setDraft = (key: string, value: string) => setDrafts((d) => ({ ...d, [key]: value }));

  async function act(key: string, path: string, body: Record<string, unknown> = {}, ok = 'Saved.') {
    setBusy(key);
    setFlash(null);
    try {
      const res = await fetchWithFreshToken(`${base}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setState({ kind: 'expired' });
        return false;
      }
      if (!res.ok) {
        setFlash({ ok: false, text: data.error || 'That did not work. Try again.' });
        return false;
      }
      if (data.pad) setState({ kind: 'ready', pad: data.pad as ProposerPad });
      setFlash({ ok: true, text: ok });
      return data;
    } catch {
      setFlash({ ok: false, text: 'That did not work. Try again.' });
      return false;
    } finally {
      setBusy(null);
    }
  }

  if (checked && !user && state.kind !== 'signin') return <SignIn slug={slug} />;
  if (state.kind === 'loading') return <main className="mx-auto max-w-4xl px-4 py-12 text-slate-300">Loading your pad…</main>;
  if (state.kind === 'signin') return <SignIn slug={slug} />;
  if (state.kind === 'expired') {
    return (
      <SignInAgain
        busy={loginBusy}
        onSignIn={() => {
          void (async () => {
            await logout().catch(() => undefined);
            await login().catch(() => undefined);
            setState({ kind: 'loading' });
            setReload((n) => n + 1);
          })();
        }}
      />
    );
  }
  if (state.kind === 'missing') {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12 text-slate-200">
        <h1 className="text-2xl font-bold text-white">This pad is not open to this account</h1>
        <p className="mt-3">
          A proposal pad opens only for the person it was prepared for, and for the chapter&apos;s co-editors and the steering
          committee. If we wrote to you at another address, sign out and sign in with that one.
        </p>
      </main>
    );
  }
  if (state.kind === 'error') return <main className="mx-auto max-w-2xl px-4 py-12 text-rose-200">{state.text}</main>;

  const pad = state.pad;
  const isProposer = pad.viewer.roles.includes('proposer');
  const summary = reviewSummary(pad);

  const questionRow = (q: PadQuestion) => {
    const aKey = `a:${q.n}`;
    const cKey = `c:${q.n}`;
    return (
      <li key={q.id} className={box}>
        <p className="text-xs text-slate-400">
          Question {q.n}
          {q.affects.length ? ` · affects proposal${q.affects.length > 1 ? 's' : ''} ${q.affects.join(', ')}` : ''} ·{' '}
          <span className={q.status === 'settled' ? 'text-emerald-300' : q.status === 'answered' ? 'text-sky-300' : 'text-amber-300'}>
            {q.status === 'settled' ? `Settled by ${q.settledBy}` : q.status === 'answered' ? 'Answered' : 'Open'}
          </span>
        </p>
        <p className="mt-1 text-slate-100">{q.text}</p>
        {q.answer ? (
          <div className="mt-2 rounded-lg bg-slate-950/60 p-2 text-sm">
            <p className="text-xs text-slate-400">{pad.proposerName}&apos;s answer · {when(q.answeredAt)}</p>
            <p className="mt-1 whitespace-pre-wrap text-slate-200">{q.answer}</p>
          </div>
        ) : null}
        {q.can.answer ? (
          <div className="mt-2 space-y-2">
            <textarea className={field} rows={3} placeholder={q.answer ? 'Change your answer' : 'Your answer'} value={drafts[aKey] ?? ''} onChange={(e) => setDraft(aKey, e.target.value)} />
            <button className={btnMain} disabled={!!busy || !(drafts[aKey] || '').trim()} onClick={async () => { if (await act(aKey, `questions/${q.n}/answer`, { answer: drafts[aKey] }, 'Answer saved. Updating the proposals it bears on…')) setDraft(aKey, ''); }}>
              Save answer
            </button>
          </div>
        ) : null}
        {q.redraft ? (
          <div className="mt-2 text-sm">
            {q.redraft.state === 'pending' ? (
              <p className="text-amber-200">Updating the proposals from this answer… this takes up to a minute.</p>
            ) : q.redraft.state === 'done' ? (
              <p className="text-emerald-200">
                {q.redraft.cards.length ? (
                  <>
                    This answer updated{' '}
                    {q.redraft.cards.map((n, i) => (
                      <span key={n}>
                        {i ? (i === q.redraft!.cards.length - 1 ? ' and ' : ', ') : ''}
                        <a className="underline" href={`#card-${n}`}>
                          {i ? n : cardList([n])}
                        </a>
                      </span>
                    ))}
                    . Review the new wording below.
                  </>
                ) : (
                  'This answer did not call for a change to the proposals.'
                )}
              </p>
            ) : (
              <p className="text-rose-200">{q.redraft.error || 'The proposals were not updated.'}</p>
            )}
            {q.can.redraft && q.redraft.state !== 'pending' ? (
              <button className={`${btnQuiet} mt-1`} disabled={!!busy} onClick={() => act(`rd:${q.n}`, `questions/${q.n}/redraft`, {}, 'Updating the proposals from this answer…')}>
                {q.redraft.state === 'failed' ? 'Try again' : 'Update the proposals from this answer again'}
              </button>
            ) : null}
          </div>
        ) : null}
        <Notes notes={q.comments} />
        {q.can.comment ? (
          <div className="mt-2 flex gap-2">
            <input className={field} placeholder="Add a comment" value={drafts[cKey] ?? ''} onChange={(e) => setDraft(cKey, e.target.value)} />
            <button className={btnQuiet} disabled={!!busy || !(drafts[cKey] || '').trim()} onClick={async () => { if (await act(cKey, `questions/${q.n}/comments`, { body: drafts[cKey] }, 'Comment added.')) setDraft(cKey, ''); }}>
              Comment
            </button>
          </div>
        ) : null}
        {q.can.settle ? (
          <button className={`${btnQuiet} mt-2`} disabled={!!busy} onClick={() => act(`s:${q.n}`, `questions/${q.n}/settle`, {}, 'Marked settled.')}>
            Mark settled
          </button>
        ) : null}
      </li>
    );
  };

  const cardView = (c: PadCard) => {
    const eKey = `e:${c.n}`;
    const rKey = `r:${c.n}`;
    const qKey = `q:${c.n}`;
    const dKey = `d:${c.n}`;
    const roots = c.notes.filter((n) => n.kind === 'question');
    return (
      <article key={c.id} className={box} id={`card-${c.n}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold text-white">
            {c.n}. {c.title}
          </h3>
          <span className="text-xs text-slate-400">
            {c.dp}
            {c.section ? ` §${c.section}` : ''} · {changeKind(c)} · <span className="font-semibold text-slate-200">{STATUS_LABEL[c.status]}</span>
          </span>
        </div>
        <p className="mt-3 text-xs uppercase tracking-wide text-slate-500">The passage in the chapter now</p>
        <blockquote className="mt-1 border-l-2 border-slate-600 pl-3 text-sm text-slate-300">{c.originalText}</blockquote>
        <p className="mt-3 text-xs uppercase tracking-wide text-slate-500">
          The change{c.version > 1 ? ` (version ${c.version}${c.editedBy ? `, edited by ${c.editedBy}` : ''})` : ''}
        </p>
        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">
          {cardDiff(c).map((op, i) =>
            op.type === 'equal' ? (
              <span key={i} className="text-slate-200">{op.text}</span>
            ) : op.type === 'del' ? (
              <del key={i} className="bg-rose-950/60 text-rose-300">{op.text}</del>
            ) : (
              <ins key={i} className="bg-emerald-950/60 text-emerald-200 no-underline">{op.text}</ins>
            ),
          )}
        </p>
        <p className="mt-3 text-xs uppercase tracking-wide text-slate-500">Rationale</p>
        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">{c.rationale}</p>
        <p className="mt-2 text-sm">
          <a className="text-sky-300 underline" href={passageHref(c.dp, c.originalText)} target="_blank" rel="noopener noreferrer">
            See the passage in the chapter
          </a>
          {c.filed ? (
            <>
              {' · '}
              <Link className="text-sky-300 underline" href={`/pads/proposals/${c.filed.proposalId}`}>
                Filed proposal: {c.filed.label}
              </Link>
            </>
          ) : null}
        </p>
        {c.lastChange && c.lastChange.role !== 'proposer' && c.status !== 'filed' ? (
          <div className="mt-3 rounded-lg border border-sky-900 bg-sky-950/40 p-2 text-sm text-sky-100">
            <p>
              {c.lastChange.role === 'answer'
                ? `Updated from ${isProposer ? 'your' : `${pad.proposerName}'s`} answer to question ${c.lastChange.fromQuestion} (version ${c.version}).`
                : `Revised by ${c.lastChange.by || pad.preparedBy} (version ${c.version}).`}
              {c.lastChange.why ? ` ${c.lastChange.why}` : ''}
              {isProposer && c.status === 'open' ? ' Approve it, edit it, or restore the previous wording.' : ''}
            </p>
            {isProposer && c.previous && c.can.edit ? (
              <button className={`${btnQuiet} mt-1`} disabled={!!busy} onClick={() => act(`rs:${c.n}`, `cards/${c.n}/edit`, { proposedText: c.previous!.proposedText, rationale: c.previous!.rationale }, `Restored version ${c.previous!.version}'s wording.`)}>
                Restore the previous wording
              </button>
            ) : null}
          </div>
        ) : null}
        {c.status === 'declined' && c.declineReason ? <p className="mt-2 text-sm text-slate-400">Your reason: {c.declineReason}</p> : null}

        {editing[c.n] && c.can.edit ? (
          <div className="mt-3 space-y-2">
            <label className="block text-xs text-slate-400">Proposed text</label>
            <textarea className={field} rows={6} value={drafts[eKey] ?? c.proposedText} onChange={(e) => setDraft(eKey, e.target.value)} />
            <label className="block text-xs text-slate-400">Rationale</label>
            <textarea className={field} rows={4} value={drafts[rKey] ?? c.rationale} onChange={(e) => setDraft(rKey, e.target.value)} />
            <div className="flex gap-2">
              <button className={btnMain} disabled={!!busy} onClick={async () => { if (await act(eKey, `cards/${c.n}/edit`, { proposedText: drafts[eKey] ?? c.proposedText, rationale: drafts[rKey] ?? c.rationale }, isProposer ? 'Your version is saved. Approve it when you are happy with it.' : `Saved. ${pad.proposerName} will see the new version.`)) setEditing((x) => ({ ...x, [c.n]: false })); }}>
                {isProposer ? 'Save my version' : 'Save new version'}
              </button>
              <button className={btnQuiet} onClick={() => setEditing((x) => ({ ...x, [c.n]: false }))}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {c.can.edit && !c.can.decide && !editing[c.n] ? (
          <div className="mt-4">
            <button className={btnQuiet} onClick={() => setEditing((x) => ({ ...x, [c.n]: true }))}>
              Revise this proposal
            </button>
            <p className="mt-1 text-xs text-slate-400">Saves a new version. {pad.proposerName} still approves or declines it.</p>
          </div>
        ) : null}

        {c.can.decide && !editing[c.n] ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {c.status !== 'approved' ? (
              <button className={btnMain} disabled={!!busy} onClick={() => act(`ap:${c.n}`, `cards/${c.n}/decide`, { decision: 'approve' }, 'Approved for filing.')}>
                Approve for filing
              </button>
            ) : null}
            {c.can.edit ? (
              <button className={btnQuiet} onClick={() => setEditing((x) => ({ ...x, [c.n]: true }))}>
                Edit
              </button>
            ) : null}
            {c.status !== 'declined' ? (
              <>
                <input className={`${field} max-w-xs`} placeholder="Reason for declining (optional)" value={drafts[dKey] ?? ''} onChange={(e) => setDraft(dKey, e.target.value)} />
                <button className={btnQuiet} disabled={!!busy} onClick={() => act(`de:${c.n}`, `cards/${c.n}/decide`, { decision: 'decline', reason: drafts[dKey] || undefined }, 'Declined.')}>
                  Decline
                </button>
              </>
            ) : null}
            {c.status !== 'open' ? (
              <button className={btnQuiet} disabled={!!busy} onClick={() => act(`un:${c.n}`, `cards/${c.n}/decide`, { decision: 'undo' }, 'Back to not decided.')}>
                Undo
              </button>
            ) : null}
            <p className="w-full text-xs text-slate-400">{pad.copy.approve}</p>
          </div>
        ) : null}

        {roots.length || c.can.ask ? (
          <div className="mt-4 border-t border-slate-800 pt-3">
            <p className="text-xs uppercase tracking-wide text-slate-500">Questions about this proposal</p>
            {roots.map((root) => {
              const replies = c.notes.filter((n) => n.parentId === root.id);
              const yKey = `y:${root.id}`;
              const canReply = c.can.reply || isProposer || (!root.private && pad.viewer.roles.some((r) => r === 'coeditor' || r === 'steering'));
              return (
                <div key={root.id}>
                  <Notes notes={[root, ...replies]} />
                  <div className="ml-6 mt-2 flex flex-wrap gap-2">
                    {canReply ? (
                      <>
                        <input className={`${field} max-w-md`} placeholder="Reply" value={drafts[yKey] ?? ''} onChange={(e) => setDraft(yKey, e.target.value)} />
                        <button className={btnQuiet} disabled={!!busy || !(drafts[yKey] || '').trim()} onClick={async () => { if (await act(yKey, `cards/${c.n}/questions/${root.id}/replies`, { body: drafts[yKey] }, 'Reply sent.')) setDraft(yKey, ''); }}>
                          Reply
                        </button>
                      </>
                    ) : null}
                    {isProposer && root.private ? (
                      <button className={btnQuiet} disabled={!!busy} onClick={() => act(`sh:${root.id}`, `cards/${c.n}/questions/${root.id}/share`, {}, 'Shared with the workgroup.')}>
                        Share with the workgroup
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
            {c.can.ask ? (
              <div className="mt-2 space-y-2">
                <textarea className={field} rows={2} placeholder={`Ask ${pad.preparedBy} about this proposal. Only you and ${pad.preparedBy} see it unless you share it with the workgroup.`} value={drafts[qKey] ?? ''} onChange={(e) => setDraft(qKey, e.target.value)} />
                <button className={btnQuiet} disabled={!!busy || !(drafts[qKey] || '').trim()} onClick={async () => { if (await act(qKey, `cards/${c.n}/questions`, { body: drafts[qKey] }, `Sent to ${pad.preparedBy}.`)) setDraft(qKey, ''); }}>
                  Ask a question
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </article>
    );
  };

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10 text-slate-200">
      <header>
        <p className="text-sm text-emerald-300">Proposal pad · {pad.viewer.label === 'Proposer' ? 'for you' : `viewing as ${pad.viewer.label.toLowerCase()}`}</p>
        <h1 className="mt-1 text-3xl font-bold text-white">{pad.title}</h1>
        <p className="mt-2 text-slate-300">
          Prepared by {pad.preparedBy} for {pad.proposerName}
          {pad.window.label ? ` · ${pad.window.label} window` : ''}
          {pad.window.closesAt ? `, open until ${when(pad.window.closesAt)}` : ''}
          {pad.window.closed ? ' · closed' : ''}
        </p>
        {pad.intro ? <p className="mt-3 whitespace-pre-wrap text-slate-300">{pad.intro}</p> : null}
        <p className="mt-3 rounded-lg border border-amber-700/60 bg-amber-950/30 p-3 text-sm text-amber-100">
          Approving a proposal files it under your name. It does not put it in the book: the chapter&apos;s co-editors decide that,
          or the steering committee after the editorial freeze.
        </p>
        {flash ? (
          <p role="status" className={`mt-3 text-sm ${flash.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
            {flash.text}
          </p>
        ) : null}
      </header>

      <Step n={1} title="What you sent, and our evaluation">
        {pad.source.text || pad.source.title || pad.source.url ? (
          <div className={box}>
            <p className="font-semibold text-white">{pad.source.title || 'Your submission'}</p>
            {pad.source.text ? (
              <>
                <p className={`mt-2 whitespace-pre-wrap text-sm text-slate-300 ${showSource ? '' : 'line-clamp-5'}`}>{pad.source.text}</p>
                <button className="mt-1 text-sm text-sky-300 underline" onClick={() => setShowSource((s) => !s)}>
                  {showSource ? 'Show less' : 'Show all'}
                </button>
              </>
            ) : null}
            {pad.source.url ? (
              <p className="mt-2 text-sm">
                <a className="text-sky-300 underline" href={pad.source.url} target="_blank" rel="noopener noreferrer">
                  Open the original
                </a>
              </p>
            ) : null}
          </div>
        ) : null}
        {pad.evaluation.summary ? (
          <div className={box}>
            <p className="font-semibold text-white">Our evaluation</p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{pad.evaluation.summary}</p>
            {pad.evaluation.url ? (
              <p className="mt-2 text-sm">
                <a className="text-sky-300 underline" href={pad.evaluation.url} target="_blank" rel="noopener noreferrer">
                  Read the full evaluation
                </a>
              </p>
            ) : null}
          </div>
        ) : null}
      </Step>

      {pad.questions.length ? (
        <Step n={2} title="Open questions">
          <p className="text-sm text-slate-400">
            Questions the evaluation could not settle. {isProposer ? 'Your answers help the co-editors decide. ' : ''} The chapter&apos;s co-editors and the
            steering committee can read these and comment.
          </p>
          <ul className="space-y-3">{pad.questions.map(questionRow)}</ul>
        </Step>
      ) : null}

      <Step n={3} title={isProposer ? 'Your proposals' : 'The proposals'}>
        {groupCards(pad.cards).map((g, i) => (
          <div key={i} className="space-y-3">
            {g.label ? <h3 className="text-base font-semibold text-slate-300">{g.label}</h3> : null}
            {g.cards.map(cardView)}
          </div>
        ))}
      </Step>

      <Step n={4} title="Review and file">
        <ul className="space-y-1 text-sm text-slate-300">
          <li>Approved for filing: {summary.approved.length ? summary.approved.join(', ') : 'none yet'}</li>
          <li>Declined: {summary.declined.length ? summary.declined.join(', ') : 'none'}</li>
          <li>Not decided: {summary.open.length ? summary.open.join(', ') : 'none'}</li>
          <li>Already filed: {summary.filed.length ? summary.filed.join(', ') : 'none'}</li>
          <li>Open questions waiting for an answer: {summary.openQuestions}</li>
        </ul>
        <p className="text-sm text-slate-400">{pad.copy.file}</p>
        {isProposer ? (
          <button
            className={btnMain}
            disabled={!!busy || !pad.can.file}
            onClick={async () => {
              const data = await act('file', 'file', {}, 'Filed.');
              if (data && Array.isArray(data.results)) {
                const failed = data.results.filter((r: { filed: boolean }) => !r.filed);
                if (failed.length) {
                  setFlash({
                    ok: false,
                    text: `Not filed: ${failed.map((r: { n: number; error?: string }) => `proposal ${r.n} (${r.error === 'passage_not_found' ? 'the passage changed in the chapter; ask a question on the card' : r.error === 'editorial_freeze' ? 'the editorial freeze has started' : 'try again'})`).join('; ')}.`,
                  });
                }
              }
            }}
          >
            File my approved proposals{summary.approved.length ? ` (${summary.approved.length})` : ''}
          </button>
        ) : null}
      </Step>

      {summary.filed.length ? (
        <Step n={5} title="What happens next">
          <ul className="space-y-1 text-sm text-slate-300">
            {pad.cards
              .filter((c) => c.filed)
              .map((c) => (
                <li key={c.id}>
                  {c.n}. {c.title}:{' '}
                  <Link className="text-sky-300 underline" href={`/pads/proposals/${c.filed!.proposalId}`}>
                    {c.filed!.label}
                  </Link>
                  {c.filed!.reviewNote ? <span className="text-slate-400"> · {c.filed!.reviewNote}</span> : null}
                </li>
              ))}
          </ul>
          <p className="text-sm text-slate-400">You get an email when a filed proposal&apos;s status changes.</p>
        </Step>
      ) : null}
    </main>
  );
}
