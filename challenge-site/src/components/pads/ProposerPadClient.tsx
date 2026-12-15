'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { refreshSessionIdToken } from '@/lib/web3auth-login';
import {
  cardDiff,
  changeKind,
  passageHref,
  groupCards,
  redraftPending,
  reviewSummary,
  suggestionSource,
  questionSourceLine,
  answerBody,
  claimPostTarget,
  SIGN_IN_COPY,
  SIGN_IN_AGAIN_COPY,
  isClaimantOnly,
  isVisitor,
  STATUS_LABEL,
  type PadClaimView,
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
      <p className="mt-3">{SIGN_IN_COPY.intro}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5">
        <li>{SIGN_IN_COPY.emailed}</li>
        <li>{SIGN_IN_COPY.substack}</li>
      </ul>
      <p className="mt-3 text-sm text-slate-400">{SIGN_IN_COPY.privacy}</p>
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
      <p className="mt-3">{SIGN_IN_AGAIN_COPY}</p>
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

/**
 * Claiming a Substack author's pad (Canopi PROPOSAL_PAD_SPEC.md section F). The author asks for a one-time code and
 * posts it from their Substack account; the preparer sees it there and verifies the claim with the link.
 */
function ClaimPanel({
  claim,
  preparer,
  claimantOnly,
  visitor,
  slug,
  preparedBy,
  busy,
  act,
  closesAt,
}: {
  claim: PadClaimView;
  preparer: boolean;
  claimantOnly: boolean;
  visitor: boolean;
  slug: string;
  closesAt: string | null;
  preparedBy: string;
  busy: string | null;
  act: (key: string, path: string, body?: Record<string, unknown>, ok?: string) => Promise<unknown>;
}) {
  const [evidence, setEvidence] = useState<Record<string, string>>({});
  const target = claimPostTarget(claim);
  const mine = claim.mine;
  if (visitor) {
    if (!claim.open) return null;
    return (
      <div className="mt-3 rounded-lg border border-violet-700/60 bg-violet-950/30 p-3 text-sm text-violet-100">
        <p className="font-semibold text-white">Is this your Substack post? Claim this pad</p>
        <p className="mt-1">
          These proposals were drafted from what {`@${claim.handle} `}wrote on Substack. Anyone can read them here. To answer the
          questions and have the proposals filed under your name, claim the pad: sign in with any email address (you get a
          one-time code, no password), press &ldquo;get my code&rdquo;, and post that code as a reply{' '}
          {target ? (
            <a className="text-sky-300 underline" href={target} target="_blank" rel="noopener noreferrer">
              {claim.commentUrl ? `to ${preparedBy}'s comment on your post` : 'on your post'}
            </a>
          ) : (
            `to ${preparedBy}'s comment on your post`
          )}
          .{closesAt ? ` Claim it by ${when(closesAt)}: after that, the proposals are filed as drafted, with a link to your post.` : ''}
        </p>
        <p className="mt-2">
          <a className={btnMain} href={signInHref(slug)}>
            Sign in to claim
          </a>
        </p>
      </div>
    );
  }
  if (claimantOnly && claim.open) {
    return (
      <div className="mt-3 rounded-lg border border-violet-700/60 bg-violet-950/30 p-3 text-sm text-violet-100">
        <p className="font-semibold text-white">Is this your Substack post? Claim this pad</p>
        <p className="mt-1">
          These proposals were drafted from what {`@${claim.handle} `}wrote on Substack. You can read everything here. To answer the
          questions and approve, edit or decline the proposals, show us the post is yours: get a code, then post it from your
          Substack account.
          {closesAt ? ` Claim it by ${when(closesAt)}: after that, the proposals are filed as drafted, with a link to your post.` : ''}
        </p>
        {mine && mine.status === 'pending' ? (
          <div className="mt-2 space-y-1">
            <p>
              Your code: <span className="rounded bg-slate-950 px-2 py-0.5 font-mono text-base text-white">{mine.code}</span>
            </p>
            <p>
              Post it as a reply {target ? (
                <a className="text-sky-300 underline" href={target} target="_blank" rel="noopener noreferrer">
                  {claim.commentUrl ? `to ${preparedBy}'s comment on your post` : 'on your post'}
                </a>
              ) : (
                `to ${preparedBy}'s comment on your post`
              )}{' '}
              from your Substack account, or in a Substack Note. Once {preparedBy} sees it there, this pad becomes yours and you
              can decide on each proposal. The code works until {when(mine.expiresAt)}.
            </p>
          </div>
        ) : (
          <>
            {mine && mine.status === 'expired' ? <p className="mt-2 text-amber-200">Your last code expired. Get a new one.</p> : null}
            {mine && mine.status === 'rejected' ? <p className="mt-2 text-amber-200">Your last claim was not accepted.</p> : null}
            {claim.can?.request ? (
              <button className={`${btnMain} mt-2`} disabled={!!busy} onClick={() => act('claim', 'claim', {}, 'Here is your code.')}>
                This is my post: get my code
              </button>
            ) : null}
          </>
        )}
      </div>
    );
  }
  if (!preparer) return null;
  const claims = claim.claims || [];
  return (
    <div className="mt-3 rounded-lg border border-violet-700/60 bg-violet-950/30 p-3 text-sm text-violet-100">
      <p className="font-semibold text-white">
        Claiming by @{claim.handle} · {claim.claimed ? 'claimed' : 'not claimed yet'}
      </p>
      {!claim.claimed ? (
        <p className="mt-1">
          Only you see this box. To take over the pad, @{claim.handle} presses &ldquo;get my code&rdquo; on this page, then
          replies on Substack with that code. Their request shows up below. When you see their reply, paste its link next to
          the code and press Verify.
        </p>
      ) : null}
      {target ? (
        <p className="mt-1">
          They will post the code as a reply to your comment at{' '}
          <a className="text-sky-300 underline" href={target} target="_blank" rel="noopener noreferrer">
            {target}
          </a>{' '}
          (or in a Substack Note). Before you verify, check the reply really comes from @{claim.handle}.
        </p>
      ) : null}
      {claims.length === 0 ? <p className="mt-1 text-violet-200/80">@{claim.handle} hasn&apos;t asked for a code yet, so there is nothing to do.</p> : null}
      <ul className="mt-2 space-y-2">
        {claims.map((c) => (
          <li key={c.id} className="rounded border border-slate-700 p-2">
            <p>
              <span className="font-mono text-white">{c.code}</span> · {c.name || 'Member'} ({c.email}) · {c.status}
              {c.decidedBy ? ` by ${c.decidedBy}` : ''}
              {c.evidenceUrl ? (
                <>
                  {' · '}
                  <a className="text-sky-300 underline" href={c.evidenceUrl} target="_blank" rel="noopener noreferrer">
                    evidence
                  </a>
                </>
              ) : null}
            </p>
            {c.status === 'pending' && claim.open ? (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <input
                  className={`${field} max-w-md`}
                  placeholder="https link to the reply or Note with this code"
                  value={evidence[c.id] || ''}
                  onChange={(e) => setEvidence((m) => ({ ...m, [c.id]: e.target.value }))}
                />
                <button
                  className={btnMain}
                  disabled={!!busy || !(evidence[c.id] || '').startsWith('https://')}
                  onClick={() => act(`verify-${c.id}`, `claims/${c.id}/verify`, { evidenceUrl: evidence[c.id] }, 'Claim verified. The pad is theirs.')}
                >
                  Verify
                </button>
                <button className={btnQuiet} disabled={!!busy} onClick={() => act(`reject-${c.id}`, `claims/${c.id}/reject`, {}, 'Claim turned down.')}>
                  Turn down
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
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
  // Per question: the answer box is open after "No" (asks what they meant) or "Write an answer instead".
  const [answerMode, setAnswerMode] = useState<Record<number, 'no' | 'write' | undefined>>({});
  const base = `/api/pads/propose/${encodeURIComponent(slug)}`;
  const polls = useRef(0);

  // While a card is being redrafted from an answer (about a minute), refresh quietly until the suggestion is in.
  const pending = state.kind === 'ready' && redraftPending(state.pad);
  useEffect(() => {
    if (!pending) {
      polls.current = 0;
      return;
    }
    if (polls.current >= 40) return;
    const t = setTimeout(() => {
      polls.current += 1;
      fetchWithFreshToken(`${base}/`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.pad) setState({ kind: 'ready', pad: data.pad as ProposerPad });
        })
        .catch(() => undefined);
    }, 5000);
    return () => clearTimeout(t);
  }, [pending, base, state]);

  // Signed out, Gov Hub still answers for an open Substack author's pad (read-only, owner 12 Dec 2026: people must
  // see the pad before being asked to sign in). Other pads answer 401, and then we ask them to sign in.
  useEffect(() => {
    if (!checked) return;
    let cancelled = false;
    (user ? fetchWithFreshToken(`${base}/`, { cache: 'no-store' }) : fetch(`${base}/`, { cache: 'no-store' }))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.status === 401) setState({ kind: user ? 'expired' : 'signin' });
        else if (res.status === 404) setState({ kind: user ? 'missing' : 'signin' });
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
        {questionSourceLine(q.source, isProposer) ? (
          <p className="mt-1 text-xs italic text-slate-400">{questionSourceLine(q.source, isProposer)}</p>
        ) : null}
        {q.answer ? (
          <div className="mt-2 rounded-lg bg-slate-950/60 p-2 text-sm">
            <p className="text-xs text-slate-400">{pad.proposerName}&apos;s answer · {when(q.answeredAt)}</p>
            <p className="mt-1 whitespace-pre-wrap text-slate-200">{q.answer}</p>
          </div>
        ) : null}
        {/* Yes / No, with "write an answer instead" (Daveed, 7 Dec 2026). Questions are written so that Yes means the
            card already reads the proposer right, so Yes changes nothing. No opens the box: the proposals are
            redrafted only from the words they add, never from a guess. */}
        {q.can.answer ? (
          <div className="mt-2 space-y-2">
            {!answerMode[q.n] ? (
              <div className="flex flex-wrap items-center gap-2">
                <button className={btnMain} disabled={!!busy} onClick={() => act(aKey, `questions/${q.n}/answer`, answerBody('yes', ''), 'Answered Yes. The proposals stay as they are.')}>
                  Yes
                </button>
                <button className={btnQuiet} disabled={!!busy} onClick={() => setAnswerMode((m) => ({ ...m, [q.n]: 'no' }))}>
                  No
                </button>
                <button className="text-sm text-sky-300 underline" onClick={() => setAnswerMode((m) => ({ ...m, [q.n]: 'write' }))}>
                  {q.answer ? 'Change my answer in words' : 'Write an answer instead'}
                </button>
              </div>
            ) : (
              <>
                <textarea
                  className={field}
                  rows={3}
                  placeholder={answerMode[q.n] === 'no' ? 'What did you mean? The proposals are updated from what you write here.' : 'Your answer. Saving it updates the proposals this question bears on.'}
                  value={drafts[aKey] ?? ''}
                  onChange={(e) => setDraft(aKey, e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    className={btnMain}
                    disabled={!!busy || (answerMode[q.n] === 'write' && !(drafts[aKey] || '').trim())}
                    onClick={async () => {
                      const words = (drafts[aKey] || '').trim();
                      const choice = answerMode[q.n] === 'no' ? 'no' : null;
                      const cards = q.affects.length ? `proposal${q.affects.length > 1 ? 's' : ''} ${q.affects.join(', ')}` : 'the proposals';
                      const ok = choice === 'no' && !words
                        ? `Answered No. ${pad.preparedBy} will look at ${cards}.`
                        : `Answer saved. Updating ${cards} from your words; the new wording appears on the proposal in about a minute.`;
                      if (await act(aKey, `questions/${q.n}/answer`, answerBody(choice, words), ok)) {
                        setDraft(aKey, '');
                        setAnswerMode((m) => ({ ...m, [q.n]: undefined }));
                      }
                    }}
                  >
                    {answerMode[q.n] === 'no' ? ((drafts[aKey] || '').trim() ? 'Answer No, with this' : 'Answer No') : 'Save answer'}
                  </button>
                  <button className={btnQuiet} onClick={() => setAnswerMode((m) => ({ ...m, [q.n]: undefined }))}>
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        ) : null}
        <Notes notes={q.comments} />
        {/* The proposer has one box, the answer (saving again revises it and updates the proposals again); a second
            "comment" box beside it confused (Daveed, 7 Dec 2026). Everyone else comments. */}
        {q.can.comment && !q.can.answer ? (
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

  const suggestionView = (c: PadCard) => {
    const s = c.suggestion;
    const uKey = `u:${c.n}`;
    const pKey = `p:${c.n}`;
    const redraftBtn = c.can.redraft ? (
      <button className={btnQuiet} disabled={!!busy} onClick={() => act(`rd:${c.n}`, `cards/${c.n}/redraft`, {}, 'Redrafting from your answers and the discussion. The new wording appears here in about a minute.')}>
        Redraft from the answers
      </button>
    ) : null;
    const suggestForm = c.can.suggest ? (
      <details className="mt-2">
        <summary className="cursor-pointer text-sm text-sky-300">Revise this proposal</summary>
        <div className="mt-2 space-y-2">
          <textarea className={field} rows={5} value={drafts[pKey] ?? c.proposedText} onChange={(e) => setDraft(pKey, e.target.value)} />
          <input className={field} placeholder="A note to the proposer (optional)" value={drafts[`${pKey}:n`] ?? ''} onChange={(e) => setDraft(`${pKey}:n`, e.target.value)} />
          <button className={btnQuiet} disabled={!!busy || !(drafts[pKey] ?? '').trim()} onClick={async () => { if (await act(pKey, `cards/${c.n}/suggestions`, { proposedText: drafts[pKey], explanation: drafts[`${pKey}:n`] || undefined }, `Revision saved; ${pad.proposerName} is emailed.`)) { setDraft(pKey, ''); setDraft(`${pKey}:n`, ''); } }}>
            Save the revision
          </button>
        </div>
      </details>
    ) : null;
    if (!s) {
      return redraftBtn || suggestForm ? <div className="mt-3 flex flex-wrap items-start gap-2">{redraftBtn}{suggestForm}</div> : null;
    }
    const frame = 'mt-4 rounded-lg border p-3';
    if (s.status === 'queued' || s.status === 'running') {
      return (
        <div className={`${frame} border-sky-800 bg-sky-950/30 text-sm text-sky-100`} role="status">
          {suggestionSource(s).replace('Suggested', 'Updating')}: rewriting this proposal now. The new wording appears here in about a minute.
        </div>
      );
    }
    if (s.status === 'failed') {
      return (
        <div className={`${frame} border-slate-700 text-sm text-slate-300`}>
          The automatic redraft did not work this time. It will try again{isProposer ? `, and ${pad.preparedBy} has been told` : ''}.
          <div className="mt-2 flex flex-wrap gap-2">{redraftBtn}{suggestForm}</div>
        </div>
      );
    }
    const dismiss = (label: string) => (
      <button className={btnQuiet} disabled={!!busy} onClick={() => act(`dm:${c.n}`, `cards/${c.n}/suggestions/${s.id}/dismiss`, {}, 'Kept your current wording.')}>
        {label}
      </button>
    );
    if (s.status === 'held') {
      // Only the preparer sees this (Gov Hub hides held redrafts from everyone else).
      const heldDiff = cardDiff({ patchMode: 'replace', originalText: c.proposedText, proposedText: s.proposedText || '' });
      return (
        <div className={`${frame} border-amber-700 bg-amber-950/20 text-sm`}>
          <p className="text-xs uppercase tracking-wide text-amber-300">
            Held for you: {suggestionSource(s).replace('Suggested', 'redrafted').toLowerCase()} · {pad.proposerName} has not seen it
          </p>
          <p className="mt-1 text-amber-100">
            It uses words that are not in {pad.proposerName}&apos;s text, answers, the comments, the proposal or the chapter
            {s.heldTerms?.length ? `: ${s.heldTerms.join(', ')}` : ''}. Release it only if those words belong.
          </p>
          <p className="mt-2 whitespace-pre-wrap leading-relaxed">
            {heldDiff.map((op, i) =>
              op.type === 'equal' ? (
                <span key={i} className="text-slate-200">{op.text}</span>
              ) : op.type === 'del' ? (
                <del key={i} className="bg-rose-950/60 text-rose-300">{op.text}</del>
              ) : (
                <ins key={i} className="bg-emerald-950/60 text-emerald-200 no-underline">{op.text}</ins>
              ),
            )}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className={btnQuiet} disabled={!!busy} onClick={() => act(`rl:${c.n}`, `cards/${c.n}/suggestions/${s.id}/release`, {}, `Released to ${pad.proposerName}.`)}>
              Release it
            </button>
            {dismiss('Dismiss it')}
          </div>
        </div>
      );
    }
    if (s.status === 'applied') {
      return (
        <div className={`${frame} border-emerald-700 bg-emerald-950/20 text-sm`}>
          <p className="text-xs uppercase tracking-wide text-emerald-300">
            {s.byRole === 'preparer' ? `Revised by ${s.byName || pad.preparedBy}` : `Updated from ${s.questionN ? (isProposer ? `your answer to question ${s.questionN}` : `the answer to question ${s.questionN}`) : 'the answers'}`} · now version {c.version}
          </p>
          {s.explanation ? <p className="mt-1 text-slate-200">{s.explanation}</p> : null}
          {isProposer ? (
            <>
              <p className="mt-1 text-slate-400">The change above shows the new wording. Approve it, edit it, or go back to the wording before this update.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button className={btnQuiet} disabled={!!busy} onClick={() => act(`rs:${c.n}`, `cards/${c.n}/suggestions/${s.id}/restore`, {}, 'The previous wording is back.')}>
                  Restore the previous wording
                </button>
                {dismiss('OK, hide this note')}
              </div>
            </>
          ) : null}
        </div>
      );
    }
    if (s.status === 'no_change') {
      return (
        <div className={`${frame} border-slate-700 text-sm text-slate-300`}>
          <p className="text-xs uppercase tracking-wide text-slate-500">{suggestionSource(s)}</p>
          <p className="mt-1">{s.explanation || 'The answers do not change the wording of this proposal.'}</p>
          {isProposer || c.can.reply ? <div className="mt-2 flex flex-wrap gap-2">{dismiss('OK')}{redraftBtn}</div> : null}
          {suggestForm}
        </div>
      );
    }
    const sugDiff = cardDiff({ patchMode: 'replace', originalText: c.proposedText, proposedText: s.proposedText || '' });
    const editingSug = editing[-c.n];
    return (
      <div className={`${frame} border-emerald-700 bg-emerald-950/20`}>
        <p className="text-xs uppercase tracking-wide text-emerald-300">
          {suggestionSource(s)} · a new wording{s.automatic ? ', drafted automatically' : ''}
        </p>
        {s.explanation ? <p className="mt-1 text-sm text-slate-200">{s.explanation}</p> : null}
        {s.stale ? <p className="mt-1 text-xs text-amber-300">The proposal was edited after this was drafted; compare before using it.</p> : null}
        <p className="mt-2 text-xs text-slate-400">Changes against the current wording:</p>
        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">
          {sugDiff.map((op, i) =>
            op.type === 'equal' ? (
              <span key={i} className="text-slate-200">{op.text}</span>
            ) : op.type === 'del' ? (
              <del key={i} className="bg-rose-950/60 text-rose-300">{op.text}</del>
            ) : (
              <ins key={i} className="bg-emerald-950/60 text-emerald-200 no-underline">{op.text}</ins>
            ),
          )}
        </p>
        {s.rationale && s.rationale !== c.rationale ? (
          <>
            <p className="mt-2 text-xs text-slate-400">New rationale</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">{s.rationale}</p>
          </>
        ) : null}
        {c.can.useSuggestion && editingSug ? (
          <div className="mt-2 space-y-2">
            <textarea className={field} rows={6} value={drafts[uKey] ?? s.proposedText ?? ''} onChange={(e) => setDraft(uKey, e.target.value)} />
            <div className="flex gap-2">
              <button className={btnMain} disabled={!!busy} onClick={async () => { if (await act(uKey, `cards/${c.n}/suggestions/${s.id}/use`, { proposedText: drafts[uKey] ?? s.proposedText }, 'Your edited version is saved. Approve it when you are happy with it.')) { setDraft(uKey, ''); setEditing((x) => ({ ...x, [-c.n]: false })); } }}>
                Use my edited version
              </button>
              <button className={btnQuiet} onClick={() => setEditing((x) => ({ ...x, [-c.n]: false }))}>Cancel</button>
            </div>
          </div>
        ) : c.can.useSuggestion ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button className={btnMain} disabled={!!busy} onClick={() => act(`us:${c.n}`, `cards/${c.n}/suggestions/${s.id}/use`, {}, 'The new wording is now your proposal. Approve it when you are happy with it.')}>
              Use this wording
            </button>
            <button className={btnQuiet} onClick={() => setEditing((x) => ({ ...x, [-c.n]: true }))}>Edit it first</button>
            {dismiss('Keep my current wording')}
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-400">Waiting for {pad.proposerName} to use it or keep the current wording.</p>
        )}
      </div>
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
        {suggestionView(c)}
        {c.status === 'declined' && c.declineReason ? <p className="mt-2 text-sm text-slate-400">Your reason: {c.declineReason}</p> : null}

        {editing[c.n] && c.can.edit ? (
          <div className="mt-3 space-y-2">
            <label className="block text-xs text-slate-400">Proposed text</label>
            <textarea className={field} rows={6} value={drafts[eKey] ?? c.proposedText} onChange={(e) => setDraft(eKey, e.target.value)} />
            <label className="block text-xs text-slate-400">Rationale</label>
            <textarea className={field} rows={4} value={drafts[rKey] ?? c.rationale} onChange={(e) => setDraft(rKey, e.target.value)} />
            <div className="flex gap-2">
              <button className={btnMain} disabled={!!busy} onClick={async () => { if (await act(eKey, `cards/${c.n}/edit`, { proposedText: drafts[eKey] ?? c.proposedText, rationale: drafts[rKey] ?? c.rationale }, 'Your version is saved. Approve it when you are happy with it.')) setEditing((x) => ({ ...x, [c.n]: false })); }}>
                Save my version
              </button>
              <button className={btnQuiet} onClick={() => setEditing((x) => ({ ...x, [c.n]: false }))}>
                Cancel
              </button>
            </div>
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
        <p className="text-sm text-emerald-300">Proposal pad · {pad.viewer.label === 'Proposer' ? 'for you' : isClaimantOnly(pad.viewer.roles) && pad.claim ? `for @${pad.claim.handle}` : isVisitor(pad.viewer.roles) ? 'read-only' : `viewing as ${pad.viewer.label.toLowerCase()}`}</p>
        <h1 className="mt-1 text-3xl font-bold text-white">{pad.title}</h1>
        <p className="mt-2 text-slate-300">
          Prepared by {pad.preparedBy} for {pad.proposerName}
          {pad.window.label ? ` · ${pad.window.label} window` : ''}
          {pad.window.closesAt ? `, open until ${when(pad.window.closesAt)}` : ''}
          {pad.window.closed ? ' · closed' : ''}
        </p>
        {pad.draft ? (
          <div className="mt-3 rounded-lg border border-sky-700/60 bg-sky-950/30 p-3 text-sm text-sky-100">
            <p>
              This pad is a draft. Only you can see it. Read every question against {pad.proposerName}&apos;s own text, then
              open the pad to them. Send the link only after that.
            </p>
            {pad.can.approve ? (
              <button className={`${btnMain} mt-2`} disabled={!!busy} onClick={() => act('approve-pad', 'approve', {}, `The pad is open to ${pad.proposerName}.`)}>
                Approve and open to {pad.proposerName}
              </button>
            ) : null}
          </div>
        ) : null}
        {pad.claim ? (
          <ClaimPanel
            claim={pad.claim}
            preparer={pad.viewer.roles.includes('preparer')}
            claimantOnly={isClaimantOnly(pad.viewer.roles)}
            visitor={isVisitor(pad.viewer.roles)}
            slug={slug}
            preparedBy={pad.preparedBy}
            closesAt={pad.window?.closesAt ?? null}
            busy={busy}
            act={act}
          />
        ) : null}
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
            Each question asks about something {isProposer ? 'you' : 'the proposer'} wrote, or about how a proposal narrows it. {isProposer ? 'Yes keeps the proposals as they are. No, or an answer in words, updates the proposals it bears on: you see what changed on each proposal, and you can approve it, edit it, or restore the previous wording. ' : ''} The chapter&apos;s co-editors and the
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
                    text: `Not filed: ${failed.map((r: { n: number; error?: string }) => `proposal ${r.n} (${r.error === 'passage_not_found' ? 'the passage changed in the chapter; ask a question on the proposal' : r.error === 'editorial_freeze' ? 'the editorial freeze has started' : 'try again'})`).join('; ')}.`,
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
