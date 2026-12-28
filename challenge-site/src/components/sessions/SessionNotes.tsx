import Link from 'next/link';
import MeetingNotes from '@/components/sessions/MeetingNotes';
import { sessionDayLabel } from '@/components/sessions/ProposeForNextSession';
import { sessionPageNotes, type NotesView } from '@/lib/meeting-notes/core';
import { noteTargets, readNotesView, upcomingNoteTarget } from '@/lib/meeting-notes/store.server';
import { sessionWeekLabel } from '@/lib/sessions/session-labels';

const link = 'text-cyan-300 underline hover:text-cyan-200';

/** "2 notes, 1 still waiting to be read or posted" */
function countLabel(view: NotesView): string {
  const waiting = view.notes.filter((n) => n.status === 'waiting').length;
  const total = `${view.notes.length} ${view.notes.length === 1 ? 'note' : 'notes'}`;
  return waiting ? `${total}, ${waiting} still waiting to be read or posted` : total;
}

/**
 * The notes on a session's page: the ones sent during its week (Daveed, 27 Dec 2026: "only show notes sent during the
 * week, not last week"). A session is the week that starts with its meeting, so once the meeting has ended these are
 * the notes for the next one, with the form while that is still to come; before and during the meeting they are the
 * notes for it. The notes this page's own meeting received were sent the week before, so they are on that week's page,
 * and one line here links to them with how many still wait to be read. People can reply under a note on any page.
 * `now` is the page's clock (staging's ?asOf preview).
 */
export default async function SessionNotes({ date, now }: { date: string; now: Date }) {
  const { show, own, ownOn } = sessionPageNotes(noteTargets(), date, now);
  const [view, ownView] = await Promise.all([
    show ? readNotesView(show.date).catch(() => null) : null,
    own ? readNotesView(own.date).catch(() => null) : null,
  ]);
  const upcoming = upcomingNoteTarget(now);
  const label = show ? `the ${sessionDayLabel(show.date)} session` : '';
  const listed = view && (view.open || view.notes.length) ? view : null;
  const ownNotes = ownView?.notes.length ? ownView : null;
  const invite = upcoming && !listed?.open ? upcoming : null;
  if (!listed && !ownNotes && !invite) return null;
  return (
    <section id="notes" aria-labelledby="notes-heading" className="mt-8 scroll-mt-24 rounded-2xl border border-violet-700/60 bg-violet-950/20 px-5 py-5 sm:px-6">
      {/* Links shared before 27 Dec 2026 point at #send-a-note, then a section of its own. */}
      <span id="send-a-note" className="scroll-mt-24" />
      <h2 id="notes-heading" className="text-2xl font-semibold text-white">
        {listed?.open ? <>Can&apos;t make it? Send a note to {label}</> : listed ? `Notes sent in the week of ${sessionWeekLabel(date)}` : 'Notes to the meeting'}
      </h2>
      {listed?.open ? (
        <p className="mt-3 text-slate-300">
          Send a short note, with your name or anonymously, and the host reads it aloud or posts it in the meeting chat,
          whichever you choose. You can send one during the meeting too, and anyone can reply under a note.{' '}
          <Link href="/send-a-note" className={link}>Share this form</Link>
        </p>
      ) : listed ? (
        <p className="mt-3 text-slate-300">
          These were sent for {label}. Anyone can still reply under a note.
        </p>
      ) : null}
      {listed && show ? <MeetingNotes date={show.date} sessionLabel={label} initial={listed} /> : null}
      {invite ? (
        <p className="mt-4 text-slate-300">
          Can&apos;t make the next one?{' '}
          <Link href="/send-a-note" className={link}>Send a note to the {sessionDayLabel(invite.date)} session</Link>
        </p>
      ) : null}
      {ownNotes && ownOn ? (
        <p className="mt-6 border-t border-violet-800/60 pt-4 text-sm text-slate-300">
          Notes for the {sessionDayLabel(date)} meeting were sent the week before:{' '}
          <Link href={`${ownOn.href}#notes`} className={link}>
            see them with {sessionWeekLabel(ownOn.date)}
          </Link>{' '}
          ({countLabel(ownNotes)}).
        </p>
      ) : ownNotes ? (
        <div className="mt-6 border-t border-violet-800/60 pt-4">
          <h3 className="text-lg font-semibold text-white">Notes sent to the {sessionDayLabel(date)} meeting</h3>
          <MeetingNotes date={date} sessionLabel={`the ${sessionDayLabel(date)} session`} initial={ownNotes} />
        </div>
      ) : null}
    </section>
  );
}
