import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import ActivityToastHost from '@/components/ActivityToastHost';
import ChallengeActivity from '@/components/ChallengeActivity';
import DiscussPatchLink from '@/components/DiscussPatchLink';
import CurrentSessionHomePanel from '@/components/CurrentSessionHomePanel';
import DPCardGrid from '@/components/DPCardGrid';
import LayerHero from '@/components/LayerHero';
import StartHereHomePanel from '@/components/StartHereHomePanel';
import LayeredWebVideoCarousel from '@/components/LayeredWebVideoCarousel';
import V1BookPanel from '@/components/V1BookPanel';
import SubstackLatestPanel from '@/components/SubstackLatestPanel';
import NorthStarServicesPanel from '@/components/NorthStarServicesPanel';
import { layeredWebVideosAt } from '@/data/layered-web-videos';
import { V1_LAUNCH_EVENT_PATH, V1_LAUNCH_SHORT } from '@/lib/v1-launch-event';
import WorkgroupCountdownOverlay from '@/components/WorkgroupCountdownOverlay';
import RevealOnScroll from '@/components/motion/RevealOnScroll';
import MetaLayerWaitlistPopup from '@/components/MetaLayerWaitlistPopup';
import { fetchUnifiedActivity } from '@/lib/activity-feed';
import {
  fetchChallengeWorkgroups,
  fetchMetaLayerWaitlist,
  govhubUrl,
  bookDiscussHref,
  DESIRABLE_PROPERTIES_BOOK_HOST,
} from '@/lib/govhub';
import { WORKGROUPS_LIST_HREF } from '@/lib/routes';
import { pageOpenGraph } from '@/lib/site-metadata';
import localData from '../data/desirable-properties.json';
import V1PhaseText from '@/components/v1/V1PhaseText';

export const revalidate = 0;

// Visible copy and <title> unchanged; link previews announce the released Version 1.0.
export const metadata: Metadata = {
  openGraph: pageOpenGraph({
    title: 'The Layered Web, Version 1.0 | Desirable Properties',
    description:
      'Version 1.0 of The Layered Web: The Desirable Properties of a Meta-Layer is released (13 November 2026). Twenty-four properties for a trustworthy layer above the web, written in the open. Read it, then help shape Version 1.1.',
    path: '/',
  }),
};

const MISSING_ITEMS = [
  'Candidate DPs',
  'Missing requirements',
  'Emerging challenges',
  'New implementation opportunities',
];

