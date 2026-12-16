import type { Metadata } from 'next';
import Link from 'next/link';
import LeadASegmentSection from '@/components/sessions/LeadASegmentSection';

/** Sign up to co-lead a segment of an upcoming Monday session (Daveed, 15 Dec 2026). The link for emails and Luma. */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Lead a segment of a session | Desirable Properties',
  description: 'Co-lead the meta-layer opening, the ballot results and listening, or the book club chapter at an upcoming Monday session.',
};

export default async function LeadPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date } = await searchParams;
  const section = await LeadASegmentSection({ standalone: true, pagePath: '/lead', select: typeof date === 'string' ? date : undefined });
  return (
    <main className="mx-auto max-w-5xl px-4 py-12 text-slate-300 sm:px-6">
      <Link href="/calendar" className="text-cyan-300 underline">Calendar</Link>
      {section ?? <p className="mt-8">No upcoming sessions yet.</p>}
    </main>
  );
}
