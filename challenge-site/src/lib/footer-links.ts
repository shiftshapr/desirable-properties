import { GOVHUB_DP_PATCHES_URL } from '@/lib/govhub';
import { COMMUNITY_HREF, FOLLOW_V1_1_HREF, READ_BOOK_HREF, THIS_WEEK_HREF } from '@/lib/hubs';
import { NORTH_STAR_HREF } from '@/lib/north-star';
import { WORKGROUPS_LIST_HREF, WORKGROUPS_SIGNUPS_HREF } from '@/lib/routes';

export type FooterLink = { label: string; href: string; external?: boolean; namedTab?: boolean };
export type FooterColumn = { title: string; links: FooterLink[] };

/** The grouped footer (SiteFooter.tsx). Records, guides, legal and settings live here, not in the header. */
export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: 'Take part',
    links: [
      { label: 'Start here', href: '/start-here' },
      { label: 'Find your role', href: '/find-your-role' },
      { label: 'This week', href: THIS_WEEK_HREF },
      { label: 'Help shape Version 1.2', href: '/improve' },
      { label: 'Version 1.1', href: FOLLOW_V1_1_HREF },
      { label: 'Send a note to the meeting', href: '/send-a-note' },
      { label: 'Lead a segment', href: '/lead' },
      { label: 'Workgroups', href: WORKGROUPS_LIST_HREF },
      { label: 'Workgroup signups', href: WORKGROUPS_SIGNUPS_HREF },
      { label: 'Community', href: COMMUNITY_HREF },
      { label: 'Who comes', href: '/people' },
      { label: 'More contribution paths', href: '/participate' },
    ],
  },
  {
    title: 'Records and process',
    links: [
      { label: 'Ballots', href: '/ballots' },
      { label: 'Rules of the series', href: '/rules' },
      { label: 'Proposals and pads', href: '/pads' },
      { label: 'Who proposed what', href: '/pads/ballot-options' },
      { label: 'Steering', href: '/steering' },
      { label: 'Council', href: '/council' },
      { label: 'Events and DP Roundups', href: '/events' },
      { label: 'Calendar', href: '/calendar' },
      { label: '2026 in review', href: '/2026' },
      { label: 'Contribution activity', href: '/contribution-activity' },
      { label: 'V1 readiness board', href: '/v1-readiness' },
      { label: 'On-chain provenance', href: '/onchain' },
      { label: 'Badges', href: '/badges' },
    ],
  },
  {
    title: 'Learn',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Version 1.0', href: '/v1' },
      { label: 'Read the book', href: READ_BOOK_HREF, external: true },
      { label: 'Patch on Gov Hub', href: GOVHUB_DP_PATCHES_URL, external: true },
      { label: 'The Challenge', href: '/challenge' },
      { label: 'How V1 was made', href: '/process' },
      { label: 'Kickoff meeting', href: '/kickoff' },
      { label: 'North Star for your group', href: NORTH_STAR_HREF },
      { label: 'Style guide', href: '/style-guide' },
      { label: 'Format guide', href: '/format-guide' },
      { label: 'Press', href: '/press' },
    ],
  },
  {
    title: 'Help and settings',
    links: [
      { label: 'FAQ', href: '/faq' },
      { label: 'Support', href: '/support' },
      { label: 'Ask Deepi', href: '/agent', namedTab: true },
      { label: 'Text alerts', href: '/text-alerts' },
      { label: 'Email preferences', href: '/mail-preferences' },
      { label: 'Acknowledgements: ask for a change', href: '/acknowledgements/request' },
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
    ],
  },
];
