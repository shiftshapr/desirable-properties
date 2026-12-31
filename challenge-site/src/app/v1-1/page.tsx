import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import V11Landing from '@/components/v1/V11Landing';
import HubCards from '@/components/hubs/HubCards';
import type { HubOption } from '@/lib/hubs';
import { pageOpenGraph } from '@/lib/site-metadata';
import { showBuildersPage, showV11Landing, v11Published } from '@/lib/v1-1-launch';
import { V1_1_PUBLISHED_AT, V1_1_STEPS, v11StepStates } from '@/lib/v1-1-timeline';

export const dynamic = 'force-dynamic';

const DESCRIPTION =
  'Version 1.1 of The Layered Web froze on 14 December 2026 and is in final review. Follow it to publication; proposals made now go into Version 1.2.';

const LANDING_DESCRIPTION =
  'The Layered Web, Version 1.1: twenty-four Desirable Properties for a layer above the web that people can trust. Free to read online.';

export function generateMetadata(): Metadata {
  const published = v11Published(new Date());
  const title = published ? 'The Layered Web, Version 1.1' : 'Follow Version 1.1';
  const description = published ? LANDING_DESCRIPTION : DESCRIPTION;
  return {
    title: `${title} | Desirable Properties`,
    description,
    openGraph: pageOpenGraph({ title, description, path: '/v1-1' }),
  };
}

const OPTIONS: HubOption[] = [
  {
    title: 'The council’s review',
    text: 'The front matter and the Contents for 1.1, with the council’s votes as steering committee.',
    href: '/steering?show=front',
    cta: 'See the review',
  },
  {
    title: 'Open items',
    text: 'Proposals still open by property: what the council is deciding, and what carries to 1.2.',
    href: '/improve/open-items',
    cta: 'See open items',
  },
  {
    title: 'Help shape Version 1.2',
    text: 'Proposals made now go into Version 1.2. Select a passage in the book to propose new wording.',
    href: '/improve',
    cta: 'See what’s open',
  },
];

const STATE_DOT: Record<string, string> = {
  done: 'bg-cyan-400 text-slate-950',
  current: 'bg-amber-300 text-slate-950 ring-4 ring-amber-300/30',
  upcoming: 'border border-slate-600 bg-slate-900 text-slate-400',
};

/** /v1-1: "Follow Version 1.1" until the edition is published, then its landing page (src/lib/v1-1-launch.ts). */
export default async function V11Page({ searchParams }: { searchParams: Promise<{ preview?: string | string[] }> }) {
  const [{ preview }, requestHeaders] = await Promise.all([searchParams, headers()]);
  const now = new Date();
  const host = requestHeaders.get('host');
  if (showV11Landing({ now, host, preview })) {
    return <V11Landing publishedAt={V1_1_PUBLISHED_AT} preview={!v11Published(now)} builders={showBuildersPage(host)} />;
  }
  return <FollowV11 />;
}

/** Where Version 1.1 stands, from the freeze to publication (src/lib/v1-1-timeline.ts). */
function FollowV11() {
  const states = v11StepStates(new Date());
  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm">
        <Link href="/v1" className="text-cyan-300 hover:text-cyan-200">
          ← The book
        </Link>
      </p>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">The Layered Web</p>
      <h1 className="mt-2 text-4xl font-bold text-white sm:text-5xl">Follow Version 1.1</h1>
      <p className="mt-4 text-lg leading-relaxed text-slate-300">
        Version 1.1 froze on 14 December and is in final review. It will be published by 31 December. Anything that
        missed the freeze goes into Version 1.2, which is open for proposals now.
      </p>

      <ol className="mt-10 space-y-0" aria-label="Version 1.1, step by step">
        {V1_1_STEPS.map((step, i) => {
          const state = states[i];
          return (
            <li key={step.key} className="relative flex gap-5 pb-8 last:pb-0" aria-current={state === 'current' ? 'step' : undefined}>
              {i < V1_1_STEPS.length - 1 ? (
                <span aria-hidden className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-px bg-slate-700" />
              ) : null}
              <span
                aria-hidden
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${STATE_DOT[state]}`}
              >
                {state === 'done' ? '✓' : i + 1}
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-lg font-semibold text-white">
                  {step.title}
                  {state === 'current' ? (
                    <span className="ml-2 rounded-full bg-amber-300/15 px-2 py-0.5 align-middle text-xs font-semibold text-amber-200">
                      Now
                    </span>
                  ) : null}
                </p>
                <p className="text-sm text-slate-400">{step.when}</p>
                <p className="mt-1 text-base leading-relaxed text-slate-300">{step.text}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <section aria-labelledby="v11-tell-me" className="mt-12 rounded-2xl border border-amber-400/40 bg-amber-950/20 p-6">
        <h2 id="v11-tell-me" className="text-xl font-semibold text-white">
          Tell me when it’s out
        </h2>
        <p className="mt-2 text-slate-300">Get a text, or turn on key-moment emails, and we’ll let you know when Version 1.1 is published.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/text-alerts" className="inline-flex rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300">
            Text me →
          </Link>
          <Link href="/mail-preferences" className="inline-flex rounded-lg border border-slate-600 px-5 py-2.5 text-sm font-medium text-white hover:border-slate-400">
            Email preferences
          </Link>
        </div>
      </section>

      <section aria-labelledby="v11-more" className="mt-12">
        <h2 id="v11-more" className="sr-only">
          More on Version 1.1
        </h2>
        <HubCards options={OPTIONS} headingLevel="h3" />
      </section>

      <p className="mt-10 text-sm text-slate-400">
        The community decided this plan in the{' '}
        <Link href="/events/listening-2026-11-30#vote" className="text-cyan-300 hover:text-cyan-200">
          30 November ballot
        </Link>{' '}
        (23 yes, 2 no).
      </p>
      <p className="mt-2 text-sm text-slate-400">
        <Link href="/v1-1/changes" className="text-cyan-300 hover:text-cyan-200">
          Every editorial change made after the review copy
        </Link>
      </p>
    </main>
  );
}
