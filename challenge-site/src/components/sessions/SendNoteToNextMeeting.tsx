import Link from 'next/link';
import MeetingNotes from '@/components/sessions/MeetingNotes';
import { sessionDayLabel } from '@/components/sessions/ProposeForNextSession';
import { upcomingNoteTarget } from '@/lib/meeting-notes/store.server';

/**
 * "Can't make it? Send a note": at /send-a-note and on the page of an announced meeting (Daveed, 14 Dec 2026). Session
 * pages (/events/<slug>) carry the same form in SessionNotes. Targets the
 * earliest session that has not ended (so it works during the meeting too); renders nothing when none is planned.
 * `date` pins it to one session (that session's own page).
 */
export default function SendNoteToNextMeeting({ date, standalone = false }: { date?: string; standalone?: boolean }) {
  const target = upcomingNoteTarget();
  const pinned = date ?? target?.date;
  if (!pinned || (!date && !target)) return null;
  const label = `the ${sessionDayLabel(pinned)} session`;
  const Heading = standalone ? 'h1' : 'h2';
  return (
    <section id="send-a-note" aria-labelledby="send-a-note-heading" className="mt-8 scroll-mt-24 rounded-2xl border border-violet-700/60 bg-violet-950/20 px-5 py-5 sm:px-6">
      <Heading id="send-a-note-heading" className={standalone ? 'text-3xl font-bold text-white' : 'text-2xl font-semibold text-white'}>
        Can&apos;t make it? Send a note to the {sessionDayLabel(pinned)} session
      </Heading>
      <p className="mt-3 text-slate-300">
        Anyone can send a short note to the next meeting, with your name or anonymously. The host reads it aloud or
        posts it in the meeting chat, whichever you choose. You can send one during the meeting too, and anyone can
        reply under a note. Notes also stay on the
        session page of the week they were sent.
        {standalone ? null : (
          <>
            {' '}
            <Link href="/send-a-note" className="text-cyan-300 underline hover:text-cyan-200">
              Share this form
            </Link>
          </>
        )}
      </p>
      <MeetingNotes date={pinned} sessionLabel={label} />
    </section>
  );
}
