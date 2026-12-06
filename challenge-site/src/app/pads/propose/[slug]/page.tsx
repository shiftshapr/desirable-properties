import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProposerPadClient from '@/components/pads/ProposerPadClient';
import { isPadSlug } from '@/lib/pads/proposer-pad-core';

/** A proposer pad: private, sign-in only, never indexed. The content loads in the browser with the member's session. */
export const metadata: Metadata = {
  title: 'Your proposal pad | Desirable Properties',
  description: 'Review, edit and approve the DP proposals drafted from your input.',
  robots: { index: false, follow: false },
};

type Params = Promise<{ slug: string }>;

export default async function ProposerPadPage({ params }: { params: Params }) {
  const { slug } = await params;
  if (!isPadSlug(slug)) notFound();
  return <ProposerPadClient slug={slug} />;
}
