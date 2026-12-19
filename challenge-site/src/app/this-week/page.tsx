import type { Metadata } from 'next';
import Link from 'next/link';
import HubCards from '@/components/hubs/HubCards';
import HubHeader from '@/components/hubs/HubHeader';
import ThisWeekCard from '@/components/hubs/ThisWeekCard';
import NamedTabLink from '@/components/NamedTabLink';
import { HUBS } from '@/lib/hubs';
import { pageOpenGraph } from '@/lib/site-metadata';
import { thisWeekNow } from '@/lib/this-week.server';

export const dynamic = 'force-dynamic';

const DESCRIPTION = 'The Monday session, the record, the vote and the results: where this week stands and what you can do now.';

export const metadata: Metadata = {
  title: 'This week | Desirable Properties',
  description: DESCRIPTION,
  openGraph: pageOpenGraph({ title: 'This week | Desirable Properties', description: DESCRIPTION, path: '/this-week' }),
};

/** Hub: the weekly loop (src/lib/this-week.ts) and its option cards (src/lib/hubs.ts). */
export default async function ThisWeekPage() {
  const status = await thisWeekNow(2000);
  const now = new Date();
  const hub = HUBS.thisWeek;
  const options = hub.options.map((o) => (o.href === '/current_session' ? { ...o, href: status.session.href } : o));
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <HubHeader hub={hub} />
      <section aria-label="Where this week stands" className="mt-8">
        <ThisWeekCard status={status} now={now} />
      </section>
      <section aria-labelledby="this-week-options" className="mt-12">
        <h2 id="this-week-options" className="sr-only">
          What you can do this week
        </h2>
        <HubCards options={options} headingLevel="h3" />
      </section>
      <p className="mt-10 text-sm text-slate-400">
        New to the sessions? <Link href="/start-here" className="text-cyan-300 hover:text-cyan-200">Start here</Link>,
        or{' '}
        <NamedTabLink href="/agent" className="text-cyan-300 hover:text-cyan-200">
          ask Deepi
        </NamedTabLink>
        .
      </p>
    </main>
  );
}
