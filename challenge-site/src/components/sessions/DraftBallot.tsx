import type { ScreeningView } from "@/lib/screening/screening-core";
import { questionKey, type SecondingView } from "@/lib/sessions/seconding-core";
import { provenanceFor } from "@/lib/sessions/option-provenance";
import {
  draftOptionKey,
  withScreening,
} from "@/lib/sessions/option-provenance-core";
import type { SessionDraft } from "@/lib/sessions/session-draft";
import OptionProvenanceLine from "./OptionProvenanceLine";
import SecondedBy from "./SecondedBy";
import ScreeningQuestionPanel from "./ScreeningQuestionPanel";
import SessionCollapsible from "./SessionCollapsible";
import SessionLabel from "./SessionLabel";
import WithdrawSecond from "./WithdrawSecond";
import { LocalText } from '@/components/time/LocalTime';

/** Draft ballot questions as sent for review; the corrected ballot is in SessionBallot. */
export default function DraftBallot({
  ballot,
  title = "Draft ballot questions",
  screening,
  session,
  header,
  seconding,
}: {
  ballot: SessionDraft["ballot"];
  /** Meeting-specific: sessionSectionLabels(meeting).draftBallot. */
  title?: string;
  /** Council screening per question (sessions from 23 Nov on). Without it the list renders as before. */
  screening?: { slug: string; view: ScreeningView };
  /** Session slug: shows who proposed and seconded each option (src/data/sessions/option-provenance.ts). */
  session?: string;
  /** Banner derived from the session's phase (draftBallotBanner); falls back to the draft file's header. */
  header?: string | null;
  /** Seconds during the review, for questions nobody seconded in the meeting. */
  seconding?: SecondingView | null;
}) {
  return (
    <SessionCollapsible
      id="draft-ballot"
      level={3}
      title={title}
      badge={<SessionLabel kind="Claude synthesis" />}
    >
      <p className="rounded-lg border border-amber-700/50 bg-amber-950/30 px-3 py-2 text-sm font-semibold uppercase tracking-wide text-amber-200">
        <LocalText text={header || ballot.header} />
      </p>
      <ol className="mt-4 space-y-4">
        {ballot.questions.map((q) => {
          const screened = screening?.view.questions.find(
            (x) => x.n === q.n,
          )?.outcome;
          const provenance = session
            ? q.options.flatMap((label, i) => {
                const key = draftOptionKey(label, i);
                const rec = key ? provenanceFor(session, `q${q.n}`, key) : null;
                return rec
                  ? [{ label, rec: withScreening(rec, screened) }]
                  : [];
              })
            : [];
          return (
            <li
              key={q.n}
              id={`draft-ballot-${questionKey(q.n)}`}
              className="scroll-mt-24 rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3"
            >
              <p className="text-sm text-slate-400">
                <em>Context: {q.context}</em>
                {q.label ? (
                  <>
                    {" "}
                    <SessionLabel kind={q.label} />
                  </>
                ) : null}
              </p>
              {q.correction ? (
                <p className="mt-1 text-sm text-amber-200">{q.correction}</p>
              ) : null}
              <p className="mt-1 font-semibold text-white">
                {q.n}. {q.question}
              </p>
              {q.multi ? (
                <p className="mt-1 text-sm text-slate-400">
                  Tick any that apply: each option is decided on its own.
                </p>
              ) : null}
              <ul
                className="mt-2 flex flex-wrap gap-2"
                aria-label="Draft options"
              >
                {q.options.map((o) => (
                  <li
                    key={o}
                    className="rounded-md border border-slate-700 px-2 py-1 text-sm text-slate-300"
                  >
                    {o}
                  </li>
                ))}
              </ul>
              {provenance.length ? (
                <ul
                  className="mt-2 space-y-1"
                  aria-label="Who proposed each option"
                >
                  {provenance.map(({ label, rec }) => (
                    <li key={rec.id} className="text-xs text-slate-400">
                      <span className="text-slate-300">{label}:</span>{" "}
                      <OptionProvenanceLine rec={rec} className="inline" />
                    </li>
                  ))}
                </ul>
              ) : null}
              {q.needsSecond
                ? (() => {
                    const sv = seconding?.questions.find((x) => x.n === q.n);
                    const n = sv?.seconders.length ?? 0;
                    if (sv && n)
                      return (
                        <div className="mt-2 text-sm text-emerald-300">
                          <p>
                            Not seconded in the meeting. Seconded during the
                            review by <SecondedBy seconders={sv.seconders} />.
                          </p>
                          {sv.mine && seconding?.state === "open" ? (
                            <WithdrawSecond slug={seconding.slug} questionKey={sv.key} />
                          ) : null}
                        </div>
                      );
                    return (
                      <p className="mt-2 text-sm text-amber-200">
                        Not seconded in the meeting.{" "}
                        {seconding?.state === "closed"
                          ? "Not seconded during the review: it stays off the ballot."
                          : "It goes on the ballot only if someone seconds it during the review."}{" "}
                        {seconding?.state === "open" ? (
                          <a href={`#needs-second-q${q.n}`} className="text-cyan-300 hover:text-cyan-200">
                            Second it
                          </a>
                        ) : null}
                      </p>
                    );
                  })()
                : null}
              {screening
                ? (() => {
                    const sq = screening.view.questions.find(
                      (x) => x.n === q.n,
                    );
                    return sq ? (
                      <ScreeningQuestionPanel
                        slug={screening.slug}
                        initial={sq}
                        status={screening.view.screening.status}
                        member={screening.view.viewer.member}
                      />
                    ) : null;
                  })()
                : null}
            </li>
          );
        })}
      </ol>
    </SessionCollapsible>
  );
}
