'use client';

import { useCallback, useEffect, useState } from 'react';
import UserDateTime from '@/components/UserDateTime';
import { fetchWithFreshSignIn } from '@/lib/fetch-fresh-signin';
import type { ReviewDiffPart, ReviewHistory, ReviewQuestion } from '@/lib/workgroup-review-types';

type Props = {
  workgroupId: string;
  proposalId: string;
  signedIn: boolean;
  /** May answer questions: decides this DP's proposals. */
  canAnswer: boolean;
  /** Somebody has decided on it, so there is a decision to question. */
  canAsk: boolean;
  openQuestions: number;
  /** Start open: an unanswered question is waiting on the reader. */
  startOpen?: boolean;
  onChanged: () => void;
};

const LOAD_FAILED = 'Could not load it. Try again in a moment.';

async function readHistory(workgroupId: string, proposalId: string): Promise<ReviewHistory> {
  const res = await fetch(
    `/api/workgroups/${encodeURIComponent(workgroupId)}/review/history?proposal=${encodeURIComponent(proposalId)}`,
    { cache: 'no-store' },
  );
  const body = (await res.json().catch(() => ({}))) as { history?: ReviewHistory; error?: string };
  if (!res.ok || !body.history) throw new Error(body.error || LOAD_FAILED);
  return body.history;
}

/**
 * "More information" on a proposal (owner, 22 Dec 2026): the version it was written for, what each approver read and
 * what changed since, earlier wordings, and questions about the decision. Closed, and read only when opened.
 */
export default function ReviewMoreInfo(props: Props) {
  const { workgroupId, proposalId, openQuestions, startOpen = false } = props;
  const [open, setOpen] = useState(startOpen);
  const [history, setHistory] = useState<ReviewHistory | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      readHistory(workgroupId, proposalId).then(
        (next) => {
          setHistory(next);
          setError(null);
        },
        (err: unknown) => setError(err instanceof Error ? err.message : LOAD_FAILED),
      ),
    [workgroupId, proposalId],
  );

  useEffect(() => {
    if (open && !history) void load();
  }, [open, history, load]);

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="mt-3 rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2 text-sm"
    >
      <summary className="cursor-pointer text-slate-300 hover:text-white">
        More information
        {openQuestions ? (
          <span className="ml-2 text-amber-200">
            {openQuestions === 1 ? '1 question waiting for an answer' : `${openQuestions} questions waiting for an answer`}
          </span>
        ) : null}
      </summary>
      {error ? (
        <p className="mt-2 text-rose-200">
          {error}{' '}
          <button type="button" onClick={() => void load()} className="underline hover:text-rose-100">
            Try again
          </button>
        </p>
      ) : !history ? (
        <p className="mt-2 text-slate-400">Loading…</p>
      ) : (
        <History {...props} history={history} reload={load} />
      )}
    </details>
  );
}

