import Link from 'next/link';
import notesFile from '@/data/newcomer-notes.json';
import { sessionHref } from '@/lib/introductions-core';

type Note = { session: string; t: number; speaker: string; text: string; quote: string; link?: { label: string; href: string } };
type Group = { id: string; heading: string; notes: Note[] };

const GROUPS = notesFile.groups as Group[];

function day(session: string): string {
  const d = new Date(`${session.replace(/^listening-/, '')}T12:00:00Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** "For newcomers": what people said in the sessions that someone new should know, each with their own words. */
export default function NewcomerNotes() {
  return (
    <section id="newcomers" className="mt-10 scroll-mt-24 rounded-xl border border-cyan-900/60 bg-cyan-950/10 p-5 sm:p-6">
      <p className="text-xs font-medium uppercase tracking-[0.15em] text-cyan-300">For newcomers</p>
      <h2 className="mt-1 text-2xl font-semibold text-white">What people in the sessions said you should know</h2>
      <p className="mt-2 text-sm text-slate-400">
        In their own words, with a link to the moment in the session. Updated as the sessions go on.
      </p>
      {GROUPS.map((g) => (
        <div key={g.id} className="mt-6">
          <h3 className="text-lg font-semibold text-white">{g.heading}</h3>
          <ul className="mt-3 space-y-4">
            {g.notes.map((n) => (
              <li key={`${n.session}-${n.t}`} className="text-base leading-relaxed text-slate-200">
                <p>{n.text}</p>
                <p className="mt-1 text-sm text-slate-400">
                  <span className="italic">&ldquo;{n.quote}&rdquo;</span> ({n.speaker},{' '}
                  <Link href={sessionHref(n.session, n.t)} className="text-cyan-300 hover:text-cyan-200">
                    {day(n.session)}
                  </Link>
                  )
                  {n.link ? (
                    <>
                      {' · '}
                      <a href={n.link.href} className="text-cyan-300 hover:text-cyan-200" target="_blank" rel="noreferrer">
                        {n.link.label} →
                      </a>
                    </>
                  ) : null}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
