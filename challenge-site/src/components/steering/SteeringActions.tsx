'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { readFullText } from '@/components/steering/v11-full-text';
import { fetchWithFreshSignIn } from '@/lib/fetch-fresh-signin';
import { addsText, repeatsPassage } from '@/lib/v11-refit-core';
import { isLaterVersion, steeringSteps, versionAfter, type SteeringStep, type V11Item } from '@/lib/v11-steering-core';

/**
 * What a steering member can do with one proposal, the same on /steering and on its pad (owner, 29 Dec 2026): vote
 * where the committee decides, fit a proposal to text that has changed, comment on a vote already given, and move it to
 * a later version. Gov Hub checks every step.
 */
const LABEL: Record<SteeringStep, string> = {
  accept: 'Vote to accept',
  edit: 'Accept with changes',
  decline: 'Vote to decline',
  refit: 'Fit it to the new text',
  comment: 'Add a comment to your vote',
  hold: 'Move to a later version',
};

/** The same steps for someone who has voted: saving one replaces their vote. */
const CHANGE_LABEL: Partial<Record<SteeringStep, string>> = {
  accept: 'Change your vote to accept',
  edit: 'Change your vote: accept with changes',
  decline: 'Change your vote to decline',
};

const TONE: Record<SteeringStep, string> = {
  accept: 'bg-emerald-600 text-white hover:bg-emerald-500',
  edit: 'border border-teal-600 text-teal-100 hover:bg-teal-900/40',
  decline: 'border border-rose-700 text-rose-200 hover:bg-rose-950/40',
  refit: 'border border-amber-600 text-amber-100 hover:bg-amber-950/40',
  comment: 'border border-slate-600 text-slate-100 hover:border-cyan-500',
  hold: 'border border-slate-600 text-slate-100 hover:border-cyan-500',
};

const FIELD = 'w-full rounded-md border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none';

type Result = { ok: boolean; text: string } | null;

async function send(url: string, method: 'POST' | 'DELETE', body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const res = await fetchWithFreshSignIn(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!res) throw new Error('Could not reach the server. Try again.');
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(String(data.error || `Gov Hub said no (${res.status}).`));
  return data;
}

