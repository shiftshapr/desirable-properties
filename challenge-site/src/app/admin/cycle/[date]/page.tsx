import type { Metadata } from 'next';
import CyclePipelineClient from '@/app/admin/cycle/CyclePipelineClient';

export const metadata: Metadata = {
  title: 'Cadence · Weekly cycle · Admin · Desirable Properties',
  robots: { index: false, follow: false },
};

/** One weekly cycle as a pipeline: /admin/cycle/2026-12-14, or /admin/cycle/current for this week. */
export default async function CyclePage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  return <CyclePipelineClient date={date} />;
}
