import Link from 'next/link';
import { learningPadHref } from '@/data/learning-pads';
import { learningPadsForSession } from '@/lib/pads/site-pads.server';

/**
 * Learning pads for one session, picked up from Gov Hub by date (each pad's session dates, set in the Gov Hub pad
 * builder; src/lib/pads/site-pads.server.ts). A pad the page already links to (for example from its record's
 * follow-ups) is not repeated. Renders nothing when there is none.
 */
export default async function SessionLearningPads({ date, alreadyLinked = '' }: { date: string; alreadyLinked?: string }) {
  const pads = (await learningPadsForSession(date).catch(() => [])).filter((p) => !alreadyLinked.includes(learningPadHref(p.slug)));
  if (!pads.length) return null;
  return (
    <section id="learning-pads" aria-labelledby="learning-pads-heading" className="mt-8 rounded-xl border border-cyan-900/60 bg-slate-900/40 p-4">
      <h2 id="learning-pads-heading" className="text-lg font-semibold text-white">
        Learn before or after this session
      </h2>
      <ul className="mt-3 space-y-3">
        {pads.map((p) => (
          <li key={p.slug}>
            <Link href={learningPadHref(p.slug)} className="font-semibold text-cyan-300 hover:text-cyan-200">
              {p.title}
            </Link>
            {p.description ? <p className="mt-1 text-sm text-slate-400">{p.description}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