export default async function Home() {
  const now = new Date();
  const [activity, workgroups, metaLayerWaitlist] = await Promise.all([
    fetchUnifiedActivity(12).catch(() => [] as Awaited<ReturnType<typeof fetchUnifiedActivity>>),
    fetchChallengeWorkgroups().catch(() => [] as Awaited<ReturnType<typeof fetchChallengeWorkgroups>>),
    fetchMetaLayerWaitlist().catch(() => null),
  ]);

  const dps = localData.desirable_properties;
  const activeWorkgroups = workgroups.filter((wg) => wg.status === 'active').length;

  return (
    <main>
        <ActivityToastHost initialItems={activity} />
        <RevealOnScroll />
        {metaLayerWaitlist ? <MetaLayerWaitlistPopup joinUrl={metaLayerWaitlist.joinUrl} /> : null}
        {/* TODO: remove `hidden` and place overlay in hero or challenge section when ready */}
        <div className="hidden" aria-hidden="true">
          <WorkgroupCountdownOverlay initialNow={now.toISOString()} />
        </div>

        <LayerHero workgroupHref={WORKGROUPS_LIST_HREF} />

        {/* The current community session (src/lib/current-session.ts). */}
        <CurrentSessionHomePanel now={now} />

        {/* Version 1.0 launch: the 57-second short (click to play, captions burned in) and the launch event page. */}
        <section aria-labelledby="v1-launch-short-heading" className="border-b border-slate-800 bg-slate-900/60">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6" data-reveal>
            <div className="grid gap-5 rounded-xl border border-amber-400/40 bg-amber-950/20 p-4 sm:p-5 md:grid-cols-[3fr_2fr] md:items-center md:gap-8">
              <video
                className="aspect-video w-full rounded-lg border border-slate-800 bg-black"
                controls
                preload="none"
                playsInline
                poster={V1_LAUNCH_SHORT.poster}
                aria-label={V1_LAUNCH_SHORT.title}
              >
                <source src={V1_LAUNCH_SHORT.src} type="video/mp4" />
                <a href={V1_LAUNCH_SHORT.src}>Download the launch short (MP4)</a>
              </video>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">
                  Version 1.0 launch · 13 November 2026
                </p>
                <h2 id="v1-launch-short-heading" className="mt-2 text-xl font-semibold text-white sm:text-2xl">
                  The launch in {V1_LAUNCH_SHORT.seconds} seconds
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Watch the full video, read the summary and transcript on the launch event page.
                </p>
                <Link
                  href={V1_LAUNCH_EVENT_PATH}
                  className="mt-4 inline-block rounded-lg border border-amber-400/50 px-4 py-2 text-sm font-medium text-amber-200 no-underline hover:border-amber-300/80 hover:text-amber-100"
                >
                  Launch event →
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div data-reveal>
          <V1BookPanel />
        </div>

        {/* Latest post from the gometa Substack (src/lib/estate-substack.ts); streams in, never holds up the page. */}
        <Suspense fallback={null}>
          <SubstackLatestPanel />
        </Suspense>

        {/* The Layered Web videos (src/data/layered-web-videos.ts) */}
        <section aria-labelledby="layered-web-videos-heading" className="border-b border-slate-800">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <div data-reveal>
              <h2 id="layered-web-videos-heading" className="text-3xl font-bold text-white">The Layered Web</h2>
              <p className="mt-3 max-w-2xl text-slate-400">
                Short videos on why the web needs a layer above the page, and what the 24 properties are for.
              </p>
            </div>
            <div className="mt-6" data-reveal>
              <LayeredWebVideoCarousel videos={layeredWebVideosAt(now)} />
            </div>
          </div>
        </section>

        <div data-reveal>
          <NorthStarServicesPanel />
        </div>

        <div data-reveal>
          <StartHereHomePanel />
        </div>

        {/* What Are Desirable Properties? */}
        <section className="border-b border-slate-800 bg-slate-900/40">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 data-reveal className="text-3xl font-bold text-white">What Are Desirable Properties?</h2>
            <div data-reveal className="mt-6 max-w-3xl space-y-4 text-lg leading-relaxed text-slate-300">
              <p>
                Desirable Properties provide the shared design criteria for a Meta-Layer that
                supports trust, agency, safety, accountability, contextual integrity, collective
                intelligence, and human flourishing.
              </p>
              <p>
                The challenge is to continually refine, test, and operationalize these properties
                through governance, implementation, and real-world experimentation.{' '}
                <Link href="/about" className="text-cyan-300 hover:text-cyan-200">
                  Read the full framing on About
                </Link>
                .
              </p>
            </div>
          </div>
        </section>

        {/* Current DP Challenge */}
        <section id="challenge" className="border-b border-slate-800">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div data-reveal className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-3xl font-bold text-white">Current DP Challenge</h2>
                <p className="mt-3 max-w-2xl text-slate-400">
                  <V1PhaseText
                    before="Version 0.77 remains the working draft through Thursday. V1.0 releases Friday, November 13, 2026, 10–11 AM PT."
                    during="Version 1.0 is live. The 0.77 working draft is the record that led here."
                  />{' '}
                  <Link href="/challenge#timeline" className="text-cyan-300 hover:text-cyan-200">
                    View full timeline →
                  </Link>
                </p>
              </div>
              <div className="flex gap-6 text-sm text-slate-400">
                <p>
                  <span className="block text-2xl font-semibold text-white">{dps.length}</span>{' '}
                  canonical DPs
                </p>
                <p>
                  <span className="block text-2xl font-semibold text-white">{activeWorkgroups}</span>{' '}
                  active workgroups
                </p>
              </div>
            </div>
            <div className="mt-10" data-reveal>
              <h3 className="text-lg font-semibold text-white">Recent activity</h3>
              <div className="mt-4">
                <ChallengeActivity items={activity} />
              </div>
              <p className="mt-4 text-sm text-slate-500">
                <Link href="/activity" className="text-cyan-300 hover:text-cyan-200">
                  View full activity feed →
                </Link>
              </p>
            </div>
          </div>
        </section>

        {/* Browse the DPs */}
        <section id="dps" className="border-b border-slate-800 bg-slate-900/40">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 data-reveal className="text-3xl font-bold text-white">Browse the DPs</h2>
            <div className="mt-10">
              <DPCardGrid localDps={dps} workgroups={workgroups} />
            </div>
          </div>
        </section>

        {/* Missing Something? */}
        <section id="missing" className="border-b border-slate-800">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div data-reveal>
              <h2 className="text-3xl font-bold text-white">Missing Something?</h2>
              <p className="mt-4 max-w-2xl text-lg text-slate-300">
                The current DPs are not assumed to be complete.
              </p>
              <p className="mt-2 max-w-2xl text-lg font-medium text-white">
                Have we missed a property?
              </p>
              <p className="mt-4 text-slate-400">Help identify:</p>
            </div>
            <ul data-reveal-stagger className="mt-4 grid gap-3 sm:grid-cols-2">
              {MISSING_ITEMS.map((item) => (
                <li
                  key={item}
                  className="rounded-lg border border-amber-900/40 bg-amber-950/20 px-4 py-3 text-amber-100/90"
                >
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={govhubUrl('/submit/?layer=the-metaweb')}
                className="rounded-lg bg-cyan-700 px-5 py-3 text-sm font-medium text-white hover:bg-cyan-600"
              >
                Submit Candidate DP
              </a>
              <Link
                href="/workgroups/dp-discovery"
                className="rounded-lg border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:border-slate-500"
              >
                DP Discovery workgroup
              </Link>
            </div>
          </div>
        </section>

        {/* Two primary journeys, plus optional AI assist */}
        <section>
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <div data-reveal>
              <h2 className="text-3xl font-bold text-white">Two Ways to Get Involved</h2>
              <p className="mt-3 max-w-2xl text-slate-400">
                New? Start on <Link href="/start-here" className="text-cyan-300 hover:text-cyan-200">Start Here</Link>.
                Pick a path, or do both.
              </p>
            </div>
            <ul data-reveal-stagger className="mt-10 grid gap-5 sm:grid-cols-3">
              <li className="flex h-full flex-col rounded-xl border-2 border-violet-500/70 bg-violet-950/30 p-6">
                <span className="text-2xl" aria-hidden>
                  🤝
                </span>
                <h3 className="mt-3 text-lg font-semibold text-white">Collaborate page</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">
                  Join a DP workgroup workspace: Astra, Review (promote, then publish), and Canopi
                  toward Version 1.0.
                </p>
                <Link
                  href={WORKGROUPS_LIST_HREF}
                  className="mt-5 inline-flex w-fit items-center rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-500"
                >
                  Browse Collaborate pages →
                </Link>
              </li>
              <li className="flex h-full flex-col rounded-xl border border-slate-800 bg-slate-900/50 p-6">
                <span className="text-2xl" aria-hidden>
                  💬
                </span>
                <h3 className="mt-3 text-lg font-semibold text-white">Discuss &amp; Patch</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">
                  Chapter comments are live on {DESIRABLE_PROPERTIES_BOOK_HOST}. Passage-level patching
                  on the book is coming soon.
                </p>
                <DiscussPatchLink
                  href={bookDiscussHref()}
                  className="mt-5 inline-flex w-fit items-center rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500"
                >
                  Open the book →
                </DiscussPatchLink>
              </li>
              <li className="flex h-full flex-col rounded-xl border border-slate-800 bg-slate-900/50 p-6">
                <span className="text-2xl" aria-hidden>
                  ✎
                </span>
                <h3 className="mt-3 text-lg font-semibold text-white">Optional: Deepi</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">
                  Compare your notes or papers with the current DPs in about ten minutes.
                </p>
                <Link
                  href="/agent"
                  className="mt-5 inline-flex w-fit items-center rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500"
                >
                  Open Deepi →
                </Link>
              </li>
            </ul>

            <p className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500">
              <Link href="/start-here" className="text-cyan-300 hover:text-cyan-200">
                Start Here
              </Link>
              <Link href="/participate" className="text-slate-500 hover:text-slate-300">
                More contribution paths
              </Link>
              <Link href="/challenge#timeline" className="hover:text-slate-300">
                Challenge timeline
              </Link>
              <Link href="/about" className="hover:text-slate-300">
                About the Challenge
              </Link>
              <Link href="/onchain" className="hover:text-slate-300">
                On-chain provenance
              </Link>
            </p>
          </div>
        </section>
      </main>
  );
}
