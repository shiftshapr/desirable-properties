import type { ScreeningView } from '@/lib/screening/screening-core';
import type { SessionDraft } from '@/lib/sessions/session-draft';
import type { SecondingView } from '@/lib/sessions/seconding-core';
import CouncilScreeningNote from './CouncilScreeningNote';
import SecondedBy from './SecondedBy';
import ScreeningQuestionPanel from './ScreeningQuestionPanel';

/**
 * Council screening at the top of the session page, open, while the council's window is open (owner, 3 Dec 2026:
 * "it should be at the top and open for council members"). Every draft question is listed with its objections and,
 * for a signed-in council member, the Object / Withdraw controls. The full draft further down links back here.
 */
export default function CouncilScreeningTop({
  slug,
  view,
  signInHref,
  questions,
  seconding,
}: {
  slug: string;
  view: ScreeningView;
  signInHref: string;
  questions: SessionDraft['ballot']['questions'];
  /** Who seconded a question during the review, for those nobody seconded in the meeting. */
  seconding?: SecondingView | null;
}) {
  return (
    <section id="council-screening" aria-labelledby="council-screening-heading" className="scroll-mt-24 space-y-4">
      <h2 id="council-screening-heading" className="border-b border-amber-700/60 pb-2 text-2xl font-bold text-white">
        Council screening is open
      </h2>
      <CouncilScreeningNote view={view} signInHref={signInHref} anchor={false} />
      <ol className="space-y-4">
        {questions.map((q) => {
          const sq = view.questions.find((x) => x.n === q.n);
          const seconders = seconding?.questions.find((x) => x.n === q.n)?.seconders ?? [];
          return (
            <li key={q.n} className="rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3">
              <p className="font-semibold text-white">
                {q.n}. {q.question}
              </p>
              <ul className="mt-2 flex flex-wrap gap-2" aria-label="Draft options">
                {q.options.map((o) => (
                  <li key={o} className="rounded-md border border-slate-700 px-2 py-1 text-sm text-slate-300">
                    {o}
                  </li>
                ))}
              </ul>
              {seconders.length ? (
                <p className="mt-2 text-sm text-emerald-300">
                  Seconded during the review by <SecondedBy seconders={seconders} />.
                </p>
              ) : null}
              {sq ? (
                <ScreeningQuestionPanel slug={slug} initial={sq} status={view.screening.status} member={view.viewer.member} />
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
