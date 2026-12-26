/**
 * Overweb Book Club: one pad (/pads/book-club) for every meeting. Add a meeting here when the club picks its next
 * reading. Cadence (owner, 25 Nov 2026): weekly to start, then every two weeks or less.
 *
 * Pure data, no runtime imports (session-chat-core.ts and scripts/book-club.test.mjs read it).
 */

export type BookClubLink = { label: string; href: string; note?: string };

export type BookClubVote = { question: string; outcome?: string; href?: string };

/** One "Earn a badge" activity: what to do and what to enter (members save their answers on Gov Hub). */
export type BookClubActivity = { label: string; href?: string; note?: string; prompt?: string };

export type BookClubMeeting = {
  /** YYYY-MM-DD, Pacific date of the meeting. Also the ?m= value on the pad. */
  id: string;
  /** What is being read, as it appears in the chapter selector. */
  chapter: string;
  /** ISO start time with offset. Book club starts at 11:00 AM Pacific, the last part of the Monday session (Daveed, 15 Dec 2026). */
  startsAt: string;
  durationMin: number;
  /** Where the meeting happens (no Zoom links here: the session page and Luma carry them). */
  sessionHref?: string;
  sessionLabel?: string;
  lumaUrl?: string;
  featured: BookClubLink[];
  /**
   * "Earn a badge" (owner, 25 Nov 2026; was "Extra credit"). The live list comes from the Gov Hub pad
   * (the-overweb/book-club, section "badge"); this copy shows only when Gov Hub has no such pad yet.
   */
  badgeActivities: BookClubActivity[];
  /** Prompts to think about while reading. */
  prompts: string[];
  /** After the meeting: Claude synthesis, participants can correct it. */
  summary?: string[];
  decisions?: string[];
  /** The meeting's review draft (each session has its own commentable Doc). */
  reviewDocUrl?: string;
  reviewNote?: string;
  /** Few or none early on. */
  votes?: BookClubVote[];
};

const BOOK = 'https://book.desirableproperties.org/viewer';
/** Gov Hub drafts read by the club. */
export const RIGHTS_CHAPTER_DRAFT_URL = 'https://interfacehub.net/doc/draft/ML-Draft-058/read/';
export const METAWEB_CHARTER_URL = 'https://interfacehub.net/doc/draft/ML-Draft-029/read/';

