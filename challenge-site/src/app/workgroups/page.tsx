import localData from '@/data/desirable-properties.json';
import { COORDINATOR_ROLE, CO_EDITOR_ROLE, MEMBER_ROLE } from '@/data/workgroup-roles';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import WorkgroupUnreadPill from '@/components/workgroup/WorkgroupUnreadPill';
import WorkgroupJoinNominateActions from '@/components/workgroup/WorkgroupJoinNominateActions';
import DiscussPatchLink from '@/components/DiscussPatchLink';
import {
  bookDiscussHref,
  DESIRABLE_PROPERTIES_BOOK_HOST,
  DP_DISCOVERY_SLUG,
  fetchChallengeWorkgroups,
  govhubUrl,
} from '@/lib/govhub';
import { dpCardImageSrc, dpDiscoveryCardImageSrc, dpDiscoveryImageAlt, dpImageAlt } from '@/lib/dp-images';
import { dpDetailHref } from '@/lib/dp-links';
import { isWorkgroupCollabEnabled } from '@/lib/workgroup-links.server';
import { readSessionMemberWorkgroupIds } from '@/lib/workgroup-membership.server';
import { workgroupGovHubHref, workgroupPrimaryHref } from '@/lib/workgroup-links';
import { resolveWorkgroupInviteLandingPath } from '@/lib/workgroup-invite.server';
import { coEditorCountFromDetail, workgroupStaffing } from '@/lib/workgroup-roster-nudge';
import { fetchReadinessBoard } from '@/lib/v1-readiness.server';
import { openProposalCountsByDp } from '@/lib/open-proposals.server';
import { DP_WORKGROUP_SLUGS } from '@/lib/dp-workgroup-slugs';
import type { Metadata } from 'next';
import V1PhaseText from '@/components/v1/V1PhaseText';

export const revalidate = 300;
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Join a DP Workgroup · Desirable Properties Challenge',
  description:
    'Browse the 24 Desirable Property workgroups plus DP Discovery. Version 1.0: Friday, November 13, 2026. We want at least 3 people in every workgroup.',
};

const DP_DISCOVERY_FALLBACK_DESCRIPTION =
  'Curates, evaluates, and surfaces desirable properties the current 23 may have missed. Triages community submissions, runs open calls for emerging challenges, and shepherds promising candidates toward Challenge inclusion.';

type Role = {
  key: string;
  label: string;
  description: string;
  glyph: string;
};

const ROLES: Role[] = [
  {
    key: MEMBER_ROLE.key,
    label: MEMBER_ROLE.label,
    description: MEMBER_ROLE.description,
    glyph: '●',
  },
  {
    key: CO_EDITOR_ROLE.key,
    label: CO_EDITOR_ROLE.label,
    description: CO_EDITOR_ROLE.description,
    glyph: CO_EDITOR_ROLE.glyph!,
  },
  {
    key: COORDINATOR_ROLE.key,
    label: COORDINATOR_ROLE.label,
    description: COORDINATOR_ROLE.description,
    glyph: COORDINATOR_ROLE.glyph!,
  },
];

type FaqItem = {
  q: string;
  a: React.ReactNode;
  steps?: string[];
  footer?: string;
};

const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'How many people should a workgroup have?',
    a: (
      <V1PhaseText
        before="We want at least three people in every workgroup for the Version 1.0 push (November 13, 2026). If a group has fewer, join it and invite others who care about that property."
        during="We want at least three people in every workgroup as work on Version 1.2 begins. If a group has fewer, join it and invite others who care about that property."
      />
    ),
  },
  {
    q: 'How do I know which workgroup is right for me?',
    a: "Read each DP's short description and pick the one whose purpose resonates with your interests and skills. You can always join a different workgroup later.",
  },
  {
    q: "What if I don't have time for ongoing commitments?",
    a: 'Some roles are flexible and low-touch. Roles like Recorder or Liaison can be episodic – contribute when you have capacity.',
  },
  {
    q: 'Can I be a member of more than one workgroup?',
    a: 'Yes. Many community members participate across multiple workgroups.',
  },
  {
    q: 'How are Coordinators chosen?',
    a: 'Coordinators can be nominated by anyone in the community, or you can nominate yourself. The layer admin reviews and approves each nomination.',
  },
  {
    q: 'What do co-editors do, and how do I become one?',
    a: 'Each DP has two co-editors (DP4 has three). All of them must approve a proposal before it is incorporated into the next revision; either can decline it, always with a reason the author can read. A seat is filled by claiming it on the workgroup page (account at least 7 days old; a per-person limit, now three DPs, rises as co-editors settle in) or by accepting a nomination. Anyone signed in can nominate a member or someone new by email; the nominee becomes a co-editor, and joins the workgroup, when they accept. The coordinator can revoke a claimed or nominated seat within 7 days, and a super admin at any time, always with a reason.',
  },
];

