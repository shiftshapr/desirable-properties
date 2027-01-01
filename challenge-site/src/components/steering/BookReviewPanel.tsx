'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ANSWER_LABEL,
  deadlineText,
  partName,
  readBookReview,
  sortParts,
  type BookReview,
  type ReleaseAnswer,
  type ReviewComment,
  type ReviewEdits,
} from '@/lib/book-review-core';
import { fetchWithFreshSignIn } from '@/lib/fetch-fresh-signin';

/**
 * The review of the edition in progress on /steering (Daveed, 30 Dec 2026): a steering member makes the PDF once
 * nothing is open; anyone signed in downloads it and comments until the deadline; steering members approve the whole
 * edition with a note and answer every comment; every edit made after the first PDF is listed; then one steering member
 * releases the edition, once Gov Hub finds nothing left to do.
 */
const API = '/api/steering/book-review';
const FIELD = 'rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500';
const PRIMARY =
  'rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60';
const QUIET = 'text-sm text-cyan-300 underline hover:text-cyan-200 disabled:opacity-60';

export default function BookReviewPanel({ initial, signedIn }: { initial: BookReview; signedIn: boolean }) {
  const [review, setReview] = useState(initial);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState<{ at: string; text: string } | null>(null);
  // A page refresh (a renewed sign-in, a vote below) brings a newer answer: take it.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setReview(initial);
  }

  const making = review.making?.state === 'requested' || review.making?.state === 'building';
  useEffect(() => {
    if (!making) return;
    // One question at a time, and none from a hidden tab: answers are slow to make, and they piled up (31 Dec 2026).
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      if (!document.hidden) {
        const res = await fetchWithFreshSignIn(API).catch(() => null);
        const next = res?.ok ? readBookReview(await res.json().catch(() => null)) : null;
        if (stopped) return;
        if (next) setReview(next);
      }
      timer = setTimeout(ask, 20_000);
    };
    timer = setTimeout(ask, 20_000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [making]);

  /** Send one action; Gov Hub answers with the round as it now stands. True when it worked. */
  async function act(at: string, path: string, method: 'POST' | 'DELETE', body?: object): Promise<boolean> {
    setBusy(at);
    setError(null);
    try {
      const res = await fetchWithFreshSignIn(`${API}${path}`, {
        method,
        ...(method === 'POST' ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) } : {}),
      });
      const data = await res.json().catch(() => ({}));
      const next = res.ok ? readBookReview(data) : null;
      if (next) setReview(next);
      else setError({ at, text: (data as { error?: string }).error || 'That did not work. Try again.' });
      return Boolean(next);
    } catch {
      setError({ at, text: 'Could not reach the server. Try again.' });
      return false;
    } finally {
      setBusy('');
    }
  }

  async function download() {
    setBusy('pdf');
    setError(null);
    const res = await fetchWithFreshSignIn(`${API}/pdf`, { method: 'HEAD' }).catch(() => null);
    setBusy('');
    if (res?.ok) window.location.assign(`${API}/pdf`);
    else setError({ at: 'pdf', text: res?.status === 401 ? 'Please sign in again to download it.' : 'The PDF could not be downloaded. Try again.' });
  }

  const problem = (at: string) => (error?.at === at ? <p className="mt-2 text-sm text-rose-300">{error.text}</p> : null);
  const { edition, pdf, viewerIsSteering: steering } = review;
  const deadline = deadlineText(review.commentsCloseAt);
  const open = review.openItems;

  return (
    <section id="book-review" className="mt-6 scroll-mt-24 rounded-xl border border-violet-700/60 bg-violet-950/20 p-5">
      <h2 className="text-xl font-bold text-white">Review {edition.label} of the book</h2>

      {pdf ? (
        <>
          <p className="mt-2 text-slate-200">
            The whole book is ready to read as a PDF: {pdf.pages} pages, {Math.max(1, Math.round(pdf.bytes / 1e6))} MB. It is a
            review draft, not the published book.{' '}
            {review.commentsOpen
              ? `Download it, read what you can, and comment here${deadline ? ` until ${deadline}` : ''}.`
              : `Comments closed${deadline ? ` on ${deadline}` : ''}.`}
          </p>
          {signedIn ? (
            <button type="button" onClick={download} disabled={busy === 'pdf'} className={`mt-4 ${PRIMARY}`}>
              {busy === 'pdf' ? 'Starting…' : 'Download the review PDF'}
            </button>
          ) : (
            <Link href="/login?next=%2Fsteering%23book-review" className={`mt-4 inline-block ${PRIMARY}`}>
              Sign in to download and comment
            </Link>
          )}
          {problem('pdf')}
        </>
      ) : (
        <p className="mt-2 text-slate-200">
          Once nothing is open for {edition.label}, the whole book is made into a PDF here, for anyone signed in to
          download and comment on{deadline ? ` until ${deadline}` : ''}.
        </p>
      )}

      {making ? (
        <p className="mt-4 text-sm text-amber-100" role="status">
          {review.making?.state === 'building'
            ? 'The PDF is being made and checked now. It appears here in a few minutes.'
            : 'The PDF has been asked for. It is made within about 20 minutes and appears here by itself.'}
        </p>
      ) : null}
      {review.making?.state === 'failed' ? (
        <p className="mt-4 text-sm text-rose-300">
          The last PDF could not be made.{review.making.reason ? ` Reason: ${review.making.reason}` : ''}
        </p>
      ) : null}
      {steering && !making ? (
        <div className="mt-4">
          <button
            type="button"
            disabled={open > 0 || busy === 'request'}
            onClick={() => act('request', '/request', 'POST')}
            className={pdf ? QUIET : PRIMARY}
          >
            {busy === 'request' ? 'Asking…' : pdf ? 'Make a new PDF from the current text' : 'Make the review PDF'}
          </button>
          {open > 0 ? (
            <p className="mt-2 text-sm text-slate-400">
              {open} {open === 1 ? 'proposal is' : 'proposals are'} still open below. The PDF can be made once nothing is open.
            </p>
          ) : null}
          {problem('request')}
        </div>
      ) : null}

      {pdf ? (
        <>
          <Approvals review={review} busy={busy} act={act} problem={problem} />
          <Comments review={review} signedIn={signedIn} busy={busy} act={act} problem={problem} />
          {signedIn ? <Edits edition={edition.id} /> : null}
          {review.release ? <Release label={edition.label} release={review.release} /> : null}
        </>
      ) : null}
    </section>
  );
}

