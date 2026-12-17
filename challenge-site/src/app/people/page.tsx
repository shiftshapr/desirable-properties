import type { Metadata } from 'next';
import Link from 'next/link';
import IntroCorrection from '@/components/people/IntroCorrection';
import NewcomerNotes from '@/components/people/NewcomerNotes';
import { clock, computeAttendance, lastSession, sessionDate, sessionHref, type Attendee, type Introduction } from '@/lib/introductions-core';
import { ATTENDANCE_FIXES, listAttendance, listIntroductions, listNewcomerNotes } from '@/lib/introductions-store.server';
import { pageOpenGraph } from '@/lib/site-metadata';

const DESCRIPTION =
  'Who comes to the Monday Desirable Properties listening sessions, most frequent first, in what they said about themselves. Updated after every meeting.';

export const metadata: Metadata = {
  title: 'Who comes – Desirable Properties',
  description: DESCRIPTION,
  openGraph: pageOpenGraph({ title: 'Who comes', description: DESCRIPTION, path: '/people' }),
};

export const dynamic = 'force-dynamic';

function dayLabel(session: string): string {
  const d = new Date(`${sessionDate(session)}T12:00:00Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function shortDay(session: string): string {
  const d = new Date(`${sessionDate(session)}T12:00:00Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function streakLabel(a: Attendee): string {
  if (a.streak >= 2) return `${a.streak} in a row`;
  if (a.streak === 1) return 'came last time';
  return `last came ${shortDay(a.last)}`;
}

function Attendance({ a }: { a?: Attendee }) {
  if (!a) return null;
  return (
    <p className="mt-1 text-sm text-slate-400">
      {a.count} {a.count === 1 ? 'meeting' : 'meetings'} attended (of {a.total})
      {a.streak >= 2 ? (
        <span className="ml-2 rounded-full border border-amber-700/60 bg-amber-950/30 px-2 py-0.5 text-xs text-amber-200">
          🔥 {a.streak} in a row
        </span>
      ) : (
        <> · {streakLabel(a)}</>
      )}
    </p>
  );
}

function Person({ e, a }: { e: Introduction; a?: Attendee }) {
  return (
    <li id={e.slug} className="scroll-mt-24 rounded-xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-xl font-semibold text-white">{e.name}</h2>
        {e.place ? <p className="text-sm text-slate-400">{e.place}</p> : null}
      </div>
      <Attendance a={a} />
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
  const [introductions, newcomerNotes, sessions] = await Promise.all([listIntroductions(), listNewcomerNotes(), listAttendance()]);
  const attendees = computeAttendance(sessions, introductions, ATTENDANCE_FIXES);
  const bySlug = new Map(attendees.map((a) => [a.slug, a]));
  const rank = new Map(attendees.map((a, i) => [a.slug, i]));
  // Most frequent first (the same order as the list above); anyone not yet counted keeps their place at the end.
  const entries = [...introductions].sort((x, y) => (rank.get(x.slug) ?? 1e6) - (rank.get(y.slug) ?? 1e6));
  // Regulars are named: two or more meetings, or anyone who has introduced themselves. One-time visitors are a count.
  const named = attendees.filter((a) => a.count >= 2 || a.hasIntro);
  const onceOnly = attendees.length - named.length;
  const since = sessions[0]?.session;
  const latest = [...entries.map(lastSession), sessions.at(-1)?.session ?? ''].reduce((m, s) => (s > m ? s : m), '');
  return (
    <main className="mx-auto w-full min-w-0 max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-medium uppercase tracking-[0.15em] text-cyan-300">Weekly listening sessions</p>
      <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Who comes</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-300">
        We don&rsquo;t usually know who will be joining us for the Monday call, but there are some frequent participants.
        Here is a list of the people who have come{since ? <> since {dayLabel(since)}</> : null}, most frequent first. If you
        are new, this is a good way to understand who has recently attended before or during your first session.
      </p>

      {named.length ? (
        <section aria-labelledby="who-comes" className="mt-8 rounded-xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6">
          <h2 id="who-comes" className="text-base font-semibold text-white">
            Most frequent first <span className="font-normal text-slate-400">({sessions.length} sessions)</span>
          </h2>
          <ol className="mt-3 divide-y divide-slate-800">
            {named.map((a) => (
              <li key={a.slug} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm">
                <span className="text-slate-100">
                  {a.hasIntro ? (
                    <a href={`#${a.slug}`} className="text-cyan-300 hover:text-cyan-200">
                      {a.name}
                    </a>
                  ) : (
                    a.name
                  )}
                </span>
                <span className="text-slate-400">
                  {a.count} {a.count === 1 ? 'meeting' : 'meetings'}
                  {' · '}
                  {a.streak >= 2 ? <span className="text-amber-200">🔥 {a.streak} in a row</span> : streakLabel(a)}
                </span>
              </li>
            ))}
          </ol>
          {onceOnly ? (
            <p className="mt-2 text-sm text-slate-400">
              And {onceOnly} {onceOnly === 1 ? 'person' : 'people'} who came once.
            </p>
          ) : null}
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Counted from Zoom&rsquo;s attendee list where we have it, and otherwise from who spoke in the session&rsquo;s
            transcript (someone who only listened then is not counted). A
            streak is the number of sessions in a row up to the latest one. Names link to the person&rsquo;s introduction
            where they have given one.
          </p>
        </section>
      ) : null}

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
            <Person key={e.slug} e={e} a={bySlug.get(e.slug)} />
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
