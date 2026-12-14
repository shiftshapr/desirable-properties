import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import IdeaPadClient from '@/components/pads/IdeaPadClient';
import { isIdeaSlug } from '@/lib/pads/idea-pad-core';

/**
 * An idea pad (Gov Hub pad kind `idea`): one person develops their idea into a proposal. Private until they open it
 * to the public, so never indexed; the content loads in the browser with the member's session.
 */
export const metadata: Metadata = {
  title: 'Idea pad | Desirable Properties',
  description: 'One person develops their idea into a proposal, from their own words.',
  robots: { index: false, follow: false },
};

type Params = Promise<{ slug: string }>;

export default async function IdeaPadPage({ params }: { params: Params }) {
  const { slug } = await params;
  if (!isIdeaSlug(slug)) notFound();
  return <IdeaPadClient slug={slug} />;
}
