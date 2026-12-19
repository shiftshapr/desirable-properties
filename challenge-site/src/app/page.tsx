import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import ActivityToastHost from '@/components/ActivityToastHost';
import DPCardGrid from '@/components/DPCardGrid';
import LayerHero from '@/components/LayerHero';
import V1BookPanel from '@/components/V1BookPanel';
import SubstackLatestPanel from '@/components/SubstackLatestPanel';
import ThisWeekCard from '@/components/hubs/ThisWeekCard';
import WhoComes from '@/components/hubs/WhoComes';
import DiscussPatchLink from '@/components/DiscussPatchLink';
import { V1_LAUNCH_EVENT_PATH } from '@/lib/v1-launch-event';
import WorkgroupCountdownOverlay from '@/components/WorkgroupCountdownOverlay';
import RevealOnScroll from '@/components/motion/RevealOnScroll';
import MetaLayerWaitlistPopup from '@/components/MetaLayerWaitlistPopup';
import { fetchUnifiedActivity } from '@/lib/activity-feed';
import { fetchChallengeWorkgroups, fetchMetaLayerWaitlist } from '@/lib/govhub';
import { HUB_ORDER, HUBS, type HubOption } from '@/lib/hubs';
import { pageOpenGraph } from '@/lib/site-metadata';
import { thisWeekNow } from '@/lib/this-week.server';
import localData from '../data/desirable-properties.json';

export const revalidate = 0;

// Link previews announce the released Version 1.0.
export const metadata: Metadata = {
  openGraph: pageOpenGraph({
    title: 'The Layered Web, Version 1.0 | Desirable Properties',
    description:
      'Version 1.0 of The Layered Web: The Desirable Properties of a Meta-Layer is released (13 November 2026). Twenty-four properties for a trustworthy layer above the web, written in the open. Read it, then help shape Version 1.1.',
    path: '/',
  }),
};

/** How many property cards show before "See all 24". */
const DP_PREVIEW = 6;

function TileLink({ option, sessionHref }: { option: HubOption; sessionHref: string }) {
  const href = option.href === '/current_session' ? sessionHref : option.href;
  const className = 'text-sm text-cyan-300 hover:text-cyan-100';
  if (option.discussPatch) return <DiscussPatchLink href={href} className={className}>{option.title}</DiscussPatchLink>;
  if (option.external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {option.title}
      </a>
    );
  }
  return <Link href={href} className={className}>{option.title}</Link>;
}

const START_TILE_LINKS: HubOption[] = [
  { title: 'What this is, in 2 minutes', text: '', href: '/start-here', cta: '' },
  { title: 'Come to a Monday session', text: '', href: '/this-week', cta: '' },
];

export default async function Home() {
  const now = new Date();
  const week = await thisWeekNow();
  const [activity, workgroups, metaLayerWaitlist] = await Promise.all([
    fetchUnifiedActivity(12).catch(() => [] as Awaited<ReturnType<typeof fetchUnifiedActivity>>),
    fetchChallengeWorkgroups().catch(() => [] as Awaited<ReturnType<typeof fetchChallengeWorkgroups>>),
    fetchMetaLayerWaitlist().catch(() => null),
  ]);

  const dps = localData.desirable_properties;

  return (
    <main>
        <ActivityToastHost initialItems={activity} />
        <RevealOnScroll />
        {metaLayerWaitlist ? <MetaLayerWaitlistPopup joinUrl={metaLayerWaitlist.joinUrl} /> : null}
        {/* TODO: remove `hidden` and place overlay in hero or challenge section when ready */}
        <div className="hidden" aria-hidden="true">
          <WorkgroupCountdownOverlay initialNow={now.toISOString()} />
        </div>

        <LayerHero launchHref={V1_LAUNCH_EVENT_PATH} />

        {/* Where the weekly loop stands (src/lib/this-week.ts): meeting, record, screening, vote, results. */}
        <section aria-label="This week" className="border-b border-slate-800 bg-slate-950">
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            <ThisWeekCard status={week} now={now} />
          </div>
        </section>

        {/* The same five places as the header (src/lib/hubs.ts), so the home page teaches the menu. */}
        <section aria-labelledby="ways-in-heading" className="border-b border-slate-800 bg-slate-900/40">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div data-reveal>
              <h2 id="ways-in-heading" className="text-3xl font-bold text-white">Choose your way in</h2>
              <p className="mt-3 max-w-2xl text-slate-400">
                The same five places as the menu at the top. Each one opens a page of options.
              </p>
            </div>
            <ul data-reveal-stagger className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {HUB_ORDER.map((key) => {
                const hub = HUBS[key];
                const start = key === 'start';
                const links = start ? START_TILE_LINKS : hub.options.filter((o) => o.onHome).slice(0, 2);
                return (
                  <li
                    key={key}
                    className={`flex flex-col gap-2 rounded-xl p-5 ${
                      start ? 'border-2 border-cyan-400 bg-cyan-950/50' : 'border border-slate-800 bg-slate-900/70'
                    }`}
                  >
                    <h3 className="text-lg font-semibold text-white">
                      <Link href={hub.href} className="hover:text-cyan-100">
                        {hub.label}
                      </Link>
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-400">{hub.short}.</p>
                    <ul className="mt-auto space-y-1.5 pt-2">
                      {links.map((option) => (
                        <li key={option.title}>
                          <TileLink option={option} sessionHref={week.session.href} />
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* A few of the people who come (from /people). */}
        <div className="border-b border-slate-800">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6" data-reveal>
            <WhoComes />
          </div>
        </div>

        <div data-reveal>
          <V1BookPanel />
        </div>

        {/* Latest post from the gometa Substack (src/lib/estate-substack.ts); streams in, never holds up the page. */}
        <Suspense fallback={null}>
          <SubstackLatestPanel />
        </Suspense>

        {/* Browse the DPs: the first few, the rest one click away (other pages link to /#dps). */}
        <section id="dps" className="scroll-mt-20 border-b border-slate-800 bg-slate-900/40">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 data-reveal className="text-3xl font-bold text-white">The 24 properties</h2>
            <p className="mt-3 max-w-2xl text-slate-400">
              Shared design criteria for a layer above the web that supports trust, agency, safety and accountability.{' '}
              <Link href="/about" className="text-cyan-300 hover:text-cyan-200">
                What Desirable Properties are
              </Link>
            </p>
            <div className="mt-10">
              <DPCardGrid localDps={dps.slice(0, DP_PREVIEW)} workgroups={workgroups} />
            </div>
            <details className="group mt-8">
              <summary className="inline-flex cursor-pointer list-none rounded-lg border border-slate-700 px-5 py-3 text-sm font-medium text-slate-100 hover:border-slate-500 group-open:mb-8">
                <span className="group-open:hidden">See all {dps.length} properties</span>
                <span className="hidden group-open:inline">Show fewer</span>
              </summary>
              <DPCardGrid localDps={dps.slice(DP_PREVIEW)} workgroups={workgroups} />
            </details>
          </div>
        </section>
      </main>
  );
}
