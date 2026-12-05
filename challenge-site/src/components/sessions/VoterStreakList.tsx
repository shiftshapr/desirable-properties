import Link from 'next/link';
import { participationLine, type PublicParticipation } from '@/lib/ballots/participation-core';

/**
 * "Voters": who has voted on the weekly session ballots, with ballots voted and weekly streaks. Participation only,
 * never a choice. Shared by /ballots and /pads/ballot-options.
 */
export default function VoterStreakList({ voters }: { voters: PublicParticipation }) {
  return (
    <section id="voters" aria-labelledby="voters-heading" className="mt-14 scroll-mt-24">
      <h2 id="voters-heading" className="border-b border-slate-800 pb-2 text-2xl font-bold text-white">
        Voters
        <span className="ml-2 text-base font-normal text-slate-400">{voters.voters}</span>
      </h2>
      <p className="mt-3 max-w-3xl text-sm text-slate-400">
        Who has been voting on the weekly session ballots: participation only, never how anyone voted. The weekly
        streak counts the session ballots in a row that someone voted on, this week&apos;s open ballot included once they
        have voted on it; a week without a ballot does not break it. Hide your name on your{' '}
        <Link href="/account#participation" className="text-cyan-300 hover:text-cyan-200">account page</Link>.
        {voters.stale ? ' (The vote store is not answering right now; this is the last list we had.)' : null}
      </p>
      {voters.listed.length ? (
        <ol className="mt-4 grid gap-2 sm:grid-cols-2">
          {voters.listed.map((v) => (
            <li key={v.name} className="rounded-lg border border-slate-800 bg-slate-900/40 px-3 py-2">
              <span className="block text-sm font-medium text-slate-100">{v.name}</span>
              <span className="block text-xs text-slate-400">{participationLine(v)}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {voters.others ? (
        <p className="mt-3 text-sm text-slate-300">
          {voters.listed.length ? 'And' : ''} {voters.others} {voters.others === 1 ? 'other voter' : 'other voters'}.
        </p>
      ) : null}
      {!voters.voters ? <p className="mt-4 text-slate-300">No votes yet.</p> : null}
    </section>
  );
}
