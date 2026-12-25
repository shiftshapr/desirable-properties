import { bookDiscussHref } from '@/lib/govhub';
import { READ_BOOK_HREF } from '@/lib/hubs';
import { WORKGROUPS_LIST_HREF, WORKGROUPS_SIGNUPS_HREF } from '@/lib/routes';

/**
 * "Find your role" (/find-your-role, Daveed 20 Dec 2026): the six roles and their rings come from COPE Scotland's
 * infographic "Which role best reflects where you are at this moment in time?" (Nurturing Network Weaving in
 * Scotland, inspired by June Holley). Their words stay in `says`, credited on the page; the next steps are ours,
 * and only point at pages the site already has.
 */
export const ROLE_SOURCE = {
  title: 'Which role best reflects where you are at this moment in time?',
  pdf: 'https://static1.squarespace.com/static/665edd6c7dea1d09062c84f9/t/6679909d7d25422189b688ff/1719242911243/What+role+best+describes+you+at+this+moment.pdf',
  author: 'Hilda Campbell',
  /** People named on the site link to their Canopi profile (Daveed, 23 Dec 2026). */
  authorUrl: 'https://canopi.live/p/hildac' as string | null,
  producer: 'COPE Scotland',
  producerUrl: 'https://www.cope-scotland.org/',
  programme: 'Nurturing Network Weaving in Scotland',
  inspiredBy: 'June Holley',
  inspiredByUrl: 'https://networkweaver.com/',
} as const;

export type RoleStep = { title: string; text: string; href: string; cta: string; external?: boolean };

export type RoleKey = 'stewardship' | 'co-creator' | 'beneficiary' | 'promoter' | 'curious' | 'uncertain';

export type Role = {
  key: RoleKey;
  label: string;
  /** The role's sentence, in COPE Scotland's words. */
  says: string;
  /** One line on what the role looks like here. */
  here: string;
  steps: RoleStep[];
  /** Ring colour (food-1 dark tokens). */
  color: string;
  /** Text colour on the ring. */
  ink: string;
  /** Where the callout sits around the rings, as in the original. */
  side: 'top-left' | 'top-right' | 'left' | 'right' | 'bottom-left' | 'bottom-right';
};