function History({
  history,
  reload,
  onChanged,
  ...props
}: Props & { history: ReviewHistory; reload: () => Promise<void> }) {
  const saved = () => {
    void reload();
    onChanged();
  };
  return (
    <div className="mt-3 space-y-4 text-slate-300">
      {history.writtenAgainst || history.currentVersion ? (
        <p>
          {history.writtenAgainst ? <>Written for: {history.writtenAgainst}. </> : null}
          {history.currentVersion ? <>The chapter is now: {history.currentVersion}.</> : null}
        </p>
      ) : null}

      <section>
        <h4 className="font-semibold text-white">Approvals</h4>
        {history.approvals.length ? (
          <ul className="mt-1 space-y-3">
            {history.approvals.map((a, i) => (
              <li key={i}>
                <p>
                  {a.userName} approved{a.createdAt ? <> on <UserDateTime value={a.createdAt} mode="date" /></> : null}
                  {a.version ? (
                    <>
                      , reading {a.version}
                      {a.basis === 'approval_date' ? (
                        <span className="text-slate-400"> (worked out from the approval date)</span>
                      ) : null}
                    </>
                  ) : null}
                  .{' '}
                  {a.state === 'same' ? 'The section has not changed since.' : null}
                  {a.state === 'unknown' ? 'The section they read could not be matched.' : null}
                </p>
                {a.state === 'changed' || a.state === 'missing' ? <ThenAndNow approval={a} /> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-slate-400">Nobody has approved it yet.</p>
        )}
      </section>

      {history.earlierWordings.length ? (
        <section>
          <h4 className="font-semibold text-white">Earlier wording</h4>
          <ul className="mt-1 space-y-3">
            {history.earlierWordings.map((w) => (
              <li key={w.id}>
                <p>
                  {w.rewordedBy ? `Changed by ${w.rewordedBy}` : 'Changed'}
                  {w.rewordedAt ? <> on <UserDateTime value={w.rewordedAt} mode="date" /></> : null}
                  {w.note ? `: ${w.note}` : '. No reason was given.'}
                </p>
                <p className="mt-1 whitespace-pre-wrap rounded bg-slate-900/70 px-2 py-1 text-slate-400">{w.proposedText}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Questions {...props} questions={history.questions} onSaved={saved} />
    </div>
  );
}

const PART: Record<ReviewDiffPart['op'], string> = {
  same: '',
  del: 'rounded bg-rose-950/60 text-rose-200 line-through decoration-rose-400/70',
  ins: 'rounded bg-emerald-950/60 text-emerald-100 no-underline',
};

function ThenAndNow({ approval }: { approval: ReviewHistory['approvals'][number] }) {
  const missing = approval.state === 'missing';
  return (
    <div className="mt-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2">
      <p className="text-xs text-slate-400">
        {missing ? (
          'This is the section they read. It is no longer in the chapter.'
        ) : (
          <>
            {approval.sectionHeading ? `“${approval.sectionHeading}”, then and now: ` : 'The section then and now: '}
            <del className={PART.del}>removed since</del> <ins className={PART.ins}>added since</ins>
          </>
        )}
      </p>
      <p className="mt-2 max-h-96 overflow-y-auto whitespace-pre-wrap leading-relaxed">
        {approval.diff.map((d, i) =>
          d.op === 'del' ? (
            <del key={i} className={PART.del}>{d.text}</del>
          ) : d.op === 'ins' ? (
            <ins key={i} className={PART.ins}>{d.text}</ins>
          ) : (
            <span key={i}>{d.text}</span>
          ),
        )}
      </p>
    </div>
  );
}

function Questions({
  workgroupId,
  proposalId,
  signedIn,
  canAnswer,
  canAsk,
  questions,
  onSaved,
}: Omit<Props, 'onChanged' | 'openQuestions'> & { questions: ReviewQuestion[]; onSaved: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!questions.length && !canAsk) return null;
  const form = { workgroupId, proposalId };
  return (
    <section>
      <h4 className="font-semibold text-white">Questions about this decision</h4>
      {questions.length ? (
        <ul className="mt-1 space-y-3">
          {questions.map((q) => (
            <li key={q.id} className="border-l-2 border-slate-700 pl-3">
              <p className="whitespace-pre-line">
                <span className="text-slate-100">{q.userName}:</span> {q.text}
              </p>
              {q.answer ? (
                <p className="mt-1 whitespace-pre-line text-slate-300">
                  <span className="text-emerald-200">{q.answeredBy || 'A co-editor'} answered:</span> {q.answer}
                </p>
              ) : canAnswer ? (
                <TextForm
                  {...form}
                  questionId={q.id}
                  label="Your answer, with the reason"
                  button="Send answer"
                  onSaved={onSaved}
                />
              ) : (
                <p className="mt-1 text-slate-400">Waiting for an answer.</p>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {!canAsk ? null : !signedIn ? (
        <p className="mt-2 text-slate-400">Sign in to question this decision.</p>
      ) : asking ? (
        <TextForm
          {...form}
          label="What do you want to ask or challenge? The people who decided are told, and answer here with a reason."
          button="Send question"
          onSaved={() => {
            setAsking(false);
            onSaved();
          }}
          onCancel={() => setAsking(false)}
        />
      ) : (
        <button type="button" onClick={() => setAsking(true)} className="mt-2 text-cyan-300 underline hover:text-cyan-200">
          Question this decision
        </button>
      )}
    </section>
  );
}

function TextForm({
  workgroupId,
  proposalId,
  questionId,
  label,
  button,
  onSaved,
  onCancel,
}: {
  workgroupId: string;
  proposalId: string;
  questionId?: string;
  label: string;
  button: string;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetchWithFreshSignIn(`/api/workgroups/${encodeURIComponent(workgroupId)}/review/question`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposalId, text, questionId }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not send it. Try again.');
      setText('');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send it. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 space-y-2">
      <label className="block text-slate-300">
        {label}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={3}
          maxLength={2000}
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => void send()}
          className="rounded-lg bg-cyan-800 px-3 py-1.5 font-medium text-white hover:bg-cyan-700 disabled:opacity-50"
        >
          {busy ? 'Sending…' : button}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className="text-slate-400 underline hover:text-slate-200">
            Cancel
          </button>
        ) : null}
        {error ? <span role="alert" className="text-rose-200">{error}</span> : null}
      </div>
    </div>
  );
}
