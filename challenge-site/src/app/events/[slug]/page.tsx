import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import CommunityGroups from '@/components/community/CommunityGroups';
import { CouncilScreeningProvider } from '@/components/sessions/CouncilScreeningContext';
import CouncilScreeningTop from '@/components/sessions/CouncilScreeningTop';
import BallotResultsSummary from '@/components/sessions/BallotResultsSummary';
import BookClubStartsBlock from '@/components/sessions/BookClubStartsBlock';
import DraftForReview from '@/components/sessions/DraftForReview';
import NeedsSecond from '@/components/sessions/NeedsSecond';
import { readSecondingView } from '@/lib/sessions/session-seconds-store.server';
import { reviewDocChannels } from '@/components/sessions/ReviewActions';
import HowThisWorks from '@/components/sessions/HowThisWorks';
import PhaseTracker from '@/components/sessions/PhaseTracker';
import ProposeForNextSession from '@/components/sessions/ProposeForNextSession';
import SendNoteToNextMeeting from '@/components/sessions/SendNoteToNextMeeting';
import LeadASegmentSection from '@/components/sessions/LeadASegmentSection';
import SessionBallot from '@/components/sessions/SessionBallot';
import SessionVideo from '@/components/sessions/SessionVideo';
import { videoOnTop } from '@/lib/sessions/session-video-core';
import { getSessionVideo } from '@/lib/sessions/session-video-store.server';
import { listNewcomerNotes } from '@/lib/introductions-store.server';
import BallotCountdown from '@/components/sessions/BallotCountdown';
import SessionAskDeepi from '@/components/sessions/SessionAskDeepi';
import SessionChat from '@/components/sessions/SessionChat';
import SessionCollapsible from '@/components/sessions/SessionCollapsible';
import SessionInvite from '@/components/sessions/SessionInvite';
import SessionLabel from '@/components/sessions/SessionLabel';
import SessionPageShell from '@/components/sessions/SessionPageShell';
import SessionSummary from '@/components/sessions/SessionSummary';
import SessionTranscript from '@/components/sessions/SessionTranscript';
import StillToDecide from '@/components/sessions/StillToDecide';
import { Inline } from '@/components/sessions/DraftText';
import V1Promo from '@/components/v1/V1Promo';
import { SESSION_OCCURRENCES } from '@/data/sessions/occurrences';
import { ballotResultsFor } from '@/lib/sessions/previous-ballot-results';
import { SESSION_RECORDS, type SessionRecordEntry } from '@/data/sessions/records';
import { resolvedSession } from '@/data/sessions/registry';
import { learningPadHref } from '@/data/learning-pads';
import { learningPadsFor } from '@/lib/pads/listed-pads-core';
import { learningPads } from '@/lib/pads/listed-pads.server';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { DP_ROUNDUP_EVENTS } from '@/lib/dp-roundups';
import { effectiveStatus } from '@/lib/ballots/ballot-core';
import { ballotVoterCount, getBallotOverride } from '@/lib/ballots/ballot-store.server';
import type { MetaGovSection, MetaGovTurn } from '@/lib/meta-governance-2026-11-16-event';
import { readScreeningView } from '@/lib/screening/screening-store.server';
import { REVIEW_WINDOW_HOURS, VOTING_PERIOD_HOURS } from '@/lib/sessions/session-rules';
import { sessionDeepiContext } from '@/lib/sessions/session-deepi-context';
import { meetingShortDate, sessionSectionLabels, sessionWeekLabel, type MeetingRef } from '@/lib/sessions/session-labels';
import type { SessionRecordLead, SessionRecordLink } from '@/lib/sessions/session-record';
import {
  draftBallotBanner,
  isDraftVisible,
  pacificAndUtc,
  phaseCallToAction,
  phasePillLabel,
  phaseRows,
  phaseTone,
  previewAllowed,
  votingCloseAt,
  withPublishedDecision,
  type PhaseClock,
  type SessionOccurrence,
} from '@/lib/sessions/session-phases';
import { SITE_NAME } from '@/lib/site-metadata';
import { LocalRange, LocalTime } from '@/components/time/LocalTime';