type Act = (at: string, path: string, method: 'POST' | 'DELETE', body?: object) => Promise<boolean>;
type Part = { review: BookReview; busy: string; act: Act; problem: (at: string) => React.ReactNode };

function Approvals({ review, busy, act, problem }: Part) {
  const [note, setNote] = useState('');
  const mine = review.approvals?.find((a) => a.mine);
  return (
    <div className="mt-6 border-t border-slate-800 pt-5">
      <h3 className="font-semibold text-white">
        Steering approval: {review.approvalCount} of {review.approvalsNeeded} needed
      </h3>
      <ul className="mt-2 space-y-1 text-sm text-slate-200">
        {review.approvals?.map((a) => (
          <li key={`${a.name}-${a.createdAt}`}>
            <span className="font-medium text-emerald-200">{a.name} approved</span>
            {a.earlierPdf ? <span className="text-slate-400"> (before the text changed, so it does not count; they can approve the newest PDF)</span> : null}
            {a.note ? <span className="whitespace-pre-wrap">: {a.note}</span> : null}
          </li>
        ))}
      </ul>
      {review.viewerIsSteering ? (
        <div className="mt-3">
          <label className="block text-sm text-slate-300">
            Your note (optional)
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={6000} className={`mt-1 w-full ${FIELD}`} />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={busy === 'approval'}
              onClick={async () => (await act('approval', '/approval', 'POST', { note })) && setNote('')}
              className={PRIMARY}
            >
              {busy === 'approval' ? 'Saving…' : mine ? 'Approve again with this note' : `Approve ${review.edition.label}`}
            </button>
            {mine ? (
              <button type="button" disabled={busy === 'approval'} onClick={() => act('approval', '/approval', 'DELETE')} className={QUIET}>
                Take back my approval
              </button>
            ) : null}
          </div>
          {problem('approval')}
        </div>
      ) : null}
    </div>
  );
}

