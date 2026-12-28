import SessionIdeasList from '@/components/sessions/SessionIdeasList';
import type { MetaGovTurn } from '@/lib/meta-governance-2026-11-16-event';
import type { IdeasView } from '@/lib/session-ideas/core';

/** "Ideas from this session": what people raised and what happens next with each (src/lib/session-ideas/core.ts). */
export default function SessionIdeas({ view, turns, pagePath }: { view: IdeasView; turns: MetaGovTurn[]; pagePath: string }) {
  return (
    <section id="ideas" aria-labelledby="ideas-heading" className="mt-8 scroll-mt-24 rounded-2xl border border-cyan-500/60 bg-cyan-950/30 px-5 py-5 sm:px-6">
      <h2 id="ideas-heading" className="text-2xl font-semibold text-white">Ideas from this session, and what happens next</h2>
      <p className="mt-3 text-slate-300">
        Claude read the transcript and sorted what people raised. It makes a first version of up to three ideas a week, each on
        its own pad where you can try it and say what to change. Nobody checks a first version before it opens: it is something
        to react to, not a decision.
      </p>
      <SessionIdeasList
        initial={view}
        turns={turns.map((t) => t.t)}
        signInHref={`/login?next=${encodeURIComponent(`${pagePath}#ideas`)}`}
      />
    </section>
  );
}
