import Image from 'next/image';
import { coEditorStatus, SEATS_PER_DP } from '@/lib/co-editor-status.server';
import Link from 'next/link';
import { Suspense } from 'react';
import DiscussPatchLink from '@/components/DiscussPatchLink';
import localData from '@/data/desirable-properties.json';
import { challengeMeta } from '@/lib/challengeTimeline';
import {
  bookDiscussHref,
  DESIRABLE_PROPERTIES_BOOK_HOST,
  DESIRABLE_PROPERTIES_BOOK_TITLE,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- Gov Hub button hidden for now
  GOVHUB_DP_PATCHES_URL,
} from '@/lib/govhub';
import { CHALLENGE_KEY_DATES } from '@/lib/dp-welcome-content.generated';
import { DP_WORKGROUP_SLUGS } from '@/lib/dp-workgroup-slugs';
import { WORKGROUPS_LIST_HREF } from '@/lib/routes';
import { workgroupPrimaryHref } from '@/lib/workgroup-links';
import type { Metadata } from 'next';
import V1PhaseText from '@/components/v1/V1PhaseText';
import { V1_LAUNCH_EVENT_PATH } from '@/lib/v1-launch-event';
import TrustLayerVisual from '@/components/start-here/TrustLayerVisual';
import RoleRingsTeaser from '@/components/find-your-role/RoleRingsTeaser';
import { IdeaArt, MondayArt, YesArt } from '@/components/start-here/StepArt';
import { dpBadgeImageSrc } from '@/lib/dp-images';
import { YEAR_PATH } from '@/data/year-in-review-2026';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Start Here – Desirable Properties Challenge',
  description:
    'Two ways to contribute: review and revise Desirable Properties on the book, or join a workgroup. Version 1.0: November 13, 2026.',
};

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="border-b border-slate-800 pb-2 text-2xl font-bold text-white sm:text-3xl">
        {title}
      </h2>
      <div className="prose-section mt-5 space-y-4 text-lg leading-relaxed text-slate-300">
        {children}
      </div>
    </section>
  );
}

const ORIGIN_STEPS = [
  {
    label: 'Book',
    detail: 'A new way to see the Web',
    href: 'https://app.metawebbook.com/ml_2.htm',
    external: true,
  },
  {
    label: 'Kickoff',
    detail: 'A shared design question',
    href: '/kickoff',
    external: false,
  },
  {
    label: 'DPs',
    detail: 'Public design criteria',
    href: '/#dps',
    external: false,
  },
  {
    label: 'Requirements',
    detail: 'Testable obligations',
    href: '/events/community-review#design-loop',
    external: false,
  },
  {
    label: 'Substrate',
    detail: 'Shared infrastructure',
    href: 'https://themetalayer.org',
    external: true,
  },
] as const;

const BUILD_PATH = [
  {
    step: 'DP',
    question: 'What must be true?',
    body: 'Community-defined criteria that any implementation should satisfy.',
  },
  {
    step: 'ML-REQ',
    question: 'What must systems satisfy?',
    body: 'Testable requirements derived from accepted properties.',
  },
  {
    step: 'ML-ADR',
    question: 'What do we choose, and why?',
    body: 'Documented architecture decisions with explicit rationale.',
  },
  {
    step: 'Overweb',
    question: 'What shared layer makes it usable?',
    body: 'Substrate for overlays, smart tags, presence, filters, and governance.',
  },
] as const;

function dpHref(id: string) {
  return `/dp/${id.toLowerCase()}`;
}

/** The live seats sentence. Streams in after the page so a slow Gov Hub read never holds Start here up. */
async function SeatsSentence() {
  const status = await coEditorStatus().catch(() => null);
  if (!status) return null;
  return (
              <>
                {' '}Right now{' '}
                <strong className="font-semibold text-white">
                  {status.seatsFilled} of {status.seatsTotal} seats
                </strong>{' '}
                are filled and{' '}
                <strong className="font-semibold text-white">{status.openProposals ?? 'many'} proposals</strong>{' '}
                are waiting for a decision.
              </>
  );
}

