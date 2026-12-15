import type { Metadata } from 'next';
import Link from 'next/link';
import { loadBallotHistory } from '@/lib/ballots/ballot-history.server';
import { seriesRules, shortMeetingDate, type AdoptedRule, type TopicState } from '@/lib/sessions/series-rules-core';
import { SITE_NAME } from '@/lib/site-metadata';

/**
 * /rules: the rules of the listening series as the published ballots set them (series-rules-core.ts). Read per
 * request from the same results as /ballots, so a newly published ballot shows here with no edit.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `Current rules of the series | ${SITE_NAME}`,
  description: 'The rules the Desirable Properties community has adopted by ballot, and what is still to be decided.',
};

const pill = 'rounded-full border px-2 py-0.5 text-xs font-medium uppercase tracking-wider';
const link = 'text-cyan-300 hover:text-cyan-200';

function Source({ r }: { r: AdoptedRule }) {
  return (
    <span className="text-sm text-slate-400">
      <Link href={`/ballots#${r.slug}`} className={link}>{shortMeetingDate(r.date)} ballot</Link>, question {r.n}: {r.outcome}
    </span>
  );
}

function TopicCard({ t }: { t: TopicState }) {
  const live = t.rules.filter((r) => !r.superseded);
  const old = t.rules.filter((r) => r.superseded);
  const badge =
    t.status === 'decided' ? (
      <span className={`${pill} border-emerald-700 text-emerald-300`}>Decided</span>
    ) : t.status === 'partly' ? (
      <span className={`${pill} border-amber-700 text-amber-300`}>Partly decided</span>
    ) : (
      <span className={`${pill} border-slate-700 text-slate-400`}>Not decided yet</span>
    );
  return (
    <section id={t.topic.id} className="scroll-mt-24 rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-xl font-semibold text-white">{t.topic.title}</h3>
        {badge}
      </div>
      <p className="mt-1 text-sm text-slate-400">{t.topic.question}</p>
      {live.length ? (
        <dl className="mt-3 space-y-3">
          {live.map((r) => (
            <div key={`${r.slug}-${r.key}`}>
              <dt className="text-sm text-slate-400">{r.part}</dt>
              <dd className="text-base text-slate-100">{r.text}</dd>
              <dd><Source r={r} /></dd>
            </div>
          ))}
        </dl>
      ) : null}
      {t.status !== 'decided' && t.topic.stillOpen ? (
        <p className="mt-3 text-sm text-amber-100/90">Still open: {t.topic.stillOpen}</p>
      ) : !live.length ? (
        <p className="mt-3 text-sm text-slate-400">No ballot has decided this yet.</p>
      ) : null}
      {old.length ? (
        <p className="mt-3 text-xs text-slate-500">
          Replaced by a later ballot:{' '}
          {old.map((r, i) => (
            <span key={`${r.slug}-${r.key}`}>
              {i ? '; ' : ''}
              {shortMeetingDate(r.date)} ballot, question {r.n} ({r.outcome}: {r.text})
            </span>
          ))}
        </p>
      ) : null}
    </section>
  );
}

export default async function RulesPage() {
  const rules = seriesRules(await loadBallotHistory());
  const inForce = rules.topics.filter((t) => t.status !== 'open');
  const open = rules.topics.filter((t) => t.status !== 'decided' && t.topic.governance);
  const last = rules.ballots[0];
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 text-slate-300 sm:px-6">
      <p className="text-sm font-medium uppercase tracking-widest text-cyan-400">Community decisions</p>
      <h1 className="mt-3 text-4xl font-bold text-white sm:text-5xl">Current rules of the series</h1>
      <p className="mt-5 max-w-3xl text-lg">
        The rules the community has adopted by ballot for the weekly listening sessions. This page reads the published
        results directly, so it changes as soon as a new ballot is published. When two ballots decide the same thing, the
        later one applies. Every vote count is on <Link href="/ballots" className={link}>ballots and results</Link>.
      </p>
      <p className="mt-3 text-sm text-slate-400">
        {rules.ballots.length
          ? <>Based on {rules.ballots.length} published {rules.ballots.length === 1 ? 'ballot' : 'ballots'}{last ? <>, the latest from the <Link href={last.pagePath} className={link}>{shortMeetingDate(last.date)} meeting</Link></> : null}.</>
          : 'No ballot results could be read right now.'}
      </p>

      <nav aria-label="Rules" className="mt-6 flex flex-wrap gap-2">
        {rules.topics.map((t) => (
          <a key={t.topic.id} href={`#${t.topic.id}`} className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-cyan-200 hover:bg-slate-800">
            {t.topic.title}
          </a>
        ))}
      </nav>

      <h2 className="mt-10 border-b border-slate-700 pb-2 text-2xl font-bold text-white">In force</h2>
      <div className="mt-5 space-y-5">
        {inForce.map((t) => <TopicCard key={t.topic.id} t={t} />)}
      </div>

      {rules.other.length ? (
        <>
          <h2 className="mt-10 border-b border-slate-700 pb-2 text-2xl font-bold text-white">Other decisions by ballot</h2>
          <ul className="mt-4 space-y-3">
            {rules.other.map((r) => (
              <li key={`${r.slug}-${r.key}`} className="text-base">
                <p className="text-slate-100">{r.question}</p>
                <p className="text-slate-300">{r.text}</p>
                <Source r={r} />
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <h2 id="still-to-decide" className="mt-10 scroll-mt-24 border-b border-slate-700 pb-2 text-2xl font-bold text-white">Still to be decided</h2>
      <div className="mt-5 space-y-5">
        {open.filter((t) => t.status === 'open').map((t) => <TopicCard key={t.topic.id} t={t} />)}
        {open.filter((t) => t.status === 'partly').length ? (
          <p className="text-sm text-slate-400">
            Partly decided, with the open part listed above:{' '}
            {open.filter((t) => t.status === 'partly').map((t, i) => (
              <span key={t.topic.id}>{i ? ', ' : ''}<a href={`#${t.topic.id}`} className={link}>{t.topic.title}</a></span>
            ))}.
          </p>
        ) : null}
      </div>
    </div>
  );
}
