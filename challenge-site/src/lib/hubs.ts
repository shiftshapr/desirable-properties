import { bookDiscussHref, GOVHUB_DP_PATCHES_URL, govhubUrl } from '@/lib/govhub';
import { NORTH_STAR_HREF } from '@/lib/north-star';
import { WORKGROUPS_LIST_HREF, WORKGROUPS_SIGNUPS_HREF } from '@/lib/routes';
import { BUILDERS_HREF, BUILDERS_PAGE_LIVE } from '@/lib/v1-1-launch';

/**
 * The five places a visitor chooses between (Daveed, 19 Dec 2026: "make it less daunting for someone new").
 * One list feeds the header (src/lib/siteNav.ts), the home page tiles ("Choose your way in") and each hub page's
 * option cards, so the three never drift apart. Everything else lives in the grouped footer (SiteFooter.tsx).
 */
export type HubOption = {
  title: string;
  text: string;
  href: string;
  cta: string;
  external?: boolean;
  /** Opens the book's discuss/patch help modal first (DiscussPatchLink). */
  discussPatch?: boolean;
  /** Shown in the header's short menu (at most four per hub). */
  inMenu?: boolean;
  /** Shown on the home page tile (two per hub). */
  onHome?: boolean;
};

export type HubKey = 'start' | 'thisWeek' | 'book' | 'community' | 'about';

export type Hub = {
  key: HubKey;
  label: string;
  href: string;
  /** One sentence under the hub's heading and on its home tile. */
  blurb: string;
  /** Under the label in the phone menu. */
  short: string;
  options: HubOption[];
};

export const THIS_WEEK_HREF = '/this-week';
export const COMMUNITY_HREF = '/community';
export const READ_BOOK_HREF = 'https://book.desirableproperties.org/';
/** Where Version 1.1 stands, from the freeze to publication (src/app/v1-1/page.tsx). */
export const FOLLOW_V1_1_HREF = '/v1-1';

