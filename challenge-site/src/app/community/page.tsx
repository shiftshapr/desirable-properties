import type { Metadata } from 'next';
import HubCards from '@/components/hubs/HubCards';
import HubHeader from '@/components/hubs/HubHeader';
import WhoComes from '@/components/hubs/WhoComes';
import { HUBS } from '@/lib/hubs';
import { pageOpenGraph } from '@/lib/site-metadata';

export const dynamic = 'force-dynamic';

const DESCRIPTION = 'The people, workgroups and sessions behind the Desirable Properties.';

export const metadata: Metadata = {
  title: 'Community | Desirable Properties',
  description: DESCRIPTION,
  openGraph: pageOpenGraph({ title: 'Community | Desirable Properties', description: DESCRIPTION, path: '/community' }),
};

/** Hub: people, workgroups, past sessions (src/lib/hubs.ts). */
export default function CommunityPage() {
  const hub = HUBS.community;
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <HubHeader hub={hub} />
      <section aria-labelledby="community-options" className="mt-10">
        <h2 id="community-options" className="sr-only">
          Ways in
        </h2>
        <HubCards options={hub.options} headingLevel="h3" />
      </section>
      <div className="mt-14">
        <WhoComes />
      </div>
    </main>
  );
}
