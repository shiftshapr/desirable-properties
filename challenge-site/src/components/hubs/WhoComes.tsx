import Link from 'next/link';
import { computeAttendance, repeatAttendees } from '@/lib/introductions-core';
import { ATTENDANCE_FIXES, listAttendance, listIntroductions } from '@/lib/introductions-store.server';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/**
 * "Who comes on Mondays": people who have come to two or more sessions (the attendance on /people), most frequent
 * first. A chip links to the person's introduction when they have one, otherwise to /people. One-time visitors never
 * show. Renders nothing if no one qualifies or the stores can't be read.
 */
export default async function WhoComes({ limit = 12 }: { limit?: number }) {
  const [introductions, sessions] = await Promise.all([
    listIntroductions().catch(() => []),
    listAttendance().catch(() => []),
  ]);
  const shown = repeatAttendees(computeAttendance(sessions, introductions, ATTENDANCE_FIXES), limit);
  if (!shown.length) return null;
  return (
    <section aria-labelledby="who-comes-heading" className="md:flex md:items-center md:gap-10">
      <div className="md:w-80 md:shrink-0">
        <h2 id="who-comes-heading" className="text-2xl font-bold text-white sm:text-3xl">
          Who comes on Mondays
        </h2>
        <p className="mt-3 text-base leading-relaxed text-slate-400">
          The people who keep coming back: builders, researchers and community stewards. Meet them before your first call.
        </p>
        <Link
          href="/people"
          className="mt-4 inline-flex rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-100 no-underline hover:border-slate-500"
        >
          Meet everyone →
        </Link>
      </div>
      <ul className="mt-6 flex flex-wrap gap-3 md:mt-0">
        {shown.map((person) => (
          <li key={person.slug}>
            <Link
              href={person.hasIntro ? `/people#${person.slug}` : '/people'}
              className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/70 py-1.5 pl-1.5 pr-4 text-sm text-slate-200 no-underline hover:border-slate-600 hover:text-white"
            >
              <span
                aria-hidden
                className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-900 text-xs font-semibold text-cyan-100"
              >
                {initials(person.name)}
              </span>
              {person.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
