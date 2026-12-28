/**
 * 2026 in review: /2026 (what the year made possible for a newcomer) and /2026/months (the year month by month).
 * Rick Botelho's idea in the 28 December session: a short, benefits-first page, with the details on a second one.
 * Wording approved by Daveed, 28 Dec 2026.
 *
 * On the day Version 1.1 is published: set V1_1_PUBLISHED_AT (src/lib/v1-1-timeline.ts), which changes the December
 * line by itself, and fill in V1_1_NUMBERS here from the final Acknowledgements and a fresh count on Gov Hub.
 */
import { v11Published } from '@/lib/v1-1-launch';

export const YEAR_PATH = '/2026';
export const YEAR_MONTHS_PATH = '/2026/months';
export const LUMA_CALENDAR_URL = 'https://luma.com/meta-layer';
/** The Academy's course page: its home page speaks to universities. */
export const METAWEB_ACADEMY_URL = 'https://academy.themetalayer.org/courses/certification-i/';

type BookNumbers = { contributors: string; proposals: string };

/** Version 1.0: the numbered list in its Acknowledgements, and the proposals decided for it. */
const V1_0_NUMBERS: BookNumbers = { contributors: '72', proposals: '1,635' };
/** Version 1.1, once counted. Until then the page keeps the Version 1.0 numbers. */
const V1_1_NUMBERS: BookNumbers | null = null;

/** From the live voter list on /ballots, 28 December 2026: 42 people over the year's six ballots. */
export const VOTERS = 42;

export type YearNumber = { value: string; label: string };

export function yearNumbers(now: Date, v11Numbers: BookNumbers | null = V1_1_NUMBERS, published = v11Published(now)): YearNumber[] {
  const book = published && v11Numbers ? v11Numbers : V1_0_NUMBERS;
  return [
    { value: '24', label: 'properties' },
    { value: book.contributors, label: 'people named in the book' },
    { value: book.proposals, label: 'proposals decided in public' },
    { value: '6', label: 'community votes' },
  ];
}

export type YearMonth = { month: string; text: string };

export function yearMonths(now: Date, published = v11Published(now)): YearMonth[] {
  return [
    { month: 'January', text: 'We held Meta-Layer Week at the Learning Planet Festival and introduced Canopi.' },
    { month: 'February', text: 'The AI Noosphere Lab picked up where the festival left off. Gov Hub, where proposals are kept and decided, gained workgroups, roles and votes.' },
    { month: 'March', text: 'We talked through the film The AI Doc and what it means for trust. Canopi gained a bookmark that opens it on a web page.' },
    { month: 'April', text: 'We spent four Mondays on the guardrails a shared layer can give people and communities. Canopi began to show who else is on a page, for people who choose to be seen.' },
    { month: 'May', text: 'Our workshop on collective intelligence and AI ran in San Francisco and online. 240 people registered, 83 joined on Zoom and 35 came in person.' },
    { month: 'June', text: 'The first Metaweb certification group met over three Mondays. An early version of the 24 properties opened for comments.' },
    { month: 'July', text: 'A workgroup formed around each property. The Nevada group became an official Internet Society chapter.' },
    { month: 'August', text: 'The workgroups sent in their changes. A public page of certified people opened.' },
    { month: 'September', text: 'The Layered Web came out for community review, during the week of the Pro-Human Assembly in Washington, DC.' },
    { month: 'October', text: 'We met every Monday to go through what readers had sent in. By the 25th, the book had 157 posts in Canopi.' },
    { month: 'November', text: 'Version 1.0 launched on the 13th. Weekly sessions and votes began.' },
    {
      month: 'December',
      text: `Canopi opened rooms for group conversations, and its kit for developers went public. ${published ? 'Version 1.1 of the book came out.' : 'Version 1.1 of the book is due on the 31st.'}`,
    },
  ];
}
