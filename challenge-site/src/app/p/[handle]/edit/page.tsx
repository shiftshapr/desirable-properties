import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ContributorEditor from '@/components/contributors/ContributorEditor';
import { findContributor } from '@/lib/contributors.server';

export const metadata: Metadata = { title: 'Edit your contributor page – Desirable Properties', robots: { index: false, follow: false } };

export default async function EditContributorPage({ params }: { params: Promise<{ handle: string }> }) {
  const person = findContributor((await params).handle);
  if (!person) notFound();
  return (
    <main className="mx-auto w-full min-w-0 max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold text-white">Your contributor page</h1>
      <ContributorEditor slug={person.slug} name={person.name} />
    </main>
  );
}