export const HUBS: Record<HubKey, Hub> = {
  start: {
    key: 'start',
    label: 'Start here',
    href: '/start-here',
    blurb: 'New? What this is, and three small ways to take part this week.',
    short: 'New? Start with three small steps',
    options: [],
  },
  thisWeek: {
    key: 'thisWeek',
    label: 'This week',
    href: THIS_WEEK_HREF,
    blurb: 'Every week runs the same loop: we meet on Monday, check the record, vote, and the results go into the book.',
    short: 'The Monday session and its vote',
    options: [
      { title: 'The session page', text: 'Video, record, transcript and the ballot from this week’s meeting.', href: '/current_session', cta: 'Open the session', inMenu: true },
      { title: 'Ballots and results', text: 'Every weekly vote: what was asked, who proposed it, and what passed.', href: '/ballots', cta: 'See the ballots', inMenu: true, onHome: true },
      { title: 'Send a note to the meeting', text: 'A question or a thought, read aloud or posted in the chat. Anonymous is fine.', href: '/send-a-note', cta: 'Write a note', inMenu: true, onHome: true },
      { title: 'Lead a segment', text: 'Open seats to lead the opening, the ballot and listening, or the book club.', href: '/lead', cta: 'See open seats' },
      { title: 'Calendar and transcript search', text: 'Every session, vote window and reading, and search what was said.', href: '/calendar', cta: 'Open the calendar', inMenu: true },
      { title: 'Get reminders', text: 'A text before Monday and before a vote closes. Email settings are on your preferences page.', href: '/text-alerts', cta: 'Remind me' },
    ],
  },
  book: {
    key: 'book',
    label: 'The book',
    href: FOLLOW_V1_1_HREF,
    blurb: 'Version 1.1 of The Layered Web is out. Proposals made now go into Version 1.2.',
    short: 'Read 1.1, help shape 1.2',
    options: [
      { title: 'About Version 1.1', text: 'Out since 31 December 2026. What is new, the PDF and the paperback.', href: FOLLOW_V1_1_HREF, cta: 'See Version 1.1', inMenu: true, onHome: true },
      { title: 'Read Version 1.1', text: 'Twenty-four properties, online with a discussion on every page, or as a PDF.', href: READ_BOOK_HREF, cta: 'Read the book', external: true, inMenu: true },
      { title: 'Help shape Version 1.2', text: 'Proposals made now go into Version 1.2. What is open, and how a proposal becomes part of the book.', href: '/improve', cta: 'See what’s open', inMenu: true, onHome: true },
      // Joins the hub when the page goes live (src/lib/v1-1-launch.ts).
      ...(BUILDERS_PAGE_LIVE
        ? [{ title: 'For builders', text: 'What each property asks of a product, and two ways in: build to it, or build with us.', href: BUILDERS_HREF, cta: 'Start building' }]
        : []),
      { title: 'Comment or patch a passage', text: 'Select text on any page of the book to comment on it or propose new wording.', href: bookDiscussHref(), cta: 'Open the book', discussPatch: true },
      { title: 'Proposals and pads', text: 'Every proposal, and who proposed and seconded each ballot option.', href: '/pads', cta: 'Browse proposals', inMenu: true },
      { title: 'Steering committee and council', text: 'Who signs off on each version and how they are chosen.', href: '/steering', cta: 'Meet the steering committee' },
      { title: 'Suggest a missing property', text: 'The 24 are not assumed complete. Propose a candidate property on Gov Hub.', href: govhubUrl('/submit/?layer=the-metaweb'), cta: 'Submit a candidate', external: true },
      { title: 'Patch on Gov Hub', text: 'Line-by-line proposals and reviews for the chapters.', href: GOVHUB_DP_PATCHES_URL, cta: 'Open Gov Hub', external: true },
    ],
  },
  community: {
    key: 'community',
    label: 'Community',
    href: COMMUNITY_HREF,
    blurb: 'The people, workgroups and sessions behind the book.',
    short: 'People, workgroups, past sessions',
    options: [
      { title: 'Find your role', text: 'Steward, co-creator, curious or somewhere between? Pick the role that fits today and see your next steps.', href: '/find-your-role', cta: 'Find your role' },
      { title: 'Who comes', text: 'Introductions of the people who come to the sessions. Add yours.', href: '/people', cta: 'Meet everyone', inMenu: true, onHome: true },
      { title: 'Past sessions and events', text: 'Every DP Roundup and session, with recordings and records.', href: '/events', cta: 'See all events', inMenu: true },
      { title: 'Workgroups', text: 'A workspace per property, where co-editors and members draft changes.', href: WORKGROUPS_LIST_HREF, cta: 'Browse workgroups', inMenu: true, onHome: true },
      { title: 'Sign up for a workgroup', text: 'Pick the properties you want to work on.', href: WORKGROUPS_SIGNUPS_HREF, cta: 'Sign up' },
      { title: 'Contribution activity', text: 'Recent comments, proposals and reviews across the book.', href: '/contribution-activity', cta: 'See activity', inMenu: true },
      { title: 'Ask Deepi', text: 'Our AI guide. Compare your notes or papers with the 24 properties in about ten minutes.', href: '/agent', cta: 'Open Deepi' },
      { title: 'Badges', text: 'Badges for taking part, and how to earn them.', href: '/badges', cta: 'See badges' },
    ],
  },
  about: {
    key: 'about',
    label: 'About',
    href: '/about',
    blurb: 'What Desirable Properties are, where they came from, and how the work is run.',
    short: 'What DPs are, FAQ, rules',
    options: [
      { title: 'What Desirable Properties are', text: 'Shared design criteria for a trustworthy layer above the web.', href: '/about', cta: 'Read the framing', onHome: true },
      { title: 'FAQ', text: 'Short answers to the questions newcomers ask most.', href: '/faq', cta: 'Read the FAQ', inMenu: true, onHome: true },
      { title: 'Rules of the series', text: 'How we decide, as voted by the community, and what is still to be decided.', href: '/rules', cta: 'Read the rules', inMenu: true },
      { title: 'How Version 1.0 was made', text: 'From the kickoff to the release: the process and the people.', href: '/process', cta: 'See the process', inMenu: true },
      { title: 'North Star: for your group', text: 'Use the workflows behind the book to write down what your own community stands for.', href: NORTH_STAR_HREF, cta: 'See how it works', inMenu: true },
      { title: 'The Challenge', text: 'The original call that started the work, and its timeline.', href: '/challenge', cta: 'Read the Challenge' },
      { title: 'Press', text: 'The Version 1.0 press release and media contacts.', href: '/press', cta: 'Read the release', inMenu: true },
      { title: 'Support', text: 'Trouble signing in or using the site? Ask here.', href: '/support', cta: 'Get help' },
    ],
  },
};

export const HUB_ORDER: HubKey[] = ['start', 'thisWeek', 'book', 'community', 'about'];
