import localFont from 'next/font/local';
import { loadCalendarItems } from '@/lib/calendar/calendar.server';
import CalendarClient from './CalendarClient';

// Self-hosted (src/fonts, OFL): the food-1 lexicon's display and body faces.
const display = localFont({ src: '../../fonts/bricolage-grotesque-latin-wght-normal.woff2', weight: '200 800', display: 'swap', variable: '--font-cal-display' });
const body = localFont({ src: '../../fonts/literata-latin-wght-normal.woff2', weight: '200 900', display: 'swap', variable: '--font-cal-body' });

/** The calendar for one month (yyyy-mm). Items are gathered per request from the session, ballot and plan stores. */
export default async function CalendarView({ month, q = '', speaker = '' }: { month: string; q?: string; speaker?: string }) {
  const items = await loadCalendarItems();
  return (
    <div className={`${display.variable} ${body.variable}`} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <CalendarClient items={items} month={month} nowIso={new Date().toISOString()} initialQ={q.slice(0, 120)} initialSpeaker={speaker.slice(0, 120)} />
    </div>
  );
}
