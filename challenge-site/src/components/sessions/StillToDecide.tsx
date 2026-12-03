import Link from 'next/link';
import { loadBallotHistory } from '@/lib/ballots/ballot-history.server';
import { seriesRules, shortMeetingDate, type AdoptedRule, type TopicState } from '@/lib/sessions/series-rules-core';

/**
 * Governance rules (owner spec §16): what is still open, and what the community has already decided by ballot.
 * Derived from the published ballot results (series-rules-core.ts), so a rule moves to "Decided" as soon as a
 * ballot that adopts it is published. The full list is on /rules.
 */
const pill = 'rounded-full border px-2 py-0.5 text-xs font-medium uppercase tracking-wider';

function RuleLine({ r }: { r: AdoptedRule }) {
  return (
    <>
      <span className="text-slate-200">{r.part}:</span> {r.text}{' '}
      <span className="text-sm text-slate-400">
        (<Link href={`/ballots#${r.slug}`} className="text-cyan-300 hover:text-cyan-200">{shortMeetingDate(r.date)} ballot</Link>, question {r.n}, {r.outcome})
      </span>
    </>
  );
}

function Topic({ t }: { t: TopicState }) {
  const live = t.rules.filter((r) => !r.superseded);
  const badge =
    t.status === 'decided'
      ? <span className={`${pill} border-emerald-700 text-emerald-300`}>Decided</span>
      : t.status === 'partly'
        ? <span className={`${pill} border-amber-700 text-amber-300`}>Partly decided</span>
        : <span className={`${pill} border-slate-700 text-slate-400`}>Unresolved</span>;
  return (
    <li className="text-base text-slate-300">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {badge}
        <span>
          <strong className="text-white">{t.topic.title}.</strong> {t.topic.question}
        </span>
      </div>
      {live.length || (t.status !== 'decided' && t.topic.stillOpen) ? (
        <ul className="mt-1.5 list-disc space-y-1 pl-6 text-sm">
          {live.map((r) => (
            <li key={`${r.slug}-${r.key}`}>
              <RuleLine r={r} />
            </li>
          ))}
          {t.status !== 'decided' && t.topic.stillOpen ? <li className="text-slate-400">Still open: {t.topic.stillOpen}</li> : null}
        </ul>
      ) : null}
    </li>
  );
}

export default async function StillToDecide() {
  const rules = seriesRules(await loadBallotHistory().catch(() => []));
  const governance = rules.topics.filter((t) => t.topic.governance);
  const open = governance.filter((t) => t.status !== 'decided');
  const decided = governance.filter((t) => t.status === 'decided');
  return (
    <section id="still-to-decide" aria-labelledby="still-to-decide-heading" className="scroll-mt-24">
      <h2 id="still-to-decide-heading" className="border-b border-slate-800 pb-2 text-2xl font-bold text-white">
        Still to be decided by the community
      </h2>
      <p className="mt-4 text-base text-slate-400">
        Until the community adopts these rules by ballot, nothing on this page assumes an answer. Rules already adopted are
        listed below them, and every rule in force is on{' '}
        <Link href="/rules" className="text-cyan-300 hover:text-cyan-200">the current rules of the series</Link> (from{' '}
        <Link href="/ballots" className="text-cyan-300 hover:text-cyan-200">all ballots and results</Link>).
      </p>
      <ul className="mt-4 space-y-3">
        {open.map((t) => (
          <Topic key={t.topic.id} t={t} />
        ))}
      </ul>
      {decided.length ? (
        <>
          <h3 className="mt-6 text-lg font-semibold text-white">Already decided by ballot</h3>
          <ul className="mt-3 space-y-3">
            {decided.map((t) => (
              <Topic key={t.topic.id} t={t} />
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