/** DPs with an open co-editor seat (streamed, like SeatsSentence). */
async function OpenSeats() {
  const status = await coEditorStatus().catch(() => null);
  if (!status?.needsCoEditor.length) return null;
  return (
                <>
                  <p className="mt-5 text-sm text-slate-300">DPs with an open seat:</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {status.needsCoEditor.map((r) => {
                      const slug = DP_WORKGROUP_SLUGS[r.dp];
                      const waiting = status.openByDp.get(r.dp);
                      return (
                        <li key={r.dp}>
                          <Link
                            href={slug ? `/workgroups/${slug}#co-editors` : WORKGROUPS_LIST_HREF}
                            className="inline-flex rounded-lg border border-cyan-800 px-3 py-1.5 text-sm text-cyan-100 hover:bg-cyan-950"
                          >
                            {r.dp} · {SEATS_PER_DP - r.seats} open{waiting ? ` · ${waiting} waiting` : ''}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </>
  );
}

export default function StartHerePage() {
  const categories = localData.meta.categories;
  const dpsByCategory = categories.map((category) => ({
    category,
    dps: localData.desirable_properties.filter((dp) => dp.category === category),
  }));
  const reviewOpens = CHALLENGE_KEY_DATES.bookLaunch.label;
  const v1Target = CHALLENGE_KEY_DATES.v1Release.label;

  return (
    <main className="border-b border-slate-800">
      <section className="border-b border-slate-800 bg-gradient-to-b from-slate-900/80 to-slate-950">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="min-w-0">
          <Link href="/" className="text-sm text-cyan-300 hover:text-cyan-200">
            ← Home
          </Link>
          <p className="mt-6 text-sm font-medium uppercase tracking-[0.2em] text-cyan-400">
            Meta-Layer Initiative · Start here
          </p>
          <h1 className="mt-4 max-w-4xl text-4xl font-bold leading-tight text-white sm:text-5xl">
            Help define a trustworthy layer above the Web
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-relaxed text-slate-300">
            Desirable Properties are public design criteria for the Meta-Layer: what must stay true
            across implementations.{' '}
            <V1PhaseText
              before={
                <>
                  The Community Review Draft is published. The next milestone is{' '}
                  <strong className="font-semibold text-white">Version 1.0 on {v1Target}</strong>.
                </>
              }
              during={
                <>
                  <strong className="font-semibold text-white">Version 1.0 is finished</strong> and published. The
                  next milestone is <strong className="font-semibold text-white">Version 1.1</strong>, now in final
                  review. Proposals made now go into Version 1.2.
                </>
              }
            />
          </p>
          <p className="mt-4 max-w-3xl text-base text-slate-300">
            What the work needs most now is <strong className="font-semibold text-white">co-editors</strong>.
            Each DP has two, and a proposal goes into its chapter only when both approve it.
            <Suspense fallback={null}>
              <SeatsSentence />
            </Suspense>
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#co-edit"
              className="rounded-lg bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-200"
            >
              Become a co-editor →
            </a>
            <a
              href="#tracks"
              className="rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-violet-950/40 hover:from-violet-500 hover:to-blue-500"
            >
              Choose a track →
            </a>
            <a
              href="#orientation"
              className="rounded-lg border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              Why this exists
            </a>
          </div>
          </div>
          <TrustLayerVisual className="mx-auto w-full max-w-md lg:max-w-none" />
          </div>
        </div>
      </section>

      {/* Three small steps for a first week (Daveed, 19 Dec 2026: make it less daunting for someone new). */}
      <section id="first-week" aria-labelledby="first-week-heading" className="scroll-mt-20 border-b border-slate-800 bg-slate-950">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 id="first-week-heading" className="text-3xl font-bold text-white">Your first week, in three steps</h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-400">No sign-up needed to begin. Each step takes a few minutes.</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            <li className="group flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-6 transition-colors hover:border-slate-600">
              <Link href={V1_LAUNCH_EVENT_PATH} aria-label="Watch the 57-second launch" className="-mx-1 mb-2 block overflow-hidden rounded-xl">
                <IdeaArt />
              </Link>
              <span className="text-sm font-semibold text-cyan-300">Step 1</span>
              <h3 className="text-xl font-semibold text-white">Get the idea</h3>
              <p className="flex-1 text-sm leading-relaxed text-slate-400">
                Watch the 57-second launch, then skim what a Desirable Property is.
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <Link href={V1_LAUNCH_EVENT_PATH} className="text-cyan-300 hover:text-cyan-200">Watch the launch →</Link>
                <Link href="/about" className="text-cyan-300 hover:text-cyan-200">What DPs are →</Link>
              </div>
            </li>
            <li className="group flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-6 transition-colors hover:border-slate-600">
              <Link href="/this-week" aria-label="See this week" className="-mx-1 mb-2 block overflow-hidden rounded-xl">
                <MondayArt />
              </Link>
              <span className="text-sm font-semibold text-cyan-300">Step 2</span>
              <h3 className="text-xl font-semibold text-white">Come on Monday</h3>
              <p className="flex-1 text-sm leading-relaxed text-slate-400">
                One idea, discussed together, then a vote. First-timers are welcome to just listen.
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <Link href="/this-week" className="text-cyan-300 hover:text-cyan-200">This week →</Link>
                <Link href="/people" className="text-cyan-300 hover:text-cyan-200">Who comes →</Link>
              </div>
            </li>
            <li className="group flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-6 transition-colors hover:border-slate-600">
              <Link href="/send-a-note" aria-label="Send a note to the meeting" className="-mx-1 mb-2 block overflow-hidden rounded-xl">
                <YesArt />
              </Link>
              <span className="text-sm font-semibold text-cyan-300">Step 3</span>
              <h3 className="text-xl font-semibold text-white">Say one small yes</h3>
              <p className="flex-1 text-sm leading-relaxed text-slate-400">
                Send a note to the meeting, vote on this week&apos;s ballot, or comment on a chapter.
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <Link href="/send-a-note" className="text-cyan-300 hover:text-cyan-200">Send a note →</Link>
                <Link href="/ballots" className="text-cyan-300 hover:text-cyan-200">Ballots →</Link>
                <DiscussPatchLink href={bookDiscussHref()} className="text-cyan-300 hover:text-cyan-200">
                  Comment on the book →
                </DiscussPatchLink>
              </div>
            </li>
          </ol>
          <p className="mt-6 text-slate-300">
            Want the short version first?{' '}
            <Link href={YEAR_PATH} className="font-semibold text-cyan-300 hover:text-cyan-200">
              See what 2026 made possible →
            </Link>
          </p>
        </div>
      </section>

      <RoleRingsTeaser />

      <section id="tracks" className="scroll-mt-20 border-b border-slate-800">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold text-white">Ways to contribute</h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-400">
            Pick one. Co-editors carry a DP{' '}
            <V1PhaseText before="to Version 1.0" during="toward Version 1.2" />; members and readers bring
            proposals and comments for them to decide.
          </p>
          <ul className="mt-10 grid gap-5">
            <li id="co-edit" className="scroll-mt-20 rounded-2xl border-2 border-cyan-400 bg-gradient-to-br from-cyan-950/70 via-slate-950 to-slate-950 p-6 shadow-lg shadow-cyan-950/50 sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-wide text-cyan-200">
                Most needed · Co-editor
              </p>
              <h3 className="mt-3 text-2xl font-bold text-white sm:text-3xl">Co-edit a DP</h3>
              <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-200 sm:text-lg">
                Each DP has two co-editors who review its proposals independently on the
                workgroup&apos;s <strong className="font-semibold text-white">Review</strong> tab.
                Both approve before a change goes in; a decline carries a short note the author can
                read; proposals are decided within 7 days. Claim an open seat at the top of the
                DP&apos;s workgroup page with a short statement, or nominate someone you trust.{' '}
                <Link href="/co-editors" className="text-cyan-300 hover:text-cyan-200">
                  Read the co-editor guide →
                </Link>
              </p>
              <Suspense fallback={null}>
                <OpenSeats />
              </Suspense>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/process#roles"
                  className="inline-flex rounded-lg border border-cyan-400/70 px-5 py-3 text-sm font-medium text-cyan-100 hover:border-cyan-300"
                >
                  How co-editing works
                </Link>
              </div>
            </li>
            <li className="rounded-2xl border-2 border-violet-400 bg-gradient-to-br from-violet-950/80 via-slate-950 to-slate-950 p-6 shadow-lg shadow-violet-950/50 sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-wide text-violet-200">
                Workgroup member · Collaborate page
              </p>
              <h3 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
                Join a workgroup Collaborate page
              </h3>
              <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-200 sm:text-lg">
                Each DP has a Collaborate page. That is the workgroup workspace, not a side tab.
                Use <strong className="font-semibold text-white">Astra</strong> to review editorial
                synthesis. Propose passage changes on the book&apos;s Discuss (PATCH/INSERT); they
                appear on the workgroup&apos;s <strong className="font-semibold text-white">Review</strong>{' '}
                tab, where members weigh in and the DP&apos;s two co-editors approve or decline them.
                Use <strong className="font-semibold text-white">Canopi</strong> to post, comment,
                review, and like.
              </p>
              <p className="mt-4 max-w-3xl rounded-lg border border-amber-800/50 bg-amber-950/30 px-4 py-3 text-sm leading-relaxed text-amber-100">
                Sign in when you open Collaborate. Joining the workgroup, Astra, Review, and Canopi
                (post, comment, review, like) need a session. Use Sign In in the header, then return
                to the Collaborate page.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={WORKGROUPS_LIST_HREF}
                  className="inline-flex rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-500"
                >
                  Browse Collaborate pages →
                </Link>
                <a
                  href="#pick-a-dp"
                  className="inline-flex rounded-lg border border-violet-400/70 px-5 py-3 text-sm font-medium text-violet-100 hover:border-violet-300"
                >
                  Open Collaborate for one DP
                </a>
              </div>
            </li>
            <li className="flex h-full flex-col rounded-xl border border-slate-700 bg-slate-900/40 p-6 sm:p-7">
              <p className="text-sm font-semibold uppercase tracking-wide text-cyan-300">
                Also useful · Review and revise
              </p>
              <h3 className="mt-3 text-xl font-bold text-white">Comment on the book</h3>
              <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-300">
                Prefer 30–90 minutes on a chapter without joining a group? Discuss and suggest
                wording on {DESIRABLE_PROPERTIES_BOOK_HOST}. Your patches and inserts go to the
                DP&apos;s co-editors for a decision.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <DiscussPatchLink
                  href={bookDiscussHref()}
                  className="inline-flex rounded-lg border border-cyan-700 bg-cyan-950/40 px-5 py-2.5 text-sm font-medium text-cyan-100 hover:border-cyan-500"
                >
                  Discuss &amp; Patch a chapter →
                </DiscussPatchLink>
                {/* Gov Hub buttons hidden for now (owner, 2026-10-19: people find them confusing).
                <a
                  href={GOVHUB_DP_PATCHES_URL}
                  className="inline-flex rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-slate-500"
                >
                  Patch on Gov Hub
                </a>
                */}
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section id="pick-a-dp" className="scroll-mt-20 border-b border-slate-800 bg-slate-900/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold text-white">Or start from a property</h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-400">
            Open the Collaborate page for that DP (workgroup workspace). Comment on the chapter if
            you only want to review.
          </p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {localData.desirable_properties.map((dp) => {
              const slug = DP_WORKGROUP_SLUGS[dp.id];
              const badge = dpBadgeImageSrc(dp.id);
              return (
                <li
                  key={dp.id}
                  className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                  <Link
                    href={dpHref(dp.id)}
                    className="font-medium text-white hover:text-cyan-200"
                  >
                    {dp.id} {dp.name}
                  </Link>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {slug ? (
                      <Link
                        href={workgroupPrimaryHref(slug)}
                        className="inline-flex rounded-md bg-violet-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-violet-600"
                      >
                        Collaborate
                      </Link>
                    ) : null}
                    <DiscussPatchLink
                      href={bookDiscussHref({ dpId: dp.id })}
                      className="text-sm text-cyan-300 hover:text-cyan-200"
                    >
                      Comment on chapter
                    </DiscussPatchLink>
                  </div>
                  </div>
                  {badge ? (
                    <Link href={dpHref(dp.id)} tabIndex={-1} aria-hidden className="shrink-0">
                      <Image
                        src={badge}
                        alt=""
                        width={72}
                        height={72}
                        className="h-16 w-16 rounded-lg border border-slate-800 object-cover sm:h-[72px] sm:w-[72px]"
                      />
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <nav
          id="orientation"
          className="scroll-mt-20 rounded-xl border border-slate-800 bg-slate-900/40 p-5 text-sm"
        >
          <p className="font-medium text-slate-200">Why this exists</p>
          <p className="mt-2 text-slate-400">
            Orientation from the public briefing. Skip this if you already picked a track.
          </p>
          <ul className="mt-3 grid gap-2 text-cyan-300 sm:grid-cols-2 lg:grid-cols-3">
            <li>
              <a href="#core-shift" className="hover:text-cyan-200">
                The page is not the whole room
              </a>
            </li>
            <li>
              <a href="#origin" className="hover:text-cyan-200">
                From vision to initiative
              </a>
            </li>
            <li>
              <a href="#question" className="hover:text-cyan-200">
                The design question
              </a>
            </li>
            <li>
              <a href="#what-is-dp" className="hover:text-cyan-200">
                What is a Desirable Property?
              </a>
            </li>
            <li>
              <a href="#build-path" className="hover:text-cyan-200">
                From property to infrastructure
              </a>
            </li>
            <li>
              <a href="#landscape" className="hover:text-cyan-200">
                The six families
              </a>
            </li>
            <li>
              <a href="#timeline" className="hover:text-cyan-200">
                Timeline to Version 1.0
              </a>
            </li>
            <li>
              <a href="#built-in-public" className="hover:text-cyan-200">
                Built in public
              </a>
            </li>
          </ul>
        </nav>

        <div className="mt-14 space-y-16 lg:space-y-20">
          <Section id="core-shift" title="The page is not the whole room">
            <p>
              Today&apos;s Web often feels like a flat surface of pages, feeds, apps, and platforms.
              The Metaweb asks us to see the Web as a multi-layered environment where people,
              knowledge, interactions, and governance can have{' '}
              <strong className="font-semibold text-white">presence above the webpage</strong>.
            </p>
            <p>
              The Meta-Layer is a community-governed coordination layer above today&apos;s Web: a
              shared digital atmosphere for context, trust, memory, and collective intelligence
              without replacing the content you already use.
            </p>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {['Context', 'Presence', 'Trust', 'Governance'].map((pillar) => (
                <li
                  key={pillar}
                  className="rounded-lg border border-slate-800 bg-slate-950/50 px-4 py-3 text-center font-medium text-white"
                >
                  {pillar}
                </li>
              ))}
            </ul>
            <p>
              Read the full framing on <Link href="/about">About</Link> or in the opening chapter of{' '}
              <DiscussPatchLink
                href={bookDiscussHref()}
                className="text-cyan-300 hover:text-cyan-200"
              >
                {DESIRABLE_PROPERTIES_BOOK_TITLE}
              </DiscussPatchLink>
              .
            </p>
          </Section>

          <Section id="origin" title="From vision to initiative">
            <p>
              <em>The Metaweb: The Next Level of the Internet</em> introduced the layered Web as a
              safe, AI-aware environment for privacy, accountability, collaboration, and collective
              intelligence. That vision catalyzed a public build process: if there is to be a layer
              above the Web, how should it be designed, governed, and evaluated?
            </p>
            <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {ORIGIN_STEPS.map((item, index) => (
                <li
                  key={item.label}
                  className="relative rounded-xl border border-slate-800 bg-slate-900/40 p-4"
                >
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Step {index + 1}
                  </span>
                  <p className="mt-2 font-semibold text-white">{item.label}</p>
                  <p className="mt-1 text-sm text-slate-400">{item.detail}</p>
                  {item.external ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-block text-sm text-cyan-300 hover:text-cyan-200"
                    >
                      Learn more →
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      className="mt-3 inline-block text-sm text-cyan-300 hover:text-cyan-200"
                    >
                      Learn more →
                    </Link>
                  )}
                </li>
              ))}
            </ol>
            <p>
              The September 2024 kickoff with Vint Cerf named an essay on desirable properties as
              the first milestone. See the{' '}
              <Link href="/kickoff" className="text-cyan-300 hover:text-cyan-200">
                kickoff summary
              </Link>{' '}
              and the full{' '}
              <Link href="/challenge" className="text-cyan-300 hover:text-cyan-200">
                challenge timeline
              </Link>
              .
            </p>
          </Section>

          <Section id="question" title="What should be true of a trustworthy layer above the Web?">
            <p>
              Before requirements, technical specs, or architecture decisions, the community needs
              shared criteria. What makes this layer desirable? What harms must it avoid? What
              capacities must it enable?
            </p>
            <p>
              That question launches the Desirable Properties Challenge: refine, debate, test, and
              improve{' '}
              <V1PhaseText
                before="living drafts on the path toward Version 1.0 and substrate work."
                during="the published properties, from Version 1.0 toward Version 1.2 and substrate work."
              />
            </p>
          </Section>

          <Section id="what-is-dp" title="What is a Desirable Property?">
            <p>
              A Desirable Property (DP) is a{' '}
              <strong className="font-semibold text-white">public design criterion</strong> for the
              layer above the Web. It describes a condition the Meta-Layer should satisfy: whatever
              we build, this property should be visible, reviewable, and operationalizable.
            </p>
            <p>A DP is not one implementation. The same property can be tested across:</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {[
                'An overlay app',
                'Browser integration',
                'An SDK or library',
                'A community tool',
              ].map((example) => (
                <li
                  key={example}
                  className="rounded-lg border border-slate-800 px-4 py-2 text-base text-slate-200"
                >
                  {example}
                </li>
              ))}
            </ul>
            <p>
              DPs describe outcomes and conditions (the &ldquo;what&rdquo; humanity wants). They are
              not RFCs or product requirements. Multiple implementations can coexist while staying
              aligned on shared outcomes. See{' '}
              <Link href="/faq#start-here" className="text-cyan-300 hover:text-cyan-200">
                FAQ: Start here
              </Link>
              .
            </p>
          </Section>

          <Section id="build-path" title="From property to shared infrastructure">
            <p>
              Desirable Properties guide requirements. Requirements shape architecture decisions.
              Architecture decisions shape the Overweb substrate. The substrate then supports
              overlay apps, smart tags, presence, filters, meta-communities, and governance.
            </p>
            <div className="not-prose my-8 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/60">
              <Image
                src="/images/dp-challenge-arc.jpg"
                alt="Desirable Properties Challenge leads to Requirements, Architecture Decision Records, and building the Overweb"
                width={1200}
                height={675}
                className="h-auto w-full"
              />
            </div>
            <ol className="grid gap-4 md:grid-cols-2">
              {BUILD_PATH.map((item) => (
                <li
                  key={item.step}
                  className="rounded-xl border border-violet-900/40 bg-violet-950/15 p-5"
                >
                  <p className="text-sm font-medium uppercase tracking-wider text-violet-300">
                    {item.step}
                  </p>
                  <p className="mt-2 font-semibold text-white">{item.question}</p>
                  <p className="mt-2 text-base text-slate-300">{item.body}</p>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="landscape" title="Six families of Desirable Properties">
            <p>
              <V1PhaseText before="The Community Review Draft" during="Version 1.0" /> organizes{' '}
              {localData.meta.total_properties} canonical DPs
              into six families. You do not need to read every property. Pick one that matches your
              lens.
            </p>
            <div className="space-y-6">
              {dpsByCategory.map(({ category, dps }) => (
                <div key={category}>
                  <h3 className="text-lg font-semibold text-white">{category}</h3>
                  <p className="mt-1 text-sm text-slate-400">
                    {dps.map((dp) => dp.id).join(' · ')}
                  </p>
                </div>
              ))}
            </div>
            <p>
              <a href="#pick-a-dp" className="text-cyan-300 hover:text-cyan-200">
                Back to pick a property →
              </a>
            </p>
          </Section>

          <Section id="timeline" title="From community review to Version 1.0">
            <p>
              <V1PhaseText
                before="Public review is open. Workgroup synthesis now aims at Version 1.0, then candidate requirements, architecture decisions, and implementation evidence."
                during="Version 1.0 is finished. Version 1.1 is in final review and Version 1.2 is open. After that come candidate requirements, architecture decisions, and implementation evidence."
              />
            </p>
            <ol className="space-y-4 border-l-2 border-slate-800 pl-6">
              <li>
                <p className="font-semibold text-white">{reviewOpens} · past</p>
                <p className="text-base text-slate-400">
                  Community Review Draft milestone.{' '}
                  <Link
                    href="/launch-briefing"
                    className="text-cyan-300 hover:text-cyan-200"
                  >
                    What shipped
                  </Link>
                </p>
              </li>
              <li>
                <p className="font-semibold text-white">
                  <V1PhaseText before={<>Now through {v1Target}</>} during={<>Through {v1Target} · past</>} />
                </p>
                <p className="text-base text-slate-400">
                  Book discussion (PATCH/INSERT), workgroup Astra and Review (promote, then publish),
                  Canopi conversation, and
                  filling every DP&apos;s co-editor seats.
                  Each DP needs two co-editors, who both approve a change before it is incorporated.{' '}
                  <Link href="/process" className="text-cyan-300 hover:text-cyan-200">
                    How V1 was made
                  </Link>{' '}
                  ·{' '}
                  <Link href="/v1-readiness" className="text-cyan-300 hover:text-cyan-200">
                    Readiness board
                  </Link>
                </p>
              </li>
              <li>
                <p className="font-semibold text-white">
                  <V1PhaseText
                    before="Friday, November 13, 2026, 10–11 AM PT"
                    during="Version 1.0 is live"
                    after="November 13, 2026 · Version 1.0 published"
                  />
                </p>
                <p className="text-base text-slate-400">
                  <V1PhaseText
                    before={<>V1.0 releases Friday, November 13, 2026, 10–11 AM PT ({challengeMeta.v1_release_title}).</>}
                    during={<>Version 1.0 is live ({challengeMeta.v1_release_title}). The launch gathering is on now, 10–11 AM PT.</>}
                    after={<>Version 1.0 is finished ({challengeMeta.v1_release_title}). Version 1.1 is in final review; proposals now go into Version 1.2.</>}
                  />
                </p>
              </li>
            </ol>
            <p>
              <Link href="/challenge" className="text-cyan-300 hover:text-cyan-200">
                View the full challenge timeline →
              </Link>
            </p>
          </Section>

          <Section id="built-in-public" title="The Overweb will be built in public">
            <blockquote className="rounded-xl border border-amber-900/40 bg-amber-950/20 p-6 text-lg text-slate-200">
              <p>
                <strong className="font-semibold text-white">
                  Choose one DP. Claim a co-editor seat, or bring one improvement.
                </strong>
              </p>
              <p className="mt-3 text-slate-300">
                Co-edit a DP, comment on a chapter, or join a workgroup.{' '}
                <V1PhaseText
                  before="V1.0 releases Friday, November 13, 2026, 10–11 AM PT."
                  during="Version 1.0 is live."
                  after="Version 1.1 is in final review. Proposals toward Version 1.2 are open."
                />
              </p>
            </blockquote>
            <div className="flex flex-wrap gap-3">
              <Link
                href={WORKGROUPS_LIST_HREF}
                className="rounded-lg bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500"
              >
                Open a Collaborate page
              </Link>
              <DiscussPatchLink
                href={bookDiscussHref()}
                className="rounded-lg border border-cyan-700 px-5 py-3 text-sm font-medium text-cyan-100 hover:border-cyan-500"
              >
                Review a chapter
              </DiscussPatchLink>
            </div>
          </Section>
        </div>
      </div>
    </main>
  );
}