/**
 * One page for every listening session: /events/<slug>. What it shows comes from the session's record
 * (src/data/sessions/<date>-record.json, written by scripts/generate-session-record.mjs), its lifecycle
 * (SESSION_OCCURRENCES), and its phase state, ballot and screening from the session registry (resolvedSession) and schedule entry
 * (DP_ROUNDUP_EVENTS: review doc, previous ballot's results). A slug with no record is a 404.
 */

/** Rendered per request: the draft for review is gated on the server clock (the occurrence's draftVisibleAt). */
export const dynamic = 'force-dynamic';

const linkClass = 'text-cyan-300 hover:text-cyan-200';

type Params = { slug: string };
type Props = { params: Promise<Params>; searchParams: Promise<Record<string, string | string[] | undefined>> };

type Loaded = SessionRecordEntry & {
  session: SessionOccurrence;
  meeting: MeetingRef;
  path: string;
  week: string;
};

function load(slug: string): Loaded | null {
  const entry = SESSION_RECORDS[slug];
  const session = SESSION_OCCURRENCES.find((o) => o.slug === slug);
  if (!entry || !session) return null;
  return {
    ...entry,
    session,
    meeting: { date: session.date, meetingTitle: session.meetingTitle, seriesTitle: session.title },
    path: `/events/${slug}`,
    // The session is the week; the meeting was on its first day.
    week: sessionWeekLabel(session.date, { year: true }),
  };
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const s = load((await params).slug);
  if (!s) return {};
  const { record, session, path, week } = s;
  return {
    title: `${session.meetingTitle}, ${week} (${session.title}) | ${SITE_NAME}`,
    description: record.description,
    alternates: { canonical: path },
    // Not for search engines: whether meeting transcripts are public is not yet a settled policy.
    robots: { index: false, follow: false },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title: `${session.meetingTitle}: ${session.title}`,
      description: record.description,
      url: path,
    },
    twitter: { card: 'summary', title: `${session.meetingTitle}: ${session.title}`, description: record.description },
  };
}

/**
 * Staging only: ?asOf=<ISO time> renders the page as of a later time (phase, banner, ballot), to check the opening
 * and closing without waiting. Display only: no vote can be cast and nothing is registered with the vote store
 * (both use the real clock). Ignored on production (previewAllowed).
 */
function previewTime(host: string, raw: string | string[] | undefined): Date | null {
  if (!previewAllowed(host) || typeof raw !== 'string') return null;
  const t = new Date(raw);
  return Number.isNaN(t.getTime()) ? null : t;
}

const LINK_CLASS: Record<SessionRecordLink['style'], string> = {
  primary: 'inline-flex rounded-lg bg-cyan-300 px-5 py-2.5 font-semibold text-slate-950 no-underline hover:bg-cyan-200',
  secondary: 'inline-flex rounded-lg border border-cyan-300 px-5 py-2.5 font-semibold text-cyan-200 no-underline hover:bg-cyan-300/10',
  text: linkClass,
};

function LeadLink({ link }: { link: SessionRecordLink }) {
  const className = LINK_CLASS[link.style];
  return link.external ? (
    <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
      {link.label}
    </a>
  ) : (
    <Link href={link.href} className={className}>
      {link.label}
    </Link>
  );
}