/** Innermost first, as in the original: stewardship at the centre, uncertain on the outside. */
export const ROLES: Role[] = [
  {
    key: 'stewardship',
    label: 'Stewardship',
    says: 'I will take responsibility.',
    here: 'You hold a piece of the work for others: a property, a segment of the Monday session, or a version of the book.',
    color: '#ddb25e',
    ink: '#141a13',
    side: 'top-left',
    steps: [
      { title: 'Co-edit a property', text: 'Each property has co-editor seats. See which workgroups still have an open one.', href: WORKGROUPS_LIST_HREF, cta: 'See the workgroups' },
      { title: 'Lead a segment', text: 'Open seats to lead the opening, the ballot and listening, or the book club.', href: '/lead', cta: 'See open seats' },
      { title: 'Steering committee and council', text: 'Who signs off on each version and how they are chosen.', href: '/steering', cta: 'Meet the steering committee' },
      { title: 'Bring a proposal for Version 1.2', text: 'What is open, and how a proposal becomes part of the book.', href: '/improve', cta: 'See what’s open' },
    ],
  },
  {
    key: 'co-creator',
    label: 'Co-creator',
    says: 'I will help if you ask me to do something.',
    here: 'You are glad to pitch in when there is a clear ask. Here are the standing ones.',
    color: '#8cc47f',
    ink: '#141a13',
    side: 'top-right',
    steps: [
      { title: 'Vote on this week’s ballot', text: 'Every week ends in a vote. See what is being asked and what passed.', href: '/ballots', cta: 'See the ballots' },
      { title: 'Comment or patch a passage', text: 'Select text on any page of the book to comment on it or propose new wording.', href: bookDiscussHref(), cta: 'Open the book', external: true },
      { title: 'Sign up for a workgroup', text: 'Pick the properties you want to work on.', href: WORKGROUPS_SIGNUPS_HREF, cta: 'Sign up' },
      { title: 'Send a note to the meeting', text: 'A question or a thought, read aloud or posted in the chat. Anonymous is fine.', href: '/send-a-note', cta: 'Write a note' },
    ],
  },
  {
    key: 'beneficiary',
    label: 'Beneficiary',
    says: 'I will use it.',
    here: 'You want to put the properties to work in your own project, research or community.',
    color: '#5f9e57',
    ink: '#0f160e',
    side: 'bottom-right',
    steps: [
      { title: 'Read Version 1.0', text: 'Twenty-four properties, online with a discussion on every page, or as a PDF.', href: READ_BOOK_HREF, cta: 'Read the book', external: true },
      { title: 'Download the book', text: 'The latest edition as a PDF, to keep or share.', href: '/downloads/latest/book.pdf', cta: 'Get the PDF', external: true },
      { title: 'Ask Deepi', text: 'Our AI guide. Compare your notes or papers with the 24 properties in about ten minutes.', href: '/agent', cta: 'Open Deepi' },
      { title: 'Follow Version 1.1', text: 'In final review and published by 31 December. See where it stands.', href: '/v1-1', cta: 'Follow Version 1.1' },
    ],
  },
  {
    key: 'promoter',
    label: 'Promoter',
    says: 'I will share it so others benefit.',
    here: 'You pass it on: to a colleague, a feed, or a group that should be in the room.',
    color: '#86b6d4',
    ink: '#0e1a22',
    side: 'bottom-left',
    steps: [
      { title: 'Share kit', text: 'Ready-made images and short posts for the book, the launch video and Version 1.1.', href: '/share', cta: 'Open the share kit' },
      { title: 'Invite someone to Monday', text: 'Send them this week’s session: one idea, discussed together, then a vote.', href: '/this-week', cta: 'See this week' },
      { title: 'Press', text: 'The Version 1.0 press release and media contacts.', href: '/press', cta: 'Read the release' },
    ],
  },
  {
    key: 'curious',
    label: 'Curious',
    says: 'I may be interested to know more.',
    here: 'You are looking around. Listening is a full way to take part here.',
    color: '#3f7a3a',
    ink: '#e7ecdf',
    side: 'left',
    steps: [
      { title: 'Start here', text: 'What this is, and three small ways to take part this week.', href: '/start-here', cta: 'Start here' },
      { title: 'Come on Monday', text: 'First-timers are welcome to just listen.', href: '/this-week', cta: 'See this week' },
      { title: 'Who comes', text: 'Introductions of the people who come to the sessions.', href: '/people', cta: 'Meet everyone' },
      { title: 'Get reminders', text: 'A text before Monday and before a vote closes.', href: '/text-alerts', cta: 'Remind me' },
    ],
  },
  {
    key: 'uncertain',
    label: 'Uncertain',
    says: 'I need to reflect on why I am doing this.',
    here: 'That is a real place to be. Take the time, and come back when it is clear.',
    color: '#6f7a69',
    ink: '#e7ecdf',
    side: 'right',
    steps: [
      { title: 'What Desirable Properties are', text: 'Shared design criteria for a trustworthy layer above the web.', href: '/about', cta: 'Read the framing' },
      { title: 'FAQ', text: 'Short answers to the questions newcomers ask most.', href: '/faq', cta: 'Read the FAQ' },
      { title: 'Ask Deepi', text: 'Talk through what this is and where you might fit.', href: '/agent', cta: 'Open Deepi' },
      { title: 'Turn the volume down', text: 'Get only key emails, or pause them for a while.', href: '/mail-preferences', cta: 'Email preferences' },
    ],
  },
];

export const ROLE_KEYS = ROLES.map((r) => r.key);

export function roleByKey(key: string | null | undefined): Role | undefined {
  return ROLES.find((r) => r.key === key);
}
