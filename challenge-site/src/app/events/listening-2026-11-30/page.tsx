import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import CommunityGroups from '@/components/community/CommunityGroups';
import BallotResultsSummary from '@/components/sessions/BallotResultsSummary';
import DraftForReview from '@/components/sessions/DraftForReview';
import { reviewDocChannels } from '@/components/sessions/ReviewActions';
import HowThisWorks from '@/components/sessions/HowThisWorks';
import PhaseTracker from '@/components/sessions/PhaseTracker';
import ProposeForNextSession from '@/components/sessions/ProposeForNextSession';
import SessionBallot from '@/components/sessions/SessionBallot';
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
import { bookClubHref } from '@/data/book-club';
import { SESSION_2026_11_30 as SESSION } from '@/data/sessions/2026-11-30';
import draftData from '@/data/sessions/2026-11-30-draft.json';
import { resolvedSession } from '@/data/sessions/registry';
import transcript from '@/data/listening-2026-11-30-transcript.json';
import { BALLOT_2026_11_30 as BALLOT } from '@/data/sessions/2026-11-30-ballot';
import { DP_ROUNDUP_EVENTS } from '@/lib/dp-roundups';
import { effectiveStatus } from '@/lib/ballots/ballot-core';
import { getBallotOverride } from '@/lib/ballots/ballot-store.server';
import {
  LISTENING_1130_DATE_LABEL,
  LISTENING_1130_DECIDED,
  LISTENING_1130_DECISIONS,
  LISTENING_1130_EVENT_PATH,
  LISTENING_1130_FOLLOW_UPS,
  LISTENING_1130_LUMA_URL,
  LISTENING_1130_OPEN_QUESTIONS,
  LISTENING_1130_SPEAKERS,
  LISTENING_1130_SUMMARY,
  LISTENING_1130_TIME_LABEL,
  type ListeningSection,
  type ListeningTurn,
} from '@/lib/listening-2026-11-30-event';
import { readScreeningView } from '@/lib/screening/screening-store.server';
import { primeSessionState } from '@/lib/sessions/session-state-store.server';
import { REVIEW_WINDOW_HOURS, VOTING_PERIOD_HOURS } from '@/lib/sessions/session-rules';
import { sessionDeepiContext } from '@/lib/sessions/session-deepi-context';
import { meetingShortDate, sessionSectionLabels, sessionWeekLabel, type MeetingRef } from '@/lib/sessions/session-labels';
import type { SessionDraft } from '@/lib/sessions/session-draft';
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
} from '@/lib/sessions/session-phases';
import { SITE_NAME } from '@/lib/site-metadata';

/** The draft Rights chapter on Gov Hub (ML-Draft-058), read at the 7 December book club. */
const RIGHTS_CHAPTER_DRAFT_URL = 'https://interfacehub.net/doc/draft/ML-Draft-058/read/';
/** A Google Doc copy of the draft Rights chapter that anyone with the link can comment on (owner, 1 Dec 2026). */
const RIGHTS_CHAPTER_COMMENT_DOC_URL = 'https://docs.google.com/document/d/1DMfFh9QvCyKza9bJXLJDvvnYexOhaiH2UkeMdl1c6SA/edit';

/** Rendered per request: the draft for review is gated on the server clock (SESSION.draftVisibleAt, unset for now). */
export const dynamic = 'force-dynamic';

const DESCRIPTION =
  'DP Listening Experiment 2/4, November 30 – December 6, 2026: superintelligence as the major inquiry, the 23 November results, Version 1.1, where book revenue goes, a Rights chapter and the book club. The record, the draft ballot, the community review, council screening and the vote, all on one page.';

const MEETING: MeetingRef = { date: SESSION.date, meetingTitle: SESSION.meetingTitle, seriesTitle: SESSION.title };
const LABELS = sessionSectionLabels(MEETING);
/** The session is the week; the meeting was on its first day. */
const WEEK = sessionWeekLabel(SESSION.date, { year: true });
const PREVIOUS_WEEK = sessionWeekLabel('2026-11-23');
/** This session's own review Google Doc, from its schedule entry (src/lib/dp-roundups.ts); never another session's. */
const REVIEW_DOC = DP_ROUNDUP_EVENTS.find((e) => e.date === SESSION.date)?.reviewDocUrl;

export const metadata: Metadata = {
  title: `${SESSION.meetingTitle}, ${WEEK} (${SESSION.title}) | ${SITE_NAME}`,
  description: DESCRIPTION,
  alternates: { canonical: LISTENING_1130_EVENT_PATH },
  // Not for search engines: whether meeting transcripts are public is not yet a settled policy.
  robots: { index: false, follow: false },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: `${SESSION.meetingTitle}: ${SESSION.title}`,
    description: DESCRIPTION,
    url: LISTENING_1130_EVENT_PATH,
  },
  twitter: { card: 'summary', title: `${SESSION.meetingTitle}: ${SESSION.title}`, description: DESCRIPTION },
};

const linkClass = 'text-cyan-300 hover:text-cyan-200';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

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