export const BOOK_CLUB = {
  title: 'Overweb Book Club',
  book: 'The Layered Web',
  /** Gov Hub waitlist for the club (the owner creates it in the Overweb layer). Null until it exists. */
  waitlistUrl: null as string | null,
  cadence: 'Weekly to start, then every two weeks or less.',
  /** "Earn a badge": answers are saved on the Gov Hub pad (layer the-overweb, pad book-club). */
  badge: {
    name: 'PEARL Book Club badge',
    feeNote: 'Note there is a $20 service fee to inscribe the badge.',
    govHubLayer: 'the-overweb',
    govHubPad: 'book-club',
  },
  meetings: [
    {
      id: '2026-11-30',
      chapter: 'Front matter',
      startsAt: '2026-11-30T11:00:00-08:00',
      durationMin: 20,
      sessionHref: '/events/listening-2026-11-30',
      sessionLabel: 'the 30 November session',
      lumaUrl: 'https://luma.com/gra1xda9',
      featured: [
        { label: 'About this digital monument', href: `${BOOK}/book_cover` },
        { label: 'Foreword', href: `${BOOK}/foreword` },
        { label: 'Introduction', href: `${BOOK}/intro` },
        { label: 'Acknowledgements', href: `${BOOK}/acknowledgements` },
      ],
      badgeActivities: [
        { label: 'Read the front matter', href: `${BOOK}/book_cover`, prompt: 'One thing that stood out to you' },
        {
          label: 'The 23 November session, where the book club was decided',
          href: '/events/listening-2026-11-23#book-club',
          prompt: 'What did you take from it?',
        },
        {
          label: 'Proposals reopened for Version 1.1',
          href: '/pads#proposals',
          note: 'Changes people want in the next edition.',
          prompt: 'Pick one you agree or disagree with: link to it and say why',
        },
        { label: 'Your question or insight for the group', prompt: 'What would you bring to the meeting?' },
      ],
      prompts: [
        'What is this book trying to be, and who is it for?',
        'The book was written in the open by 70+ people. What does that change about how you read it?',
        'What question or insight would you bring to the group?',
      ],
    },
    {
      // Decided on 30 November (record, 01:10:28 and 01:26:41).
      id: '2026-12-07',
      chapter: 'The draft Rights chapter',
      startsAt: '2026-12-07T11:00:00-08:00',
      durationMin: 20,
      sessionHref: '/events/listening-2026-12-07',
      sessionLabel: 'the 7 December session',
      // 7 Dec record (01:35:10): the discussion ran long; the reading moves to 14 December with the Metaweb Charter.
      summary: ['Not held: the session’s discussion ran long and the book club was crowded out. The draft Rights chapter is read on 14 December, with the Metaweb Charter.'],
      lumaUrl: 'https://luma.com/ihn1dfw9',
      featured: [
        { label: 'The draft Rights chapter (ML-Draft-058)', href: RIGHTS_CHAPTER_DRAFT_URL, note: 'Proposed for Version 1.1: rights mapped to the desirable properties.' },
        { label: 'Foreword, if you have not read it yet', href: `${BOOK}/foreword` },
      ],
      badgeActivities: [
        { label: 'Read the draft Rights chapter', href: RIGHTS_CHAPTER_DRAFT_URL, prompt: 'One right you would add, drop or reword' },
        {
          label: 'The 30 November session, where this reading was decided',
          href: '/events/listening-2026-11-30#book-club',
          prompt: 'What did you take from it?',
        },
        { label: 'Your question or insight for the group', prompt: 'What would you bring to the meeting?' },
      ],
      prompts: [
        'The Rights chapter calls rights the why and the desirable properties the how. Does that hold for you?',
        'Which right is hardest to secure by interface design alone?',
      ],
    },
    {
      // Proposed by the owner on 6 Dec 2026 ("it comes up so much"); with the Rights chapter, which the 7 December
      // book club did not reach (7 Dec record, 01:35:10).
      id: '2026-12-14',
      chapter: 'The draft Rights chapter and the Metaweb Charter',
      startsAt: '2026-12-14T11:00:00-08:00',
      durationMin: 20,
      sessionHref: '/roundups/2026-12-14',
      sessionLabel: 'the 14 December session',
      lumaUrl: 'https://luma.com/pt5uhcqz',
      featured: [
        { label: 'The draft Rights chapter (ML-Draft-058)', href: RIGHTS_CHAPTER_DRAFT_URL, note: 'Added to Version 1.1 by the 30 November ballot: rights mapped to the desirable properties.' },
        { label: 'The Metaweb Charter (ML-Draft-029)', href: METAWEB_CHARTER_URL, note: 'The Meta-Layer Guild’s draft charter for stewarding the meta-layer. It comes up often in sessions.' },
      ],
      badgeActivities: [
        { label: 'Read the draft Rights chapter', href: RIGHTS_CHAPTER_DRAFT_URL, prompt: 'One right you would add, drop or reword' },
        { label: 'Read the Metaweb Charter', href: METAWEB_CHARTER_URL, prompt: 'One article of the charter that matters most to you, and why' },
        { label: 'Your question or insight for the group', prompt: 'What would you bring to the meeting?' },
      ],
      prompts: [
        'The charter asks the Guild to steward the desirable properties. What should that stewardship look like in practice?',
        'Where do the charter and the draft Rights chapter agree, and where do they pull apart?',
      ],
    },
    {
      // Picked by the owner on 18 Dec 2026 for the retrospective session: the closing chapter of Version 1.1, in the book after DP24 (PR #632).
      id: '2026-12-21',
      chapter: 'What Becomes Possible: the applications chapter',
      startsAt: '2026-12-21T11:00:00-08:00',
      durationMin: 20,
      summary: ['Not held: few people had read the chapter yet, so the book club moved to 28 December, with the same reading.'],
      featured: [
        {
          label: 'What Becomes Possible: Applications Across the Properties',
          href: `${BOOK}/applications`,
          note: 'Proposed closing chapter for Version 1.1, approved 24 to 0 by the 30 November ballot: the Overweb substrate and three applications on it.',
        },
      ],
      badgeActivities: [
        { label: 'Read the applications chapter', href: `${BOOK}/applications`, prompt: 'One application, and the property it makes real for you' },
        { label: 'Your question or insight for the group', prompt: 'What would you bring to the meeting?' },
      ],
      prompts: [
        'Which application makes the properties feel real to you, and which property does it bring to life?',
        'What application from your own work or community should join this chapter next?',
      ],
    },
    {
      // Moved here from 21 December so more people could read it (decided in the 21 December session, 00:31:07).
      id: '2026-12-28',
      chapter: 'What Becomes Possible: the applications chapter',
      startsAt: '2026-12-28T11:00:00-08:00',
      durationMin: 20,
      // Redirects to Luma until the 28 December session page exists, then to that page.
      sessionHref: '/roundups/2026-12-28',
      sessionLabel: 'the 28 December session',
      lumaUrl: 'https://luma.com/dqg9y2hz',
      featured: [
        {
          label: 'What Becomes Possible: Applications Across the Properties',
          href: `${BOOK}/applications`,
          note: 'Proposed closing chapter for Version 1.1, approved 24 to 0 by the 30 November ballot: the Overweb substrate and three applications on it.',
        },
      ],
      badgeActivities: [
        { label: 'Read the applications chapter', href: `${BOOK}/applications`, prompt: 'One application, and the property it makes real for you' },
        { label: 'Your question or insight for the group', prompt: 'What would you bring to the meeting?' },
      ],
      prompts: [
        'Which application makes the properties feel real to you, and which property does it bring to life?',
        'What application from your own work or community should join this chapter next?',
      ],
    },
  ] satisfies BookClubMeeting[] as BookClubMeeting[],
};