export default function SteeringActions({
  ml,
  item,
  current,
  onChanged,
}: {
  ml: string;
  item: V11Item;
  /** The version in progress. */
  current: string;
  /** The pad reloads its own copy of the item; /steering is refreshed by the router. */
  onChanged?: () => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState<SteeringStep | null>(null);
  const [note, setNote] = useState('');
  const [text, setText] = useState('');
  const [passage, setPassage] = useState('');
  const [was, setWas] = useState<{ original: string; found: boolean } | null>(null);
  const [version, setVersion] = useState(versionAfter(current));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  // The newest wording a member voted for is what everyone votes on now, so accepting accepts it, and changes start from it.
  const wording = item.currentWording;
  const theirs = wording?.text || null;

  // A long text is read in full before it can be edited, so saving can never shorten it.
  useEffect(() => {
    if (step !== 'edit' && step !== 'refit') return;
    let gone = false;
    const read =
      step === 'edit'
        ? theirs
          ? Promise.resolve().then(() => !gone && setText(theirs))
          : readFullText(ml, item.id, true).then((t) => !gone && setText(t.proposedText))
        : fetch(`/api/steering/v11/passage?${new URLSearchParams({ ml, id: item.id })}`, { cache: 'no-store' }).then(async (res) => {
            const d = (await res.json().catch(() => ({}))) as { error?: string; original?: string; proposed?: string; closest?: string | null };
            if (!res.ok) throw new Error(d.error || 'Could not load the text. Try again.');
            if (gone) return;
            setText(d.proposed || '');
            setPassage(d.closest || '');
            setWas({ original: d.original || '', found: Boolean(d.closest) });
          });
    read
      .catch((err) => !gone && setResult({ ok: false, text: err instanceof Error ? err.message : 'Could not load the text.' }))
      .finally(() => !gone && setBusy(false));
    return () => {
      gone = true;
    };
  }, [step, ml, item.id, theirs]);

  function open(next: SteeringStep) {
    setResult(null);
    setText('');
    setPassage('');
    setWas(null);
    setBusy(next === 'edit' || next === 'refit');
    setNote(next === 'comment' || item.viewerHasActed ? item.viewerNote || '' : '');
    setStep(next);
  }

  async function save() {
    if (!step) return;
    setBusy(true);
    setResult(null);
    const id = { ml, proposal_id: item.id };
    try {
      let done = '';
      if (step === 'comment') {
        await send('/api/steering/v11/comment', 'POST', { ...id, note });
        done = note.trim() ? 'Comment saved.' : 'Comment removed.';
      } else if (step === 'hold') {
        const d = await send('/api/steering/v11/hold', 'POST', { ...id, version: version.trim(), note });
        done = String(d.message || `Moved to Version ${version.trim()}.`);
      } else if (step === 'refit') {
        await send('/api/steering/v11/revise', 'POST', { ...id, proposed_text: text, original_text: passage, note: note.trim() || 'Fitted to the current text of the chapter.' });
        done = 'Filed again on the new text, with your vote to accept it.';
      } else {
        const revised = step === 'edit' ? text : step === 'accept' ? theirs : null;
        const decision = step === 'decline' ? 'decline' : revised ? 'accept_revised' : 'accept';
        const d = await send(`/api/steering/${encodeURIComponent(ml)}/votes`, 'POST', {
          proposal_id: item.id,
          decision,
          note,
          ...(revised ? { revised_text: revised } : {}),
        });
        done = d.state === 'done' ? 'Voted. Two members agree, so it is carried out.' : 'Your vote is in.';
      }
      setResult({ ok: true, text: done });
      setStep(null);
      onChanged?.();
      router.refresh();
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : 'It did not save. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  const label = (s: SteeringStep) =>
    s === 'comment' && item.viewerNote ? 'Edit your comment' : s === 'accept' && wording ? `Accept ${wording.by}’s wording` : (item.viewerHasActed && CHANGE_LABEL[s]) || LABEL[s];
  const needsText = step === 'edit' || step === 'refit';
  // Some proposals add text next to a passage that stays; the form has to say so (owner, 29 Dec 2026).
  const adds = addsText(item.patchMode);
  const repeats = step === 'refit' && repeatsPassage(item.patchMode, passage, text);
  const blocked =
    busy ||
    (needsText && !text.trim()) ||
    (step === 'refit' && (!passage.trim() || repeats)) ||
    (step === 'decline' && !note.trim()) ||
    (step === 'hold' && !isLaterVersion(version, current));

  return (
    <div className="mt-2 text-sm">
      {step ? (
        <div className="space-y-3 rounded-lg border border-slate-700 bg-slate-950/60 p-3">
          <p className="font-semibold text-white">{label(step)}</p>
          {step === 'refit' ? (
            <>
              <p className="text-slate-300">
                {adds
                  ? `This proposal adds text ${adds} a passage, and the passage stays as it is. Another approved change reworded that passage, so check where the new text goes now.`
                  : 'Another approved change reworded the passage this proposal edits, so it cannot go in as it is. Check the passage it should apply to now, and the new wording.'}
              </p>
              {was ? (
                <div className="border-l-2 border-slate-700 pl-3 text-slate-400">
                  <p className="text-xs font-semibold">The passage it was written for</p>
                  <p className="whitespace-pre-wrap break-words">{was.original}</p>
                </div>
              ) : null}
              <label className="block text-slate-300">
                {adds ? `The passage it goes ${adds}, word for word (this passage stays)` : 'The passage in the chapter now, word for word'}
                <textarea value={passage} onChange={(e) => setPassage(e.target.value)} rows={3} className={`mt-1 ${FIELD}`} />
              </label>
              {was ? (
                <p className={was.found ? 'text-xs text-slate-400' : 'text-xs text-amber-200'}>
                  {was.found
                    ? 'This is the closest wording found. Check it before you save.'
                    : 'Nothing close was found. Copy the passage from the chapter.'}
                </p>
              ) : null}
            </>
          ) : null}
          {needsText ? (
            <label className="block text-slate-300">
              {step === 'refit'
                ? adds
                  ? `Text to add ${adds} it (only the new text)`
                  : 'What it should say'
                : wording
                  ? 'Your wording. If you change it, everyone who voted before is asked again.'
                  : 'Your wording. A second member has to agree on the same text.'}
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={Math.min(18, Math.max(4, Math.ceil(text.length / 80)))}
                placeholder={busy ? 'Loading the full text…' : ''}
                className={`mt-1 ${FIELD}`}
              />
            </label>
          ) : null}
          {repeats ? (
            <p role="alert" className="text-xs text-amber-200">
              The passage is in the new text too, so it would appear twice in the chapter. Take it out of the box above to save.
            </p>
          ) : null}
          {step === 'hold' ? (
            <label className="block text-slate-300">
              Version
              <input
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                inputMode="decimal"
                className={`mt-1 max-w-28 ${FIELD}`}
                aria-describedby={`hold-help-${item.id}`}
              />
              <span id={`hold-help-${item.id}`} className="mt-1 block text-xs text-slate-400">
                It leaves the Version {current} list, keeps its votes, and can be brought back at any time.
              </span>
            </label>
          ) : null}
          <label className="block text-slate-300">
            {step === 'comment'
              ? 'Your comment. The other steering members see it.'
              : step === 'decline'
                ? 'Why (the author can read it)'
                : 'Comment (optional)'}
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={`mt-1 ${FIELD}`} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void save()}
              disabled={blocked}
              className="rounded-md bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              {busy && !needsText ? 'Saving…' : 'Save'}
            </button>
            <button type="button" onClick={() => setStep(null)} className="text-slate-400 hover:text-white">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {steeringSteps(item).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => open(s)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${TONE[s]}`}
            >
              {label(s)}
            </button>
          ))}
        </div>
      )}
      {result ? (
        <p role="status" className={`mt-2 ${result.ok ? 'text-emerald-200' : 'text-rose-300'}`}>
          {result.text}
        </p>
      ) : null}
    </div>
  );
}

/** Puts a held proposal on the list of the version in progress. */
export function BringBackButton({ ml, proposalId, version, onChanged }: { ml: string; proposalId: string; version: string; onChanged?: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      await send('/api/steering/v11/hold', 'DELETE', { ml, proposal_id: proposalId });
      onChanged?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'It did not save. Try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={() => void go()}
        disabled={busy}
        className={`rounded-md px-2.5 py-1 text-xs font-semibold disabled:opacity-60 ${TONE.hold}`}
      >
        {busy ? 'Bringing it back…' : `Bring into Version ${version}`}
      </button>
      {error ? <span className="text-xs text-rose-300">{error}</span> : null}
    </>
  );
}