function Comments({ review, signedIn, busy, act, problem }: Part & { signedIn: boolean }) {
  const [part, setPart] = useState('');
  const [page, setPage] = useState('');
  const [body, setBody] = useState('');
  const waiting = review.comments?.filter((c) => !c.answer).length ?? 0;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (await act('comment', '/comments', 'POST', { body, rail_key: part, page })) {
      setBody('');
      setPage('');
    }
  }

  return (
    <div className="mt-6 border-t border-slate-800 pt-5">
      <h3 className="font-semibold text-white">
        Comments ({review.commentCount})
        {waiting && review.viewerIsSteering ? <span className="font-normal text-amber-200"> · {waiting} to answer</span> : null}
      </h3>
      {signedIn && review.commentsOpen ? (
        <form onSubmit={send} className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-3">
            <label className="text-sm text-slate-300">
              Part of the book
              <select value={part} onChange={(e) => setPart(e.target.value)} className={`mt-1 block ${FIELD}`}>
                <option value="">The whole book</option>
                {sortParts(review.pdf?.parts || []).map((k) => (
                  <option key={k} value={k}>
                    {partName(k)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-slate-300">
              Page (optional)
              <input value={page} onChange={(e) => setPage(e.target.value)} placeholder="212" maxLength={8} className={`mt-1 block w-28 ${FIELD}`} />
            </label>
          </div>
          <label className="block text-sm text-slate-300">
            Your comment
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={6000} required className={`mt-1 w-full ${FIELD}`} />
          </label>
          <button type="submit" disabled={busy === 'comment' || !body.trim()} className={PRIMARY}>
            {busy === 'comment' ? 'Sending…' : 'Send comment'}
          </button>
          {problem('comment')}
        </form>
      ) : null}
      <ul className="mt-4 divide-y divide-slate-800">
        {review.comments?.map((c) => (
          <CommentRow key={c.id} c={c} review={review} busy={busy} act={act} problem={problem} />
        ))}
      </ul>
    </div>
  );
}

function CommentRow({ c, review, busy, act, problem }: Part & { c: ReviewComment }) {
  const [answering, setAnswering] = useState(false);
  const [answer, setAnswer] = useState<keyof typeof ANSWER_LABEL>(c.answer || 'changed');
  const [note, setNote] = useState(c.answerNote || '');
  const where = [c.railKey ? partName(c.railKey) : 'The whole book', c.page ? `page ${c.page}` : null].filter(Boolean).join(', ');
  return (
    <li className="py-3 text-sm">
      <p className="text-slate-400">
        <span className="font-medium text-white">{c.name}</span> · {where}
      </p>
      <p className="mt-1 whitespace-pre-wrap break-words text-slate-200">{c.body}</p>
      {c.answer ? (
        <p className="mt-2 whitespace-pre-wrap break-words rounded-md bg-slate-900/70 px-3 py-2 text-slate-200">
          <span className="font-semibold text-emerald-200">{ANSWER_LABEL[c.answer]}</span> ({c.answeredBy}): {c.answerNote}
        </p>
      ) : null}
      <div className="mt-1 flex flex-wrap gap-4">
        {c.mine && !c.answer ? (
          <button type="button" disabled={busy === c.id} onClick={() => act(c.id, `/comments/${c.id}`, 'DELETE')} className={QUIET}>
            Remove
          </button>
        ) : null}
        {review.viewerIsSteering && !answering ? (
          <button type="button" onClick={() => setAnswering(true)} className={QUIET}>
            {c.answer ? 'Change the answer' : 'Answer'}
          </button>
        ) : null}
      </div>
      {answering ? (
        <form
          className="mt-2 space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act(c.id, `/comments/${c.id}/answer`, 'POST', { answer, note })) setAnswering(false);
          }}
        >
          <select aria-label="What was done" value={answer} onChange={(e) => setAnswer(e.target.value as keyof typeof ANSWER_LABEL)} className={FIELD}>
            {Object.entries(ANSWER_LABEL).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <textarea
            aria-label="What was changed, or why not"
            placeholder="What was changed, or why not"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            required
            maxLength={6000}
            className={`w-full ${FIELD}`}
          />
          <div className="flex gap-4">
            <button type="submit" disabled={busy === c.id || !note.trim()} className={PRIMARY}>
              Save the answer
            </button>
            <button type="button" onClick={() => setAnswering(false)} className={QUIET}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
      {problem(c.id)}
    </li>
  );
}

/** Every edit since the first review PDF, read when someone opens it. */
function Edits({ edition }: { edition: string }) {
  const [edits, setEdits] = useState<ReviewEdits | null>(null);
  const [failed, setFailed] = useState(false);
  async function load() {
    setFailed(false);
    const res = await fetchWithFreshSignIn(`${API}/changes`).catch(() => null);
    const data = res?.ok ? ((await res.json().catch(() => null)) as { changes?: ReviewEdits } | null) : null;
    if (data?.changes) setEdits(data.changes);
    else setFailed(true);
  }
  return (
    <details className="mt-6 border-t border-slate-800 pt-5" onToggle={(e) => e.currentTarget.open && load()}>
      <summary className="cursor-pointer font-semibold text-white">Edits made since the first review PDF</summary>
      {edition === '1.1' ? (
        <p className="mt-2 text-sm text-slate-300">
          <a href="/v1-1/changes" className="text-cyan-300 underline hover:text-cyan-200">Why each change was made, and who raised it</a>
        </p>
      ) : null}
      {failed ? <p className="mt-2 text-sm text-rose-300">The edits could not be read. Close this and open it again.</p> : null}
      {!edits && !failed ? <p className="mt-2 text-sm text-slate-400">Reading…</p> : null}
      {edits && !edits.length ? <p className="mt-2 text-sm text-slate-400">None. The text is the same as in the PDF.</p> : null}
      {edits?.map((part) => (
        <div key={part.railKey} className="mt-4">
          <h4 className="font-semibold text-violet-200">{partName(part.railKey)}</h4>
          <ul className="mt-2 space-y-3">
            {part.edits.map((x, i) => (
              <li key={i} className="rounded-lg border border-slate-800 bg-slate-900/40 p-3 text-sm">
                {x.under ? <p className="mb-1 text-slate-400">{x.under}</p> : null}
                {x.before ? <p className="whitespace-pre-wrap break-words text-rose-200/90"><b>Before:</b> {x.before}</p> : null}
                {x.after ? <p className="mt-1 whitespace-pre-wrap break-words text-emerald-200"><b>After:</b> {x.after}</p> : null}
                {!x.after ? <p className="mt-1 text-slate-400">Removed.</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </details>
  );
}

/** Publish the edition. Gov Hub publishes drafts for up to 40 seconds a request, so ask until it says it is released. */
function Release({ label, release }: { label: string; release: NonNullable<BookReview['release']> }) {
  const [sure, setSure] = useState(false);
  const [state, setState] = useState<{ left: number } | null>(null);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');

  async function run() {
    setError('');
    setState({ left: release.draftsLeft });
    try {
      for (let i = 0; i < 20; i++) {
        const res = await fetchWithFreshSignIn(`${API}/release`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirm: 'release' }),
        });
        const data = (await res.json().catch(() => ({}))) as Partial<ReleaseAnswer> & { error?: string };
        if (!res.ok) throw new Error(data.error || 'The release stopped part way. Press the button again to go on.');
        if (data.released) return setDone(data.released);
        setState({ left: data.draftsLeft ?? 0 });
      }
      throw new Error('The release is not finished. Press the button again to go on.');
    } catch (e) {
      setError(e instanceof TypeError ? 'Could not reach the server. Press the button again to go on.' : (e as Error).message);
    } finally {
      setState(null);
    }
  }

  return (
    <div id="release" className="mt-6 scroll-mt-24 border-t border-slate-800 pt-5">
      <h3 className="font-semibold text-white">Publish {label}</h3>
      {done ? (
        <p className="mt-2 text-emerald-200" role="status">
          {label} is published. The website and the final PDFs follow by themselves, usually within an hour.
        </p>
      ) : release.blockers.length ? (
        <>
          <p className="mt-2 text-sm text-slate-300">Before it can be published:</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-slate-200">
            {release.blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-slate-200">
            Everything is settled. This publishes the {release.draftsLeft} changed {release.draftsLeft === 1 ? 'part' : 'parts'} of the
            book and closes {label}. It cannot be undone; later changes go into the next version.
          </p>
          <label className="mt-3 flex items-center gap-2 text-sm text-slate-200">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="h-4 w-4" />
            Publish {label} now
          </label>
          <button type="button" disabled={!sure || Boolean(state)} onClick={run} className={`mt-3 ${PRIMARY}`}>
            {state ? `Publishing, ${state.left} ${state.left === 1 ? 'part' : 'parts'} to go…` : `Publish ${label}`}
          </button>
          {state ? <p className="mt-2 text-sm text-slate-400">Keep this page open.</p> : null}
        </>
      )}
      {error ? <p className="mt-2 text-sm text-rose-300">{error}</p> : null}
    </div>
  );
}