/** Chat thread slug for one meeting (session-chat-core.ts lists these). */
export function bookClubChatSlug(id: string): string {
  return `book-club-${id}`;
}

/** Proposal key for one meeting, stored like a session date in dp_session_proposal.session_date. */
export function bookClubProposalKey(id: string): string {
  return `book-club-${id}`;
}

export const BOOK_CLUB_PATH = '/pads/book-club';

export function bookClubHref(id?: string, anchor?: string): string {
  return `${BOOK_CLUB_PATH}${id ? `?m=${id}` : ''}${anchor ? `#${anchor}` : ''}`;
}

export type BookClubPhase = 'before' | 'during' | 'after';

/** "During" runs from 10 minutes before the start to 15 minutes after the planned end. */
export function bookClubPhase(m: Pick<BookClubMeeting, 'startsAt' | 'durationMin'>, now: Date): BookClubPhase {
  const start = new Date(m.startsAt).getTime();
  const t = now.getTime();
  if (t < start - 10 * 60_000) return 'before';
  if (t <= start + (m.durationMin + 15) * 60_000) return 'during';
  return 'after';
}

/** The meeting to show by default: the one under way, else the next, else the latest. */
export function currentBookClubMeeting(meetings: BookClubMeeting[], now: Date): BookClubMeeting | null {
  const sorted = [...meetings].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return (
    sorted.find((m) => bookClubPhase(m, now) === 'during') ??
    sorted.find((m) => bookClubPhase(m, now) === 'before') ??
    sorted[sorted.length - 1] ??
    null
  );
}

export function findBookClubMeeting(meetings: BookClubMeeting[], id: string | null | undefined): BookClubMeeting | null {
  return id ? meetings.find((m) => m.id === id) ?? null : null;
}
