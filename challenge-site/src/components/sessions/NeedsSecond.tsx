import type { MetaGovTurn } from '@/lib/meta-governance-2026-11-16-event';
import { splitBySecond, type SecondingView } from '@/lib/sessions/seconding-core';
import type { SessionDraft } from '@/lib/sessions/session-draft';
import { LocalTime } from '@/components/time/LocalTime';
import { Inline } from './DraftText';
import SecondButton from './SecondButton';

/**
 * Proposals nobody seconded in the meeting, during community verification. The 23 Nov ballot made the rule: an option
 * needs a second from another participant before it goes on the ballot. Any signed-in participant other than the
 * proposer can second one here until the review closes; seconded, it goes to council screening and the ballot,
 * and it leaves this list: the draft ballot shows who seconded it and when (Daveed, 23 Dec 2026).
 */
export default function NeedsSecond({
  view,
  draft,
  turns,
  signInHref,
}: {
  view: SecondingView;
  draft: SessionDraft;
  turns: MetaGovTurn[];
  signInHref: string;
}) {
  const { waiting } = splitBySecond(view);
  if (!waiting.length) return null;
  const open = view.state === 'open';
  return (
    <section id="needs-second" aria-labelledby="needs-second-heading" className="scroll-mt-24 rounded-xl border border-cyan-800/60 bg-cyan-950/20 px-4 py-4">
      <h3 id="needs-second-heading" className="text-xl font-bold text-white">
        {open ? 'Waiting for a second' : 'Proposals that did not get a second'}
      </h3>
      <p className="mt-2 text-sm text-slate-300">
        Nobody seconded {waiting.length === 1 ? 'this proposal' : 'these proposals'} in the meeting. A proposal
        needs a second from another participant before it goes on the ballot (23 November ballot, question 2).{' '}
        {open ? (
          <>
            If you support one, second it here before the review closes,{' '}
            <strong className="text-white"><LocalTime iso={view.closesAt} /></strong>. Seconded, it goes to council
            screening and then the ballot. Your name is shown with your second.
          </>
        ) : (
          <>Seconds closed with the review.</>
        )}
      </p>
      <ol className="mt-4 space-y-4">
        {waiting.map((q) => {
          const dq = draft.ballot.questions.find((x) => x.n === q.n);
          const origin = draft.decisions.find((d) => d.n === q.n)?.raisedBy;
          return (
            <li key={q.key} id={`needs-second-${q.key}`} className="scroll-mt-24 rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3">
              <p className="font-semibold text-white">
                {q.n}. {q.question}
              </p>
              {q.proposer && !origin ? <p className="mt-1 text-sm text-slate-300">Proposed by {q.proposer}.</p> : null}
              {dq?.context ? <p className="mt-1 text-sm text-slate-400"><em>Context: {dq.context}</em></p> : null}
              {origin ? (
                <p className="mt-1 text-sm text-slate-400">
                  <Inline text={origin} turns={turns} />
                </p>
              ) : null}
              <SecondButton slug={view.slug} initial={q} state={view.state} signedIn={view.viewer.signedIn} signInHref={signInHref} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
