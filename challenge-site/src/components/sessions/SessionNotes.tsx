import Link from 'next/link';
import MeetingNotes from '@/components/sessions/MeetingNotes';
import { sessionDayLabel } from '@/components/sessions/ProposeForNextSession';
import { readNotesView } from '@/lib/meeting-notes/store.server';

/**
 * The notes sent to THIS session, on its own page (Daveed, 20 Dec 2026): "they also need to go into the corresponding
 * session pad, with the ability for people to reply to them". Before and during the meeting it carries the form;
 * afterwards it stays as part of the session's record, and people can still reply under each note. A held session
 * with no notes shows nothing.
 */
export default async function SessionNotes({ date }: { date: string }) {
  const view = await readNotesView(date).catch(() => null);
  if (!view) return null;
  if (!view.open && !view.notes.length) return null;
  const label = `the ${sessionDayLabel(date)} session`;
  return (
    <section id="notes" aria-labelledby="notes-heading" className="mt-8 scroll-mt-24 rounded-2xl border border-violet-700/60 bg-violet-950/20 px-5 py-5 sm:px-6">
      <h2 id="notes-heading" className="text-2xl font-semibold text-white">
        {view.open ? 'Notes to this meeting' : 'Notes sent to this meeting'}
      </h2>
      <p className="mt-3 text-slate-300">
        {view.open ? (
          <>
            Can&apos;t make it? Send a short note, with your name or anonymously, and the host reads it aloud or posts it
            in the meeting chat. Anyone can reply under a note.{' '}
            <Link href="/send-a-note" className="text-cyan-300 underline hover:text-cyan-200">
              Share this form
            </Link>
          </>
        ) : (
          <>Notes people sent to this meeting. Anyone can still reply under a note.</>
        )}
      </p>
      <MeetingNotes date={date} sessionLabel={label} initial={view} />
    </section>
  );
}
