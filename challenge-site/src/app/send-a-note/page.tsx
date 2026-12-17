import type { Metadata } from 'next';
import Link from 'next/link';
import SendNoteToNextMeeting from '@/components/sessions/SendNoteToNextMeeting';

/** The link for emails and Luma: send a note to the next DP session (Daveed, 14 Dec 2026). */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Send a note to the next meeting | Desirable Properties',
  description: "Can't make the next DP session? Send a note, with your name or anonymously, to be read aloud or posted in the meeting chat.",
};

export default function SendANotePage() {
  const section = SendNoteToNextMeeting({ standalone: true });
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-slate-300 sm:px-6">
      <Link href="/events" className="text-cyan-300 underline">All sessions and events</Link>
      {section ?? (
        <section className="mt-8">
          <h1 className="text-3xl font-bold text-white">Send a note to the next meeting</h1>
          <p className="mt-3">The next session is not on the calendar yet. Check back soon, or see <Link href="/events" className="text-cyan-300 underline">all events</Link>.</p>
        </section>
      )}
    </main>
  );
}
