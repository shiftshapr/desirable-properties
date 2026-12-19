import Link from 'next/link';
import DiscussPatchLink from '@/components/DiscussPatchLink';
import ChallengeCountdown from '@/components/ChallengeCountdown';
import ChallengeTimeline from '@/components/ChallengeTimeline';
import WorkgroupFormationStatus from '@/components/WorkgroupFormationStatus';
import {
  challengeMeta,
  getActiveAndUpcoming,
  getCurrentMilestones,
  getPastMilestones,
  loadChallengeMilestones,
  isBeforeWorkgroupFormation,
  isWorkgroupFormationPhase,
} from '@/lib/challengeTimeline';
import {
  bookDiscussHref,
  DESIRABLE_PROPERTIES_BOOK_HOST,
  fetchChallengeWorkgroups,
  FRAMING_CHAPTER_URL,
  GOVHUB_DP_PATCHES_URL,
  govhubUrl,
} from '@/lib/govhub';
import { readSessionMemberWorkgroupIds } from '@/lib/workgroup-membership.server';
import V1PhaseText from '@/components/v1/V1PhaseText';

export const metadata = {
  title: 'The Challenge – Desirable Properties',
  description:
    'Timeline, milestones, and participation guide for the Desirable Properties Challenge. Version 1.0: Friday, November 13, 2026.',
};

export const revalidate = 300;

