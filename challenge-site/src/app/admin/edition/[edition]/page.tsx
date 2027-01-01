import type { Metadata } from 'next';
import EditionRunClient from '@/app/admin/edition/EditionRunClient';

export const metadata: Metadata = {
  title: 'Cadence · Book edition · Admin · Desirable Properties',
  robots: { index: false, follow: false },
};

/** One edition's way from open proposals to a published book: /admin/edition/1.1, or /admin/edition/current. */
export default async function EditionPage({ params }: { params: Promise<{ edition: string }> }) {
  const { edition } = await params;
  return <EditionRunClient edition={edition} />;
}
