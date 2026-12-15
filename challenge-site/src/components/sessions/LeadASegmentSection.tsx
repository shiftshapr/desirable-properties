import Link from 'next/link';
import LeadASegment from '@/components/sessions/LeadASegment';
import { addDays, prepKit, upcomingMondays, type PrepKit } from '@/lib/segments/segments-core';
import { prepInputsFor } from '@/lib/segments/segments.server';

const SEGMENT_KEYS = ['host', 'opening', 'ballot', 'book_club'];

/** Today in Pacific time, or tomorrow once today's session (10:00 to 11:30 PT) has ended. */
function firstSignupDay(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const g = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
  const today = `${g('year')}-${g('month')}-${g('day')}`;
  return `${g('hour')}:${g('minute')}` >= '11:30' ? addDays(today, 1) : today;
}

/**
 * "Lead a segment of an upcoming session" (Daveed, 15 Dec 2026): on every session pad and at /lead. Lists the next
 * eight Mondays; `date` pins it to one session (that session's own pad). Renders on the server so the prep kits carry
 * the session plan's subject, learning pads and the book club reading.
 */
export default async function LeadASegmentSection({ date, standalone = false, pagePath, select }: { date?: string; standalone?: boolean; pagePath: string; select?: string }) {
  const today = firstSignupDay();
  const dates = date ? (date >= today ? [date] : []) : upcomingMondays(today, 8);
  if (!dates.length) return null;
  const inputs = await prepInputsFor(dates);
  const kits: Record<string, Record<string, PrepKit>> = {};
  for (const d of dates) kits[d] = Object.fromEntries(SEGMENT_KEYS.map((k) => [k, prepKit(k, inputs[d])]));
  const Heading = standalone ? 'h1' : 'h2';
  return (
    <section id="lead-a-segment" aria-labelledby="lead-a-segment-heading" className="mt-8 scroll-mt-24 rounded-2xl border border-cyan-800/60 bg-cyan-950/10 px-5 py-5 sm:px-6">
      <Heading id="lead-a-segment-heading" className={standalone ? 'text-3xl font-bold text-white' : 'text-2xl font-semibold text-white'}>
        Lead a segment of {date ? 'this' : 'an upcoming'} session
      </Heading>
      <p className="mt-3 text-slate-300">
        Every Monday session has a host for the whole meeting and three segments, in this order: the meta-layer opening
        on the session&apos;s subject, the ballot results and listening, and the book club chapter. Each segment takes
        one to three co-leads. Open parts take you straight away; gated ones need an admin&apos;s OK. Co-leads and the
        host get a prep kit with the learning pads and links they need.
        {standalone ? null : (
          <>
            {' '}
            <Link href="/lead" className="text-cyan-300 underline hover:text-cyan-200">All upcoming sessions</Link>
          </>
        )}
      </p>
      <LeadASegment dates={dates} initialDate={select && dates.includes(select) ? select : dates[0]} kits={kits} pinned={Boolean(date)} signInHref={`/login?next=${encodeURIComponent(`${pagePath}#lead-a-segment`)}`} />
    </section>
  );
}