export default async function Listening20261130Page({ searchParams }: Props) {
  const host = (await headers()).get('host') || '';
  const params = await searchParams;
  const staging = previewAllowed(host);
  const asOf = previewTime(host, params.asOf);
  const now = asOf ?? new Date();
  // Phase state from the session store applied over the code (opening the review from /admin; code values win).
  await primeSessionState();
  const live = resolvedSession(SESSION.slug);
  const occurrence = live?.occurrence ?? SESSION;
  const visible = isDraftVisible(occurrence, now);
  // Staging-only preview of the draft while it is pending host approval (?previewDraft=1). Ignored on production.
  const preview = !visible && params.previewDraft === '1' && previewAllowed(host);

  const { sections, turns } = transcript as { sections: ListeningSection[]; turns: ListeningTurn[] };
  // The vote store's view: an outage can extend the close, and publishing the results records the decision.
  const ballotOverride = asOf ? null : await getBallotOverride(BALLOT.slug).catch(() => null);
  const votingClosesAt = votingCloseAt(BALLOT.closesAt, ballotOverride);
  const session = withPublishedDecision(occurrence, ballotOverride, votingClosesAt);
  const { rows, current } = phaseRows(session, now);
  const closes = occurrence.phaseHistory.find((e) => e.phase === 'Community verification closed');
  const reviewClosesLabel = closes ? pacificAndUtc(closes.at) : `${REVIEW_WINDOW_HOURS} hours after opening`;
  // "Open until …" in the call to action: the review's close, then the vote's once voting is open.
  const closesLabel = current === 'Voting open' ? pacificAndUtc(votingClosesAt) : reviewClosesLabel;
  // The council's window comes from this session's screening definition (src/data/sessions/2026-11-30-screening.ts);
  // the vote's from the ballot (opens at the screening close, VOTING_PERIOD_HOURS).
  const clock: PhaseClock = { now, screeningClosesAt: live?.screening?.closesAt, votingClosesAt };
  const cta = phaseCallToAction(current, { closesLabel, ...clock });
  // The Vote section shows from the ballot's opening (staging: always, as a review copy).
  const showBallot = staging || effectiveStatus(BALLOT, ballotOverride, now) !== 'not_open';
  const votingNow = showBallot && current === 'Voting open' && effectiveStatus(BALLOT, ballotOverride, now) === 'open';
  const reviewClosed = closes ? now >= new Date(closes.at) : false;
  const draft = draftData as SessionDraft;
  const ballotBanner = preview
    ? null
    : draftBallotBanner(current, { ...clock, reviewClosesAt: closes?.at }, { reviewHours: REVIEW_WINDOW_HOURS, votingHours: VOTING_PERIOD_HOURS });
  // Council screening per question: objections from the review closing until the window closes.
  const screeningView =
    visible || preview
      ? await readScreeningView(SESSION.slug).catch((err) => {
          console.error('[screening] session page could not load the screening view:', err instanceof Error ? err.message : err);
          return null;
        })
      : null;
  const screening = screeningView
    ? {
        slug: SESSION.slug,
        view: screeningView,
        signInHref: `/login?next=${encodeURIComponent(`${LISTENING_1130_EVENT_PATH}#council-screening`)}`,
      }
    : null;

  return (
    <SessionPageShell
      meeting={MEETING}
      dateHref="/roundups/2026-11-30"
      whenLine={
        <>
          Meeting held {LISTENING_1130_DATE_LABEL}, {LISTENING_1130_TIME_LABEL} · Zoom ·{' '}
          <a href={LISTENING_1130_LUMA_URL} className={linkClass} rel="noopener noreferrer">
            Luma
          </a>
        </>
      }
      intro="The record, the meeting draft, the review and the vote for this meeting, on one page."
      phaseLabel={phasePillLabel(current, clock)}
      tone={phaseTone(current)}
      stickyCta={votingNow ? { label: 'Vote', href: '#vote' } : cta ? { label: cta.label, href: `#${cta.anchor}` } : null}
      banner={
        preview ? (
          <p className="mb-6 rounded-lg border border-amber-600/60 bg-amber-950/40 px-4 py-2 text-sm text-amber-100">
            Staging preview: the draft below is pending host approval and is not shown on the public page.
          </p>
        ) : asOf ? (
          <p className="mb-6 rounded-lg border border-amber-600/60 bg-amber-950/40 px-4 py-2 text-sm text-amber-100">
            Staging preview: this page as of {pacificAndUtc(asOf.toISOString())}. Read-only; no vote can be cast from this view.
          </p>
        ) : null
      }
      headerExtra={
        <>
          <p className="mt-3 text-sm text-slate-300">
            Transcript from the meeting recording, lightly cleaned. Deepi was not in this meeting, so speakers come from
            the recording itself, not from Deepi’s notes. Corrections: post in the{' '}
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
      <section id="book-club" aria-labelledby="book-club-heading" className="mt-8 scroll-mt-24 rounded-2xl border border-cyan-500/60 bg-cyan-950/30 px-5 py-5 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">Book club</p>
        <h2 id="book-club-heading" className="mt-2 text-2xl font-bold text-white">Next week: the draft Rights chapter</h2>
        <p className="mt-3 text-base leading-relaxed text-slate-100">
          This meeting’s book club read the front matter of <em>The Layered Web</em>. Next week’s reads the draft Rights
          chapter, which maps rights to the desirable properties. If you have not read the Foreword yet, read it too.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <a
            href={RIGHTS_CHAPTER_DRAFT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex rounded-lg bg-cyan-300 px-5 py-2.5 font-semibold text-slate-950 no-underline hover:bg-cyan-200"
          >
            Read the draft Rights chapter (Gov Hub) →
          </a>
          <a href={RIGHTS_CHAPTER_COMMENT_DOC_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
            Comment on it in Google Docs
          </a>
          <Link href={bookClubHref()} className="inline-flex rounded-lg border border-cyan-300 px-5 py-2.5 font-semibold text-cyan-200 no-underline hover:bg-cyan-300/10">
            Book Club pad →
          </Link>
          <Link href="/roundups/2026-12-07" className={linkClass}>The 7 December session</Link>
        </div>
      </section>

      <ProposeForNextSession pagePath={LISTENING_1130_EVENT_PATH} />

      <div className="mt-8">
        <HowThisWorks />
      </div>

      <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <a href="#book-club" className={linkClass}>Book club</a>
        <a href="#propose-next" className={linkClass}>Propose for next session</a>
        <a href="#phase" className={linkClass}>Where this session is</a>
        {showBallot ? <a href="#vote" className={linkClass}>Vote</a> : null}
        <a href="#ballot-results" className={linkClass}>{PREVIOUS_WEEK} results</a>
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
        <SessionBallot ballot={BALLOT} staging={staging} heading={LABELS.vote} previewAt={asOf} />

        {/* The previous session's results, read out at the start of the ballot part of this meeting. */}
        <BallotResultsSummary
          slug="listening-2026-11-23"
          pageHref="/events/listening-2026-11-23"
          heading={`Results of the ${PREVIOUS_WEEK} ballot`}
        />

        <SessionInvite path={LISTENING_1130_EVENT_PATH} />

        <V1Promo separate />

        {visible || preview ? (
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
            ballotBanner={ballotBanner}
            reviewChannels={REVIEW_DOC ? reviewDocChannels(REVIEW_DOC, 'DP listening session, 30 November') : undefined}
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
            summary={LISTENING_1130_SUMMARY}
            decisions={LISTENING_1130_DECISIONS}
            openQuestions={LISTENING_1130_OPEN_QUESTIONS}
            speakers={LISTENING_1130_SPEAKERS}
            labels={LABELS}
            defaultOpen
          />

          <SessionCollapsible id="decided-in-meeting" defaultOpen title="Decided in the meeting, and follow-ups" badge={<SessionLabel kind="Claude synthesis" />}>
            <p className="text-sm text-slate-400">
              Agreed in the room, not by ballot. Participants can correct this record.
            </p>
            <ul className="mt-3 list-disc space-y-3 pl-5 text-base leading-relaxed text-slate-200">
              {LISTENING_1130_DECIDED.map((item) => (
                <li key={item.slice(0, 40)}>
                  <Inline text={item} turns={turns} />
                </li>
              ))}
            </ul>
            <h3 className="mt-6 border-b border-slate-700 pb-1.5 text-xl font-semibold text-white">Follow-ups</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-slate-200">
              {LISTENING_1130_FOLLOW_UPS.map((item) => (
                <li key={item.slice(0, 40)}>
                  <Inline text={item} turns={turns} />
                </li>
              ))}
            </ul>
          </SessionCollapsible>

          <SessionCollapsible id="transcript" defaultOpen title={LABELS.transcript}>
            <p className="text-sm text-slate-300">
              From the meeting recording (87 minutes; the recording starts at about 10:04 a.m. PT): speech recognition,
              lightly cleaned. Speakers come from Zoom’s own meeting transcript, which names each speaker; a few short
              interjections Zoom did not record say “Speaker unclear”. One entry per speaker turn; personal
              check-ins and a few asides left out; section titles added; “[partly unclear]” marks passages the speech
              recognition did not catch well.
            </p>
            <SessionTranscript sections={sections} turns={turns} expanded />
          </SessionCollapsible>
        </section>

        <StillToDecide />

        {/* Signed-in only; not time-gated. */}
        <SessionChat slug={SESSION.slug} pagePath={LISTENING_1130_EVENT_PATH} heading={LABELS.chat} />

        <SessionAskDeepi
          slug={SESSION.slug}
          title={LABELS.ask}
          context={sessionDeepiContext({
            meeting: MEETING,
            pagePath: LISTENING_1130_EVENT_PATH,
            summary: LISTENING_1130_SUMMARY,
            decisions: LISTENING_1130_DECISIONS,
            openQuestions: LISTENING_1130_OPEN_QUESTIONS,
            turns,
          })}
        />

        <CommunityGroups returnTo={`${LISTENING_1130_EVENT_PATH}#community-groups`} />
      </div>
    </SessionPageShell>
  );
}