function shortDescription(dp: { description?: string; landing_subtitle?: string }): string {
  const candidates = [dp.landing_subtitle, dp.description].filter(
    (s): s is string => typeof s === 'string' && s.trim().length > 0,
  );
  const best = candidates.sort((a, b) => a.length - b.length)[0] ?? '';
  return best.length > 220 ? `${best.slice(0, 217).trimEnd()}…` : best;
}

function deriveSlug(dp: { id: string; name?: string }): string {
  const dpId = String(dp.id || '');
  // Use the canonical Gov Hub slug for this DP. This is the slug stored in
  // `working_group.slug` on gov-hub-prod, which `/workgroups/<slug>/` and
  // `/api/workgroups/by-slug/<slug>/` both accept.
  const canonical = DP_WORKGROUP_SLUGS[dpId];
  if (canonical) return canonical;

  // Fallback for any DP id we haven't curated yet – keep the old behaviour
  // so an unknown id still produces a deterministic slug rather than throwing.
  const n = dpId.replace(/^DP/i, '').toLowerCase();
  const nameSlug = String(dp.name || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `dp${n}-${nameSlug || 'workgroup'}`;
}

type PageProps = {
  searchParams: Promise<{ invite?: string }>;
};

export default async function JoinWorkgroupPage({ searchParams }: PageProps) {
  const { invite } = await searchParams;
  if (invite?.trim()) {
    const landingPath = await resolveWorkgroupInviteLandingPath(invite);
    if (landingPath) redirect(landingPath);
  }

  const dps = localData.desirable_properties;
  // Independent reads run together. Readiness and open-proposal counts are cached (swr-cache); a cold count read
  // waits at most 2.5 s and the cards then show without counts until it lands.
  const [collabEnabled, liveWorkgroups, readiness] = await Promise.all([
    isWorkgroupCollabEnabled(),
    // Always load live Metaweb DP workgroups (incl. Discovery) for ids + Discovery blurb.
    fetchChallengeWorkgroups(),
    fetchReadinessBoard({ waitMs: 2500 }),
  ]);
  const idBySlug = new Map(liveWorkgroups.map((wg) => [wg.slug, wg.id]));
  const discoveryLive = liveWorkgroups.find(
    (wg) => (wg.slug || '').toLowerCase() === DP_DISCOVERY_SLUG,
  );
  const discoveryDescription = shortDescription({
    description: discoveryLive?.description || DP_DISCOVERY_FALLBACK_DESCRIPTION,
  });
  const [memberWorkgroupIds, openByDp] = await Promise.all([
    collabEnabled ? readSessionMemberWorkgroupIds() : Promise.resolve(new Set<string>()),
    openProposalCountsByDp(readiness.dps, { waitMs: 2500 }),
  ]);
  const readinessByDp = new Map(readiness.dps.map((r) => [r.dp, r.passed]));
  const readinessTotal = readiness.items.length;
  const coEditorsByDp = new Map(
    readiness.dps.map((r) => [r.dp, coEditorCountFromDetail(r.checks.co_editors?.detail)]),
  );
  const discoveryCollabHref = workgroupPrimaryHref(DP_DISCOVERY_SLUG);
  const discoveryJoinHref = workgroupGovHubHref(DP_DISCOVERY_SLUG, 'join');
  const discoveryNominateHref = workgroupGovHubHref(DP_DISCOVERY_SLUG, 'nominate');
  const discoveryCardSrc = dpDiscoveryCardImageSrc();
  const discoveryRoster = workgroupStaffing({
                coEditors: null,
  });

  return (
    <main className="border-b border-slate-800">
      <section className="border-b border-slate-800 bg-slate-900/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-400">
            Desirable Properties Challenge
          </p>
          <h1 className="mt-4 text-4xl font-bold leading-tight text-white sm:text-5xl">
            Join a DP Workgroup
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-relaxed text-slate-300">
            Each of the 24 Desirable Properties is stewarded by a dedicated workgroup, plus DP
            Discovery for gaps the current set may have missed.{' '}
            <V1PhaseText
              before="Help take the Community Review Draft to Version 1.0. V1.0 releases Friday, November 13, 2026, 10–11 AM PT."
              during="Version 1.1 is in final review. Help shape Version 1.2, the next open revision."
              after="Version 1.1 is in final review. Help shape Version 1.2, the next open revision."
            />{' '}
            Each DP needs two co-editors, who decide which proposals go in. If a group has an open seat, join it and
            become a co-editor.
          </p>
          <p className="mt-6 rounded-lg border border-slate-700/80 bg-slate-950/40 px-4 py-3 text-sm text-slate-300">
            <strong className="font-semibold text-slate-200">Sign in</strong> to join a workgroup or
            open a Collaborate page (Astra, Review, Canopi). Use <strong className="font-semibold text-slate-200">Sign In</strong> in the header, then return to your group.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/start-here"
              className="rounded-lg border border-cyan-800/60 bg-cyan-950/30 px-5 py-3 text-sm font-medium text-cyan-100 hover:border-cyan-600"
            >
              New here? Start Here →
            </Link>
            <a
              href="#workgroups"
              className="rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-violet-950/40 hover:from-violet-500 hover:to-blue-500"
            >
              Browse DP workgroups →
            </a>
            <a
              href="#faq"
              className="rounded-lg border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              FAQ
            </a>
          </div>
          <p className="mt-6 text-sm text-slate-400">
            Not ready to join a workgroup yet? You can also{' '}
            <DiscussPatchLink
              href={bookDiscussHref()}
              className="text-cyan-300 hover:text-cyan-200"
            >
              comment on chapters at {DESIRABLE_PROPERTIES_BOOK_HOST}
            </DiscussPatchLink>{' '}
            or{' '}
            <a href={govhubUrl('/layers/the-metaweb/')} className="text-cyan-300 hover:text-cyan-200">
              patch drafts directly on Gov Hub
            </a>
            . New here?{' '}
            <Link href="/start-here" className="text-cyan-300 hover:text-cyan-200">
              Start Here
            </Link>
            . Extra paths:{' '}
            <Link href="/participate" className="text-slate-400 hover:text-slate-200">
              contribution catalog
            </Link>
            .
          </p>
        </div>
      </section>

      <section id="about" className="scroll-mt-20 border-b border-slate-800">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold text-white">What is a DP workgroup</h2>
          <p className="mt-3 max-w-3xl text-slate-400">
            A Desirable Properties workgroup is a small, focused team that moves a single
            Desirable Property forward:{' '}
            <V1PhaseText
              before="from the Community Review Draft to Version 1.0."
              during="it helped take its property to Version 1.0 and now shapes Version 1.2."
            />{' '}
            On the Collaborate
            page, members review Astra, propose passage changes on book Discuss (PATCH/INSERT) or
            Gov Hub drafts, promote (then later publish) on the Review tab, and keep the conversation moving in Canopi
            (post, comment, review, like). Each workgroup has a charter, a coordinator, and a
            flexible roster. Most collaboration is async.
          </p>
          <p className="mt-3 max-w-3xl text-slate-400">
            There is no requirement to attend every meeting or write every line. Join for the
            parts of the work you care about, and step back when life gets busy.
          </p>
        </div>
      </section>

      <section id="roles" className="scroll-mt-20 border-b border-slate-800">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold text-white">Workgroup roles</h2>
          <p className="mt-3 max-w-3xl text-slate-400">
            Every workgroup is staffed by a small set of contributors. Roles are flexible –
            contribute where you have time and interest.
          </p>

          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROLES.map((role) => (
              <li
                key={role.key}
                className="rounded-xl border border-slate-800 bg-slate-900/40 p-5"
              >
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-lg bg-violet-900/40 text-xl text-violet-200"
                  aria-hidden
                >
                  {role.glyph}
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">{role.label}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {role.description}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="join-vs-nominate" className="scroll-mt-20 border-b border-slate-800 bg-slate-900/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold text-white">Join vs Nominate</h2>
          <p className="mt-3 max-w-3xl text-slate-400">
            Two ways to get involved with a workgroup: join it as a member, or put someone
            forward as a co-editor. To take a co-editor seat yourself, use Become a co-editor on
            the workgroup page. The full process, roles and weekly tasks are on{' '}
            <Link href="/process" className="text-cyan-300 hover:text-cyan-200">
              How V1 was made
            </Link>
            ; progress per DP is on the{' '}
            <Link href="/v1-readiness" className="text-cyan-300 hover:text-cyan-200">
              readiness board
            </Link>
            .
          </p>

          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            <div className="flex h-full flex-col rounded-xl border border-slate-800 bg-slate-950/60 p-6">
              <h3 className="text-lg font-semibold text-white">Join as a member</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                Joining is low-commitment and reversible. As a member you can read drafts,
                discuss on the book, patch on Gov Hub, and contribute wherever your time and
                interest align – there is no obligation to attend meetings or write code.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                Most workgroups welcome additional members at any point. Use the
                <span className="mx-1 inline-block rounded-md border border-cyan-900/60 bg-cyan-950/30 px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-cyan-200">
                  Join as member
                </span>
                button on any card below to get started.
              </p>
            </div>

            <div className="flex h-full flex-col rounded-xl border border-slate-800 bg-slate-950/60 p-6">
              <h3 className="text-lg font-semibold text-white">Nominate a co-editor</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                Each DP has two co-editors, who decide which proposals go into V1. Nominate a
                workgroup member, or anyone else by name and email. They get an email with your
                note and become a co-editor, and a member of the workgroup, as soon as they accept.
                No administrator approval.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                Use the
                <span className="mx-1 inline-block rounded-md border border-slate-700 px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-slate-200">
                  Nominate a co-editor
                </span>
                button on any card below – it opens the workgroup page with the form ready.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="workgroups" className="scroll-mt-20 border-b border-slate-800 bg-slate-900/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold text-white">The DP workgroups</h2>
          <p className="mt-3 max-w-3xl text-slate-400">
            Twenty-four workgroups each steward one Desirable Property. DP Discovery watches for
            properties the current 23 may have missed. Each DP has two co-editors, who decide its
            proposals.
            {collabEnabled
              ? ' Open Collaborate for Astra, Review, Canopi, chat, and invites.'
              : ' Click through to Gov Hub to join as a member or nominate a coordinator.'}
          </p>

          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {dps.map((dp) => {
              const dpId = dp.id as string;
              const name = dp.name as string;
              const slug = deriveSlug(dp);
              const collabHref = workgroupPrimaryHref(slug);
              const joinHref = workgroupGovHubHref(slug, 'join');
              const nominateHref = workgroupGovHubHref(slug, 'nominate');
              const summary = shortDescription(dp);
              const dpDetailHrefValue = dpDetailHref(dpId, '/workgroups');
              const cardSrc = dpCardImageSrc(dpId);
              const roster = workgroupStaffing({
                coEditors: coEditorsByDp.get(dpId) ?? null,
              });

              return (
                <li
                  key={dpId}
                  className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-950/60 transition-colors hover:border-violet-700/60"
                >
                  {cardSrc ? (
                    <Link href={dpDetailHrefValue} className="relative block aspect-[4/3] bg-slate-950">
                      <Image
                        src={cardSrc}
                        alt={dpImageAlt(dpId, name)}
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      />
                    </Link>
                  ) : null}
                  <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={dpDetailHrefValue}
                      className="rounded-md border border-cyan-900/60 bg-cyan-950/30 px-2 py-0.5 text-xs font-mono font-semibold text-cyan-200 hover:border-cyan-600/70 hover:text-cyan-100"
                    >
                      {dpId}
                    </Link>
                    <span className="rounded-md border border-emerald-900/50 bg-emerald-950/20 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-300">
                      Open for members
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold leading-snug text-white">
                    {collabEnabled ? (
                      <Link href={collabHref} className="hover:text-cyan-300">
                        {name}
                      </Link>
                    ) : (
                      name
                    )}
                  </h3>
                  {summary && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">
                      {summary}
                    </p>
                  )}
                  {roster.title ? (
                    <p
                      className={`mt-3 text-sm leading-relaxed ${
                        roster.kind === 'recruit' ? 'text-amber-200' : roster.kind === 'ready' ? 'text-emerald-200' : 'text-slate-400'
                      }`}
                    >
                      {roster.title}
                    </p>
                  ) : null}
                  {openByDp.has(dpId) || readinessByDp.has(dpId) ? (
                    <p className="mt-1 text-sm text-slate-300">
                      {openByDp.has(dpId) ? (
                        <span className="mr-4">
                          Open Proposals: <span className="font-semibold text-white">{openByDp.get(dpId)}</span>
                        </span>
                      ) : null}
                      {readinessByDp.has(dpId) ? (
                        <Link href="/v1-readiness" className="hover:text-cyan-300">
                          Readiness:{' '}
                          <span className="font-semibold text-white">
                            {readinessByDp.get(dpId)}/{readinessTotal}
                          </span>
                        </Link>
                      ) : null}
                    </p>
                  ) : null}
                  <div className="mt-auto flex flex-col gap-3 pt-5">
                    <div className="flex flex-wrap gap-2">
                      {collabEnabled ? (
                        <Link
                          href={collabHref}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-cyan-600"
                        >
                          Collaborate
                          <span aria-hidden>→</span>
                        </Link>
                      ) : (
                        <a
                          href={joinHref}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-cyan-600"
                        >
                          Join as member
                          <span aria-hidden>→</span>
                        </a>
                      )}
                      {collabEnabled && memberWorkgroupIds.has(idBySlug.get(slug) ?? '') ? (
                        <WorkgroupUnreadPill workgroupId={idBySlug.get(slug)!} href={`${collabHref}?tab=chat`} />
                      ) : null}
                      {collabEnabled ? (
                        <Link
                          href={`${collabHref}#co-editors`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500"
                        >
                          Become a co-editor
                        </Link>
                      ) : null}
                      {!collabEnabled ? (
                        <a
                          href={nominateHref}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500"
                        >
                          Nominate
                        </a>
                      ) : null}
                      <Link
                        href={dpDetailHrefValue}
                        className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-slate-200"
                      >
                        View DP detail
                        <span aria-hidden>→</span>
                      </Link>
                    </div>
                    {collabEnabled && idBySlug.get(slug) ? (
                      <WorkgroupJoinNominateActions
                        workgroupId={idBySlug.get(slug)!}
                        workgroupName={name}
                        workgroupSlug={slug}
                        joinFallbackHref={joinHref}
                        isMember={memberWorkgroupIds.has(idBySlug.get(slug)!)}
                      />
                    ) : null}
                  </div>
                  </div>
                </li>
              );
            })}
            <li className="flex h-full flex-col overflow-hidden rounded-xl border border-amber-900/50 bg-slate-950/60 transition-colors hover:border-amber-700/60">
              <Link href={discoveryCollabHref} className="relative block aspect-[4/3] bg-slate-950">
                <Image
                  src={discoveryCardSrc}
                  alt={dpDiscoveryImageAlt('DP Discovery')}
                  fill
                  className="object-cover"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
              </Link>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md border border-amber-900/60 bg-amber-950/30 px-2 py-0.5 text-xs font-mono font-semibold text-amber-200">
                    Discovery
                  </span>
                  <span className="rounded-md border border-emerald-900/50 bg-emerald-950/20 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-300">
                    Open for members
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-semibold leading-snug text-white">
                  {collabEnabled ? (
                    <Link href={discoveryCollabHref} className="hover:text-cyan-300">
                      DP Discovery
                    </Link>
                  ) : (
                    'DP Discovery'
                  )}
                </h3>
                {discoveryDescription ? (
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {discoveryDescription}
                  </p>
                ) : null}
                {discoveryRoster.title ? (
                  <p className="mt-3 text-sm leading-relaxed text-slate-400">{discoveryRoster.title}</p>
                ) : null}
                <div className="mt-auto flex flex-col gap-3 pt-5">
                  <div className="flex flex-wrap gap-2">
                    {collabEnabled ? (
                      <Link
                        href={discoveryCollabHref}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-cyan-600"
                      >
                        Collaborate
                        <span aria-hidden>→</span>
                      </Link>
                    ) : (
                      <a
                        href={discoveryJoinHref}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-cyan-600"
                      >
                        Join as member
                        <span aria-hidden>→</span>
                      </a>
                    )}
                    {!collabEnabled ? (
                      <a
                        href={discoveryNominateHref}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500"
                      >
                        Nominate
                      </a>
                    ) : null}
                  </div>
                  {collabEnabled && idBySlug.get(DP_DISCOVERY_SLUG) ? (
                    <WorkgroupJoinNominateActions
                      workgroupId={idBySlug.get(DP_DISCOVERY_SLUG)!}
                      workgroupName="DP Discovery"
                      workgroupSlug={DP_DISCOVERY_SLUG}
                      joinFallbackHref={discoveryJoinHref}
                      coEditorSeats={false}
                      isMember={memberWorkgroupIds.has(idBySlug.get(DP_DISCOVERY_SLUG)!)}
                    />
                  ) : null}
                </div>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <section id="faq" className="scroll-mt-20 border-b border-slate-800">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold text-white">Frequently asked questions</h2>
          <div className="mt-10 space-y-4">
            {FAQ_ITEMS.map((item, idx) => (
              <details
                key={item.q}
                className="group rounded-xl border border-slate-800 bg-slate-900/40 open:border-violet-700/60 open:bg-slate-900/60"
                open={idx === 0}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-base font-semibold text-white transition-colors hover:text-cyan-200">
                  <span>{item.q}</span>
                  <span
                    aria-hidden
                    className="text-lg text-slate-400 transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <div className="px-5 pb-5 text-slate-300">
                  <p className="leading-relaxed">{item.a}</p>
                  {item.steps && item.steps.length > 0 && (
                    <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
                      {item.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  )}
                  {item.footer && (
                    <p className="mt-4 text-sm leading-relaxed text-slate-400">{item.footer}</p>
                  )}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-slate-900/40">
        <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
          <h2 className="text-3xl font-bold text-white">Ready to participate?</h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-300">
            Pick a workgroup above, or go straight to the Metaweb layer on Gov Hub to
            discover drafts and discussions across all 24 properties – and DP Discovery.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href="#workgroups"
              className="rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-violet-950/40 hover:from-violet-500 hover:to-blue-500"
            >
              Browse DP workgroups →
            </a>
{/* Gov Hub buttons hidden for now (owner, 2026-10-19: people find them confusing).
            <a
              href={govhubUrl('/layers/the-metaweb/')}
              className="rounded-lg border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              Open Gov Hub
            </a>
*/}
            <Link
              href="/"
              className="rounded-lg border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:border-slate-500"
            >
              ← Back to Challenge
            </Link>
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-sm text-slate-500">
            Also explore{' '}
            <a
              href="https://prohumannatureai.com/r/north-star"
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-400/90 hover:text-cyan-300"
            >
              Pro-Human Nature AI – North Star recommendations
            </a>
            .
          </p>
        </div>
      </section>
    </main>
  );
}