export default async function ChallengePage() {
  const now = new Date();
  const [workgroups, memberWorkgroupIds, timeline] = await Promise.all([
    fetchChallengeWorkgroups(),
    readSessionMemberWorkgroupIds(),
    loadChallengeMilestones(),
  ]);

  const currentMilestones = getCurrentMilestones(now, timeline);
  const activeAndUpcoming = getActiveAndUpcoming(now, timeline);
  const past = getPastMilestones(now, timeline);
  const showWorkgroupPanel =
    isWorkgroupFormationPhase(now) || isBeforeWorkgroupFormation(now);

  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <Link href="/" className="text-sm text-cyan-300 hover:text-cyan-200">
        ← Back to home
      </Link>

      <header className="mt-8 border-b border-slate-800 pb-10">
        <p className="text-sm font-medium uppercase tracking-[0.15em] text-cyan-400">
          Desirable Properties Challenge
        </p>
        <h1 className="mt-3 text-4xl font-bold text-white sm:text-5xl">
          The Desirable Properties Challenge
        </h1>
        {currentMilestones.length > 0 && (
          <p className="mt-4 inline-flex max-w-full flex-wrap rounded-full border border-cyan-800/60 bg-cyan-950/40 px-3 py-1 text-sm text-cyan-200">
            {currentMilestones.length > 1 ? 'Current:' : 'Current phase:'}{' '}
            {currentMilestones.map((m) => m.title).join(' · ')}
          </p>
        )}
      </header>

      <div className="mt-10 space-y-14">
        {/* Overview narrative – kept short: the timeline below covers the origin
            story as dated milestones, and /about tells it in full as an essay. */}
        <section className="space-y-4 text-lg leading-relaxed text-slate-300">
          <p>
            The Desirable Properties Challenge is a global effort, launched by Vint Cerf&apos;s
            September 2024 question, to define what qualities a new{' '}
            <strong className="font-semibold text-white">Coordination Layer</strong> should possess
            before it becomes part of everyday digital life–the Meta-Layer that supports trust,
            context, presence, and governance above today&apos;s Web.{' '}
            <Link href="/about" className="text-cyan-300 hover:text-cyan-200">
              Read the full framing on About
            </Link>
            . New to the site?{' '}
            <Link href="/start-here" className="text-cyan-300 hover:text-cyan-200">
              Start Here
            </Link>
            .{' '}
            <V1PhaseText
              before={
                <>
                  Working toward Version 1.0?{' '}
                  <Link href="/process" className="text-cyan-300 hover:text-cyan-200">
                    How V1 was made
                  </Link>{' '}
                  and the{' '}
                  <Link href="/v1-readiness" className="text-cyan-300 hover:text-cyan-200">
                    readiness board
                  </Link>
                  .
                </>
              }
              during={
                <>
                  Want to help shape Version 1.2?{' '}
                  <Link href="/participate" className="text-cyan-300 hover:text-cyan-200">
                    Ways to contribute
                  </Link>{' '}
                  and{' '}
                  <Link href="/process" className="text-cyan-300 hover:text-cyan-200">
                    how Version 1.0 was made
                  </Link>
                  .
                </>
              }
            />
          </p>
          <p>
            <V1PhaseText
              before={
                <>
                  That question and two international Calls for Input informed{' '}
                  <strong className="font-semibold text-white">
                    Version {challengeMeta.current_draft_version}
                  </strong>{' '}
                  of <em>The Layered Web: The Desirable Properties of a Meta-Layer</em>–the current working draft
                  developed through AI-assisted synthesis and community stewardship. The milestones below trace how
                  we got here and what&apos;s next.
                </>
              }
              during={
                <>
                  That question and two international Calls for Input led to{' '}
                  <strong className="font-semibold text-white">Version 1.0</strong> of{' '}
                  <em>The Layered Web: The Desirable Properties of a Meta-Layer</em>, finished and published on
                  November 13, 2026. It was developed through AI-assisted synthesis and community stewardship,
                  with 1,635 proposals decided. The milestones below trace how we got here and what&apos;s next.
                </>
              }
            />
          </p>
        </section>

        {/* Countdown */}
        <section>
          <ChallengeCountdown initialNow={now.toISOString()} />
          <p className="mt-4 text-center text-sm text-slate-400">
            September 16, 2026 was the Community Review Draft milestone and governance demo.{' '}
            <V1PhaseText
              before="V1.0 releases Friday, November 13, 2026, 10–11 AM PT."
              during="Version 1.0 is live. The launch gathering is on now, 10–11 AM PT."
              after="Version 1.1 is in final review. Proposals toward Version 1.2 are open."
            />{' '}
            <Link
              href="/challenge#timeline"
              className="font-medium text-cyan-300 hover:text-cyan-200"
            >
              View full timeline →
            </Link>
          </p>
        </section>

        {/* New phase */}
        <section className="space-y-4 text-lg leading-relaxed text-slate-300">
          <h2 className="text-2xl font-bold text-white">A new phase</h2>
          <p>
            <V1PhaseText
              before={
                <>
                  Today the project enters a new phase. The Desirable Properties Challenge invites people
                  everywhere to refine, debate, test, and improve these living drafts using Meta-Layer
                  tools. Read and discuss chapters on{' '}
                  <DiscussPatchLink
                    href={bookDiscussHref()}
                    className="text-cyan-300 hover:text-cyan-200"
                  >
                    {DESIRABLE_PROPERTIES_BOOK_HOST}
                  </DiscussPatchLink>{' '}
                  (chapter comments are live now). Patch draft text on Gov Hub – select a passage and submit
                  a revision. Over the coming months, workgroups will gather commentary, propose patches,
                  and explore implementations that strengthen the overall coherence of the emerging
                  framework. Every improvement helps move the work from exploration toward rough consensus
                  while preserving a transparent history of how the ideas evolved.
                </>
              }
              during={
                <>
                  Version 1.0 is finished, and the project entered a new phase. Version 1.1 is in final review, and proposals now go into Version 1.2.
                  Read and discuss any page on{' '}
                  <DiscussPatchLink
                    href={bookDiscussHref()}
                    className="text-cyan-300 hover:text-cyan-200"
                  >
                    {DESIRABLE_PROPERTIES_BOOK_HOST}
                  </DiscussPatchLink>
                  , or propose a change there or on Gov Hub. Over the coming months, workgroups and co-editors
                  will take up the MTPs, glossaries, and everything deferred from 1.0. Every decision stays on
                  the record, so the history of how the ideas evolved stays transparent.
                </>
              }
            />
          </p>
        </section>

        {/* Timeline */}
        <section id="timeline" className="scroll-mt-24">
          <h2 className="text-2xl font-bold text-white">Timeline</h2>
          <p className="mt-3 text-slate-400">
            Follow the challenge from its origins through the September 16 Community Review Draft,
            then Version {challengeMeta.target_version} and the Digital Monument on November 13,
            2026.
          </p>
          <div className="mt-8">
            <ChallengeTimeline activeAndUpcoming={activeAndUpcoming} past={past} />
          </div>
        </section>

        {/* Workgroup formation */}
        {showWorkgroupPanel && (
          <section>
            <WorkgroupFormationStatus
              workgroups={workgroups}
              memberWorkgroupIds={memberWorkgroupIds}
            />
          </section>
        )}

        {/* Workspace + Archive */}
        <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
            <h3 className="text-lg font-semibold text-white">Living workspace</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Patch drafts on Gov Hub – select a passage and submit a text revision. Join workgroups
              and participate in governance – the active environment where the challenge evolves.
            </p>
            <a
              href={GOVHUB_DP_PATCHES_URL}
              className="mt-4 inline-block text-sm font-medium text-cyan-300 hover:text-cyan-200"
            >
              Open Gov Hub →
            </a>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
            <h3 className="text-lg font-semibold text-white">Permanent archive</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              PCI conversations, Second Call submissions, and inscribed DP drafts are preserved
              on-chain as part of the Digital Monument.
            </p>
            <Link
              href="/onchain"
              className="mt-4 inline-block text-sm font-medium text-cyan-300 hover:text-cyan-200"
            >
              Explore on-chain provenance →
            </Link>
          </div>
          <div className="rounded-xl border border-violet-900/50 bg-violet-950/20 p-6">
            <h3 className="text-lg font-semibold text-white">The Layered Web</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Read and discuss chapters on{' '}
              <DiscussPatchLink
                href={bookDiscussHref()}
                className="text-violet-300 hover:text-violet-200"
              >
                {DESIRABLE_PROPERTIES_BOOK_HOST}
              </DiscussPatchLink>{' '}
              – chapter comments are live now. Passage-level patching on the book is coming; patch
              drafts on Gov Hub today.
            </p>
            <DiscussPatchLink
              href={bookDiscussHref()}
              className="mt-4 inline-block text-sm font-medium text-violet-300 hover:text-violet-200"
            >
              Read & discuss on the book →
            </DiscussPatchLink>
          </div>
        </section>

        {/* Closing */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 text-slate-300">
          <p className="leading-relaxed">
            This site is both a living workspace and a permanent archive. It preserves the ideas
            that brought us here while inviting everyone to help shape what comes next. The
            Coordination Layer will not be built by a single organization or technology. It will
            emerge through many communities working together to define the conditions under which
            trust, context, presence, and governance can flourish. Public contributions are
            accepted under the licenses in our{' '}
            <Link href="/terms" className="text-cyan-300 hover:text-cyan-200">
              Terms
            </Link>
            . We do not sell personal data or use it for advertising targeting. See{' '}
            <Link href="/privacy" className="text-cyan-300 hover:text-cyan-200">
              Privacy
            </Link>
            .
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/#dps"
              className="rounded-lg bg-cyan-700 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-600"
            >
              <V1PhaseText
                before={`Browse Version ${challengeMeta.current_draft_version} DPs`}
                during="Browse the Version 1.0 DPs"
              />
            </Link>
            <DiscussPatchLink
              href={bookDiscussHref()}
              className="rounded-lg border border-violet-700/60 bg-violet-950/30 px-4 py-2 text-sm text-violet-200 hover:border-violet-500"
            >
              Read & discuss on the book
            </DiscussPatchLink>
            <Link
              href="/about"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:border-slate-500"
            >
              About the challenge
            </Link>
            <Link
              href="/#challenge"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:border-slate-500"
            >
              See recent activity →
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
