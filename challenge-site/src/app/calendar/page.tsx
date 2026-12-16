import type { Metadata } from 'next';
import { SITE_NAME } from '@/lib/site-metadata';
import { pacificDate } from '@/lib/calendar/calendar-core';
import CalendarView from './CalendarView';

/** /calendar: this month (Pacific) of the DP series; /calendar/yyyy-mm for any other. Design: owner, 14 Dec 2026. */
export const dynamic = 'force-dynamic';

const metadata: Metadata = {
  title: `Calendar | ${SITE_NAME}`,
  description:
    'The Desirable Properties series month by month: sessions and their subjects, the book club reading, verification, council screening and vote windows, with a search across every session transcript.',
};

type Props = { searchParams: Promise<{ q?: string; speaker?: string }> };

const one = (v: unknown) => (typeof v === 'string' ? v : '');

/** A search result page is not for search engines: people's words stay on their session pages. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  return one(sp.q) || one(sp.speaker) ? { ...metadata, robots: { index: false, follow: true } } : metadata;
}

export default async function CalendarPage({ searchParams }: Props) {
  const sp = await searchParams;
  return <CalendarView month={pacificDate(new Date().toISOString()).slice(0, 7)} q={one(sp.q)} speaker={one(sp.speaker)} />;
}
