import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SITE_NAME } from '@/lib/site-metadata';
import CalendarView from '../CalendarView';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ month: string }>; searchParams: Promise<{ q?: string; speaker?: string }> };

const one = (v: unknown) => (typeof v === 'string' ? v : '');

const MONTH = /^(20\d\d)-(0[1-9]|1[0-2])$/;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { month } = await params;
  const sp = await searchParams;
  if (!MONTH.test(month)) return {};
  const [y, m] = month.split('-').map(Number);
  const label = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return {
    title: `Calendar, ${label} | ${SITE_NAME}`,
    alternates: { canonical: `/calendar/${month}` },
    ...(one(sp.q) || one(sp.speaker) ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function CalendarMonthPage({ params, searchParams }: Props) {
  const { month } = await params;
  if (!MONTH.test(month)) notFound();
  const sp = await searchParams;
  return <CalendarView month={month} q={one(sp.q)} speaker={one(sp.speaker)} />;
}