/** Lead blocks: id and nav label (for "On this page") and what to render. */
function leadBlock(lead: SessionRecordLead, turns: MetaGovTurn[]): { id: string; navLabel: string; node: ReactNode } {
  if (lead.kind === 'component') {
    // Shared components a record can name. Add one here when a record needs it.
    return { id: 'book-club', navLabel: 'Book club', node: <BookClubStartsBlock key="book-club" on="decided" /> };
  }
  return {
    id: lead.id,
    navLabel: lead.navLabel ?? lead.eyebrow,
    node: (
      <section
        key={lead.id}
        id={lead.id}
        aria-labelledby={`${lead.id}-heading`}
        className="mt-8 scroll-mt-24 rounded-2xl border border-cyan-500/60 bg-cyan-950/30 px-5 py-5 sm:px-6"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">{lead.eyebrow}</p>
        <h2 id={`${lead.id}-heading`} className="mt-2 text-2xl font-bold text-white">{lead.heading}</h2>
        <p className="mt-3 text-base leading-relaxed text-slate-100">
          <Inline text={lead.body} turns={turns} />
        </p>
        {lead.links.length ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            {lead.links.map((l) => (
              <LeadLink key={l.href} link={l} />
            ))}
          </div>
        ) : null}
      </section>
    ),
  };
}

