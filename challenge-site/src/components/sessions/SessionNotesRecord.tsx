import MeetingNotes from '@/components/sessions/MeetingNotes';
import { sessionDayLabel } from '@/components/sessions/ProposeForNextSession';
import { readNotesView, upcomingNoteTarget } from '@/lib/meeting-notes/store.server';

/**
 * The notes people sent to THIS session, on its own page, for good, with replies (Daveed, 20 Dec 2026: "They also need
 * to go into the corresponding session pad, with the ability for people to reply to them"). While the session is
 * still the one taking notes, SendNoteToNextMeeting already shows them with the form, so this renders nothing then.
 * Renders nothing when the session got no notes or the database is unreadable.
 */
export default async function SessionNotesRecord({ date }: { date: string }) {
  if (upcomingNoteTarget()?.date === date) return null;
  const view = await readNotesView(date).catch(() => null);
  if (!view || !view.notes.length) return null;
  const label = `the ${sessionDayLabel(date)} session`;
  return (
    <section id="session-notes" aria-labelledby="session-notes-heading" className="mt-8 scroll-mt-24 rounded-2xl border border-violet-700/60 bg-violet-950/20 px-5 py-5 sm:px-6">
      <h2 id="session-notes-heading" className="text-2xl font-semibold text-white">
        Notes from people who couldn&apos;t be at {label}
      </h2>
      <p className="mt-3 text-slate-300">
        Sent through the &ldquo;Send a note&rdquo; form, to be read aloud or posted in the meeting chat. Anyone can reply to them here, with a name or anonymously.
      </p>
      <MeetingNotes date={date} sessionLabel={label} initial={view} record />
    </section>
  );
}
