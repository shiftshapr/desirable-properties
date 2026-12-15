import type { Metadata } from 'next';
import Link from 'next/link';
import IntroCorrection from '@/components/people/IntroCorrection';
import NewcomerNotes from '@/components/people/NewcomerNotes';
import { clock, lastSession, sessionDate, sessionHref, type Introduction } from '@/lib/introductions-core';
import { listIntroductions, listNewcomerNotes } from '@/lib/introductions-store.server';
import { pageOpenGraph } from '@/lib/site-metadata';

const DESCRIPTION =
  'Who comes to the weekly Desirable Properties listening sessions, in what they said about themselves. New people introduce themselves at the start of each session; this page is updated after every meeting.';

export const metadata: Metadata = {
  title: "Who's here: introductions – Desirable Properties",
  description: DESCRIPTION,
  openGraph: pageOpenGraph({ title: "Who's here: introductions", description: DESCRIPTION, path: '/people' }),
};

export const dynamic = 'force-dynamic';

function dayLabel(session: string): string {
  const d = new Date(`${sessionDate(session)}T12:00:00Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function Person({ e }: { e: Introduction }) {
  return (
    <li id={e.slug} className="scroll-mt-24 rounded-xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-xl font-semibold text-white">{e.name}</h2>
        {e.place ? <p className="text-sm text-slate-400">{e.place}</p> : null}
      </div>
      {e.tags.length ? (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="In their words">
          {e.tags.map((t) => (
            <li key={t} className="rounded-full border border-slate-700 px-2.5 py-0.5 text-xs text-slate-300">
              {t}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-3 text-base leading-relaxed text-slate-200">{e.intro}</p>
      {e.updates.length ? (
        <div className="mt-4 border-l-2 border-cyan-700/60 pl-4">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-cyan-300">Since then</p>
          <ul className="mt-2 space-y-2">
            {[...e.updates].reverse().map((u) => (
              <li key={u.session} className="text-sm leading-relaxed text-slate-300">
                <Link href={sessionHref(u.session, u.t)} className="text-cyan-300 hover:text-cyan-200">
                  {dayLabel(u.session)}
                </Link>
                : {u.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link href={sessionHref(e.session, e.t)} className="text-slate-400 hover:text-cyan-200">
          Introduced {dayLabel(e.session)} · hear it in the transcript ({clock(e.t)}) →
        </Link>
        <IntroCorrection slug={e.slug} name={e.name} intro={e.intro} />
      </div>
    </li>
  );
}

export default async function PeoplePage() {
  const [entries, newcomerNotes] = await Promise.all([listIntroductions(), listNewcomerNotes()]);
  const latest = entries.reduce((m, e) => (lastSession(e) > m ? lastSession(e) : m), '');
  return (
    <main className="mx-auto w-full min-w-0 max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-medium uppercase tracking-[0.15em] text-cyan-300">Weekly listening sessions</p>
      <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Who&rsquo;s here</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-300">
        The people who come to the Monday Desirable Properties listening sessions, in what they said about themselves.
        If you are new, this is a good way to meet the group before your first session.
      </p>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-cyan-900/60 bg-cyan-950/20 p-5">
          <h2 className="text-base font-semibold text-white">New at a session?</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Each session opens with 30-second introductions. Say who you are and what brings you, then pick the next
            person. Your introduction appears here after the meeting.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
          <h2 className="text-base font-semibold text-white">Something changed?</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            In the same slot, anyone can share what has changed for them: a new role, a project, a move. It is added
            under your name as &ldquo;Since then&rdquo;.
          </p>
        </div>
      </section>

      <p className="mt-6 max-w-3xl text-sm leading-relaxed text-slate-400">
        Each introduction is a short summary of what the person said in an open session, with a link to the moment in
        the transcript. Nothing else is added, and no email addresses are shown. If it is you and something is wrong,
        or you would rather not be listed, use &ldquo;Correct or remove&rdquo;; we send a confirm link to the address you registered with, so nobody can change someone else&rsquo;s entry.
        {latest ? <> Last updated from the {dayLabel(latest)} session.</> : null}
      </p>

      <p className="mt-4 text-sm">
        <a href="#newcomers" className="text-cyan-300 hover:text-cyan-200">
          New here? What people in the sessions said you should know →
        </a>
      </p>

      {entries.length ? (
        <ul className="mt-8 space-y-4">
          {entries.map((e) => (
            <Person key={e.slug} e={e} />
          ))}
        </ul>
      ) : (
        <p className="mt-8 text-slate-400">No introductions yet.</p>
      )}

      <NewcomerNotes notes={newcomerNotes} />

      <p className="mt-10 text-sm text-slate-400">
        Sessions are on Mondays at 10:00 a.m. Pacific.{' '}
        <Link href="/events" className="text-cyan-300 hover:text-cyan-200">
          See the next session and how to join →
        </Link>
      </p>
    </main>
  );
}