export default async function SessionPage({ params, searchParams }: Props) {
  const s = load((await params).slug);
  if (!s) notFound();
  const { record, meeting: MEETING, path: PATH, transcript } = s;
  // Phase state from the session store (opening the review from /admin) applied over the code; code values win.
  // Screening and ballot are null until the review has an opening time.
  await primeSessionState();
  const live = resolvedSession(s.session.slug);
  const SESSION = live?.occurrence ?? s.session;
  const BALLOT = live?.ballot ?? null;
  const LABELS = sessionSectionLabels(MEETING);
  const schedule = DP_ROUNDUP_EVENTS.find((e) => e.date === SESSION.date);
  /** This session's own review Google Doc, from its schedule entry (src/lib/dp-roundups.ts); never another session's. */
  const REVIEW_DOC = schedule?.reviewDocUrl;
  /** The previous session's results, read out in this meeting: from the schedule entry's ballotResults. */
  const previous = schedule ? ballotResultsFor(schedule) : null;
  const previousDate = previous ? SESSION_OCCURRENCES.find((o) => o.slug === previous.slug)?.date : undefined;
  const PREVIOUS_WEEK = previousDate ? sessionWeekLabel(previousDate) : null;

  const host = (await headers()).get('host') || '';
  const query = await searchParams;
  const staging = previewAllowed(host);
  const asOf = previewTime(host, query.asOf);
  const now = asOf ?? new Date();
  const visible = isDraftVisible(SESSION, now);
  // Staging-only preview of the draft while it is pending host approval (?previewDraft=1). Ignored on production.
  const preview = !visible && query.previewDraft === '1' && previewAllowed(host);

  const { sections, turns } = transcript as unknown as { sections: MetaGovSection[]; turns: MetaGovTurn[] };
  // Start the store reads together (Gov Hub vote store, council screening, video, newcomer notes): one after another
  // they kept a click on "Current session" waiting with nothing on screen (15 Dec 2026).
  const draft = s.draft;
  const ballotOverridePending = BALLOT && !asOf ? getBallotOverride(BALLOT.slug).catch(() => null) : Promise.resolve(null);
  const videoPending = getSessionVideo(SESSION.slug).catch(() => null);
  const screeningPending =
    draft && (visible || preview)
      ? readScreeningView(SESSION.slug).catch((err) => {
          console.error('[screening] session page could not load the screening view:', err instanceof Error ? err.message : err);
          return null;
        })
      : Promise.resolve(null);
  const newcomerNotesPending = listNewcomerNotes().catch(() => []);
  // The vote store's view: an outage can extend the close, and publishing the results records the decision.
  const ballotOverride = await ballotOverridePending;
  const votingClosesAt = BALLOT ? votingCloseAt(BALLOT.closesAt, ballotOverride) : undefined;
  const session = votingClosesAt ? withPublishedDecision(SESSION, ballotOverride, votingClosesAt) : SESSION;
  const { rows, current } = phaseRows(session, now);
  const closes = SESSION.phaseHistory.find((e) => e.phase === 'Community verification closed');
  const reviewClosesLabel = closes ? pacificAndUtc(closes.at) : `${REVIEW_WINDOW_HOURS} hours after opening`;
  // "Open until …" in the call to action: the review's close, then the vote's once voting is open.
  const closesLabel = current === 'Voting open' && votingClosesAt ? pacificAndUtc(votingClosesAt) : reviewClosesLabel;
  // The council's window comes from this session's screening definition; the vote's from the ballot.
  const clock: PhaseClock = { now, screeningClosesAt: live?.screening?.closesAt, votingClosesAt };
  const cta = phaseCallToAction(current, { closesLabel, ...clock });
  // The Vote section shows from the ballot's opening (staging: always, as a review copy).
  const ballotStatus = BALLOT ? effectiveStatus(BALLOT, ballotOverride, now) : 'not_open';
  const showBallot = Boolean(BALLOT) && (staging || ballotStatus !== 'not_open');
  const votingNow = showBallot && current === 'Voting open' && ballotStatus === 'open';
  const topVoters = votingNow && BALLOT && !asOf ? await ballotVoterCount(BALLOT.slug) : null;
  const reviewClosed = closes ? now >= new Date(closes.at) : false;
  // Meeting video (box2 posts it on YouTube after the meeting): at the top until community verification closes, then
  // in the record. Once verification has closed, the ballot takes the top while voting is open (Daveed, 7 Dec 2026).
  const video = await videoPending;
  const videoTop = Boolean(video) && videoOnTop(now, SESSION.heldTo, closes?.at);
  const ballotTop = Boolean(BALLOT) && votingNow && !videoTop;
  const ballotBanner = preview
    ? null
    : draftBallotBanner(current, { ...clock, reviewClosesAt: closes?.at }, { reviewHours: REVIEW_WINDOW_HOURS, votingHours: VOTING_PERIOD_HOURS });
  // Council screening per question: objections from the review closing until the window closes.
  const screeningView = await screeningPending;
  const screening = screeningView
    ? {
        slug: SESSION.slug,
        view: screeningView,
        signInHref: `/login?next=${encodeURIComponent(`${PATH}#council-screening`)}`,
      }
    : null;
  // Proposals nobody seconded in the meeting: secondable on the page while the review is open (Daveed, 14 Dec 2026).
  // At the top of the page while seconds are open; inside the draft afterwards.
  const secondingView =
    draft && visible && !asOf
      ? await readSecondingView(SESSION.slug).catch((err) => {
          console.error('[seconds] session page could not load the seconds:', err instanceof Error ? err.message : err);
          return null;
        })
      : null;
  const seconding = secondingView ? { view: secondingView, signInHref: `/login?next=${encodeURIComponent(`${PATH}#needs-second`)}` } : null;
  const secondingAtTop = Boolean(seconding && seconding.view.state === 'open');
  // While the council's window is open, screening sits at the top of the page, open (owner, 3 Dec 2026).
  const screeningAtTop = Boolean(screening && draft && screening.view.screening.status === 'screening');
  // "For newcomers": when box2 has added notes from this session to /people, the pad links there by itself
  // (Daveed, 14 Dec 2026: no PR or merge per session). A record's own "newcomers" callout wins.
  const newcomerCount = (await newcomerNotesPending).filter((n) => n.session === SESSION.slug).length;
  const leadList: SessionRecordLead[] =
    newcomerCount && !record.lead.some((l) => l.kind === 'callout' && l.id === 'newcomers')
      ? [
          ...record.lead,
          {
            kind: 'callout',
            id: 'newcomers',
            navLabel: 'For newcomers',
            eyebrow: 'For newcomers',
            heading: 'New here? What people said you should know',
            body: `In this session people said things a newcomer should know (${newcomerCount} ${newcomerCount === 1 ? 'point' : 'points'}). They are gathered, in their own words, with who is in the sessions.`,
            links: [{ label: "For newcomers, and who's here →", href: '/people#newcomers', style: 'primary' }],
          },
        ]
      : record.lead;
  // Learning pads for this session: listed in Gov Hub for its date (interface-gov-hub docs/PAD-LISTING.md), so they
  // show here by themselves, no PR (owner, 17 Dec 2026). A pad the record already links is not added again.
  const linked = new Set(leadList.flatMap((l) => (l.kind === 'callout' ? l.links.map((k) => k.href) : [])));
  const sessionPads = learningPadsFor(await learningPads(), SESSION.date).filter(
    (p) => !linked.has(learningPadHref(p.slug)) && ![...linked].some((h) => h.includes(`/pads/${p.layer}/${p.slug}/`)),
  );
  const leadsWithPads: SessionRecordLead[] = sessionPads.length
    ? [
        {
          kind: 'callout',
          id: 'learning-pads',
          navLabel: sessionPads.length === 1 ? 'Learning pad' : 'Learning pads',
          eyebrow: sessionPads.length === 1 ? 'Learning pad' : 'Learning pads',
          heading: sessionPads.length === 1 ? `Learn it at your own pace: ${sessionPads[0].title}` : 'Learn it at your own pace',
          body:
            sessionPads.length === 1
              ? sessionPads[0].description
              : 'One idea at a time: a picture lesson, the talk itself, check questions, practice, homework and a one-pager.',
          links: sessionPads.map((p, i) => ({
            label: sessionPads.length === 1 ? 'Open the learning pad →' : `${p.title} →`,
            href: learningPadHref(p.slug),
            style: i === 0 ? ('primary' as const) : ('secondary' as const),
          })),
        },
        ...leadList,
      ]
    : leadList;
  const leads = leadsWithPads.map((l) => leadBlock(l, turns));

  return (
    <SessionPageShell
      meeting={MEETING}
      dateHref={`/roundups/${SESSION.date}`}
      whenLine={
        <>
          Meeting held{' '}
          <LocalRange from={SESSION.heldFrom} to={SESSION.heldTo} fallback={`${record.dateLabel}, ${record.timeLabel}`} /> · Zoom
          {record.lumaUrl ? (
            <>
              {' · '}
              <a href={record.lumaUrl} className={linkClass} rel="noopener noreferrer">
                Luma
              </a>
            </>
          ) : null}
        </>
      }
      intro="The record, the meeting draft, the review and the vote for this meeting, on one page."
      phaseLabel={phasePillLabel(current, clock)}
      tone={phaseTone(current)}
      stickyCta={
        votingNow
          ? { label: 'Vote', href: '#vote' }
          : screeningAtTop
            ? { label: cta?.label ?? 'Council screening', href: '#council-screening' }
            : cta
              ? { label: cta.label, href: `#${cta.anchor}` }
              : null
      }
      banner={
        preview ? (
          <p className="mb-6 rounded-lg border border-amber-600/60 bg-amber-950/40 px-4 py-2 text-sm text-amber-100">
            Staging preview: the draft below is pending host approval and is not shown on the public page.
          </p>
        ) : asOf ? (
          <p className="mb-6 rounded-lg border border-amber-600/60 bg-amber-950/40 px-4 py-2 text-sm text-amber-100">
            Staging preview: this page as of <LocalTime iso={asOf.toISOString()} />. Read-only; no vote can be cast from this view.
          </p>
        ) : votingNow && BALLOT && votingClosesAt ? (
          // While voting is open: countdown and quorum at the top of the page, linking to the vote (owner, 3 Dec 2026).
          <div className="mb-6">
            <BallotCountdown
              slug={BALLOT.slug}
              closesAt={votingClosesAt}
              closesLabel={`Closes ${pacificAndUtc(votingClosesAt)}`}
              quorum={BALLOT.quorum}
              initialVoters={topVoters}
              voteHref="#vote"
            />
          </div>
        ) : null
      }
      headerExtra={
        <>
          <p className="mt-3 text-sm text-slate-300">
            {record.transcriptSource} Corrections: post in the{' '}
            <a href="#session-chat" className={linkClass}>session chat</a>.
          </p>
          {(SESSION.related ?? []).map((r) => (
            <p key={r.href} className="mt-1 text-sm">
              <Link href={r.href} className={linkClass}>
                {r.label}
              </Link>
            </p>
          ))}
        </>
      }
    >
      <MaybeScreeningProvider slug={SESSION.slug} view={screening?.view ?? null}>
      {screeningAtTop && screening && draft ? (
        <div className="mb-10 mt-6">
          <CouncilScreeningTop
            slug={screening.slug}
            view={screening.view}
            signInHref={screening.signInHref}
            questions={draft.ballot.questions.filter((q) => screening.view.questions.some((x) => x.n === q.n))}
          />
        </div>
      ) : null}
      {secondingAtTop && seconding && draft ? (
        <div className="mb-10 mt-6">
          <NeedsSecond view={seconding.view} draft={draft} turns={turns} signInHref={seconding.signInHref} />
        </div>
      ) : null}
      {video && videoTop ? <SessionVideo video={video} meetingLabel={meetingShortDate(MEETING.date)} top /> : null}
      {ballotTop && BALLOT ? (
        <div className="mb-10 mt-6">
          <SessionBallot ballot={BALLOT} staging={staging} heading={LABELS.vote} previewAt={asOf} />
        </div>
      ) : null}
      {leads.map((l) => l.node)}

      <ProposeForNextSession pagePath={PATH} />

      <SendNoteToNextMeeting />

      <LeadASegmentSection pagePath={PATH} />

      <div className="mt-8">
        <HowThisWorks />
      </div>

      <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {leads.map((l) => (
          <a key={l.id} href={`#${l.id}`} className={linkClass}>{l.navLabel}</a>
        ))}
        <a href="#propose-next" className={linkClass}>Propose for next session</a>
        <a href="#send-a-note" className={linkClass}>Send a note to the next meeting</a>
        {video ? <a href="#video" className={linkClass}>Meeting video</a> : null}
        <a href="#phase" className={linkClass}>Where this session is</a>
        {showBallot ? <a href="#vote" className={linkClass}>Vote</a> : null}
        {previous && PREVIOUS_WEEK ? <a href="#ballot-results" className={linkClass}>{PREVIOUS_WEEK} results</a> : null}
        <a href="#invite" className={linkClass}>Invite others</a>
        <a href="#draft" className={linkClass}>Meeting draft</a>
        <a href="#summary" className={linkClass}>Meeting summary</a>
        <a href="#decided-in-meeting" className={linkClass}>Decided in the meeting</a>
        <a href="#open-questions" className={linkClass}>Open questions</a>
        <a href="#still-to-decide" className={linkClass}>Still to be decided</a>
        <a href="#session-chat" className={linkClass}>Session chat</a>
        <a href="#ask-deepi" className={linkClass}>Ask Deepi</a>
        <a href="#transcript" className={linkClass}>Transcript</a>
      </nav>

      <div className="mt-10 space-y-12">
        <PhaseTracker rows={rows} heldFrom={SESSION.heldFrom} heldTo={SESSION.heldTo} closesLabel={closesLabel} clock={clock} />

        {/* Opens on the clock at the screening close, with the questions the council did not hold back. */}
        {BALLOT && !ballotTop ? <SessionBallot ballot={BALLOT} staging={staging} heading={LABELS.vote} previewAt={asOf} /> : null}

        {/* The previous session's results, read out in this meeting (shows once they are published). */}
        {previous && PREVIOUS_WEEK ? (
          <BallotResultsSummary slug={previous.slug} pageHref={previous.pageHref} heading={`Results of the ${PREVIOUS_WEEK} ballot`} />
        ) : null}

        <SessionInvite path={PATH} />

        <V1Promo separate />

        {draft && (visible || preview) ? (
          <DraftForReview
            visible
            provenanceSession={SESSION.slug}
            labels={LABELS}
            draft={draft}
            turns={turns}
            closesLabel={reviewClosesLabel}
            reviewClosed={reviewClosed}
            pendingApproval={!visible}
            screening={screening}
            screeningAtTop={screeningAtTop}
            ballotBanner={ballotBanner}
            seconding={seconding}
            secondingAtTop={secondingAtTop}
            reviewChannels={REVIEW_DOC ? reviewDocChannels(REVIEW_DOC, record.reviewDocTitle) : undefined}
          />
        ) : (
          <DraftForReview
            visible={false}
            labels={LABELS}
            opensLabel=""
            pendingText={`Draft pending host approval. The draft ballot appears here when the host opens the ${REVIEW_WINDOW_HOURS}-hour review.`}
          />
        )}

        <section aria-labelledby="record-heading" className="space-y-3">
          <h2 id="record-heading" className="border-b border-slate-700 pb-2 text-2xl font-bold text-white">
            The record of {meetingShortDate(MEETING.date)}
          </h2>
          <SessionSummary
            turns={turns}
            summary={record.summary}
            decisions={record.decisions}
            openQuestions={record.openQuestions}
            speakers={record.speakers}
            labels={LABELS}
            defaultOpen={record.open.summary}
            visuals={record.visuals}
          />

          <SessionCollapsible
            id="decided-in-meeting"
            defaultOpen={record.open.decided}
            title="Decided in the meeting, and follow-ups"
            badge={<SessionLabel kind="Claude synthesis" />}
          >
            <p className="text-sm text-slate-400">
              Agreed in the room, not by ballot. Participants can correct this record.
            </p>
            <ul className="mt-3 list-disc space-y-3 pl-5 text-base leading-relaxed text-slate-200">
              {record.decided.map((item) => (
                <li key={item.slice(0, 40)}>
                  <Inline text={item} turns={turns} />
                </li>
              ))}
            </ul>
            <h3 className="mt-6 border-b border-slate-700 pb-1.5 text-xl font-semibold text-white">Follow-ups</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-slate-200">
              {record.followUps.map((item) => (
                <li key={item.slice(0, 40)}>
                  <Inline text={item} turns={turns} />
                </li>
              ))}
            </ul>
          </SessionCollapsible>

          {video && !videoTop ? <SessionVideo video={video} meetingLabel={meetingShortDate(MEETING.date)} top={false} /> : null}

          <SessionCollapsible id="transcript" defaultOpen={record.open.transcript} title={LABELS.transcript}>
            <p className="text-sm text-slate-300">{record.transcriptNote}</p>
            <SessionTranscript sections={sections} turns={turns} expanded={record.open.transcript} />
          </SessionCollapsible>
        </section>

        <StillToDecide />

        {/* Signed-in only; not time-gated. */}
        <SessionChat slug={SESSION.slug} pagePath={PATH} heading={LABELS.chat} />

        <SessionAskDeepi
          slug={SESSION.slug}
          title={LABELS.ask}
          context={sessionDeepiContext({
            meeting: MEETING,
            pagePath: PATH,
            summary: record.summary,
            decisions: record.decisions,
            openQuestions: record.openQuestions,
            turns,
          })}
        />

        <CommunityGroups returnTo={`${PATH}#community-groups`} />
      </div>
      </MaybeScreeningProvider>
    </SessionPageShell>
  );
}

/** The live council screening view for the whole page, when this session has one. */
function MaybeScreeningProvider({ slug, view, children }: { slug: string; view: import('@/lib/screening/screening-core').ScreeningView | null; children: ReactNode }) {
  return view ? (
    <CouncilScreeningProvider slug={slug} initial={view}>
      {children}
    </CouncilScreeningProvider>
  ) : (
    <>{children}</>
  );
}
