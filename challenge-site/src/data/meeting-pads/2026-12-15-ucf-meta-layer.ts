import type { MeetingPad, MeetingPadLink } from '@/lib/meeting-pads/types';

/**
 * The UCF part of the Version 1.1 steering call, Tuesday 15 December 2026: Daveed and a council member who teaches
 * at the University of Central Florida (UCF) talked about bringing the Meta-Layer into UCF, and about the
 * Coordination Summit. A second council member joined the call. Neither has consented yet to being named, so they
 * appear as council participants, nothing they said is quoted, the pad is private (staging preview only) and there
 * is no transcript. The Version 1.1 part of the call has its own pad (2026-12-15-v11-steering).
 *
 * Steps the council member took on are tracker items, not follow-ups: follow-ups name only team members.
 */

const STEERING_PAD: MeetingPadLink = { label: 'Version 1.1 steering call (same call)', href: '/pads/meetings/2026-12-15-v11-steering' };
const AGENCY_PATHWAY: MeetingPadLink = { label: 'AI and human agency pathway', href: '/pathways/ai-human-agency' };
const HELD = '2026-12-15';

export const MEETING_PAD_2026_12_15_UCF_META_LAYER: MeetingPad = {
  slug: '2026-12-15-ucf-meta-layer',
  date: HELD,
  dateLabel: '15 Dec 2026',
  title: 'UCF and the Meta-Layer',
  heldLabel: 'Tue 15 Dec 2026, 10:00 AM PT',
  durationMinutes: 60,
  format: 'Zoom, second part of the Version 1.1 steering call',
  visibility: 'private',
  visibilityNote:
    'Private until the council members agree to be named. Until then they appear as council participants, nothing they said is quoted, and there is no transcript or recording.',
  participants: [
    { shownAs: 'Daveed Benjamin', role: 'host', consent: 'consented' },
    { shownAs: 'Council participant A', role: 'interim council member, university instructor', consent: 'pending' },
    { shownAs: 'Council participant B', role: 'interim council member, student', consent: 'pending' },
  ],
  reviewed: {
    label: 'Version 1.1 steering call, 15 Dec 2026',
    href: STEERING_PAD.href,
    note: 'This conversation was the second part of that call.',
  },
  synthesis: [
    'In the second part of the steering call, a council member who teaches at the University of Central Florida (UCF) and Daveed talked about bringing the Meta-Layer into UCF: faculty, classes, events and the Coordination Summit.',
    'It starts small: a class assignment on gender and technology that links to the Meta-Layer, a learning pad built from the course objectives, and a virtual event in February or March.',
    'Longer term: a possible in-person event in Florida in April or May, a Meta-Layer course modeled on UCF\'s AI for All, and service learning where students build apps with the Canopi SDK, with a studio for students who do not code.',
  ],
  keyPoints: [
    'First contacts: faculty in the Texts and Technology program, and Kevin Yee.',
    'First class work: a gender and technology assignment that links to the Meta-Layer, with the strongest student work shared.',
    'A learning pad for the course: explanations, comprehension checks and practice.',
    'Coordination Summit: a humane or responsible AI track was proposed, and an "AI for good" track (including superintelligence) will be decided in about two weeks.',
    'WhatsApp does not reach students well.',
  ],
  groups: [
    {
      id: 'outreach',
      title: 'People and programs at UCF',
      intro: 'Who to reach first, and what the council member offered to do.',
      items: [
        {
          n: 1,
          at: '',
          raised: 'Find and contact UCF faculty who would be interested, starting with the Texts and Technology program.',
          response: 'The council member identifies faculty and makes the first contact.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 2,
          at: '',
          raised: 'Approach Kevin Yee at UCF.',
          response: 'The council member approaches him.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 3,
          at: '',
          raised: 'UCF\'s AI for All course and UCF grant resources could support a Meta-Layer course.',
          response: 'The council member sends Daveed the AI for All link and the grant resources.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 4,
          at: '',
          raised: 'Where does university engagement start: one class, one program, or faculty development?',
          response: 'Open. Suggested: start with the class assignment (item 5), since it needs no approval and gives real student work to show faculty.',
          status: 'to_decide',
          statusDate: HELD,
        },
      ],
    },
    {
      id: 'teaching',
      title: 'Classes and learning pads',
      intro: 'What students would do, now and later.',
      items: [
        {
          n: 5,
          at: '',
          raised: 'A class assignment on gender and technology, including intersectionality, that links to the Meta-Layer.',
          response: 'The council member develops it. Daveed can point students to the AI and human agency pathway as a starting page.',
          status: 'planned',
          statusDate: HELD,
          links: [AGENCY_PATHWAY],
        },
        {
          n: 6,
          at: '',
          raised: 'Review the completed student assignments and share the strongest ones.',
          response: 'The council member reviews them and shares the best with Daveed.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 7,
          at: '',
          raised: 'A learning pad for the course, using the learning pad template: explanations, comprehension checks and practice.',
          response: 'The council member shares the course objectives; Daveed builds the learning pad from them.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 8,
          at: '',
          raised: 'A full Meta-Layer course in the long term, modeled on UCF\'s AI for All.',
          response: 'To decide once the assignment and the first faculty conversations show interest.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 9,
          at: '',
          raised: 'Service learning: students build apps with the Canopi SDK, and a studio gives students who do not code a way to take part.',
          response: 'Open: how much work this asks of faculty and students. Suggested: try it with one small group first.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 10,
          at: '',
          raised: 'WhatsApp is not an effective way to reach students.',
          response: 'Reach students through their course tools or email instead.',
          status: 'kept',
          statusDate: HELD,
        },
      ],
    },
    {
      id: 'events',
      title: 'Events and the Coordination Summit',
      intro: 'Dates and tracks discussed for 2027.',
      items: [
        {
          n: 11,
          at: '',
          raised: 'The council member is writing a virtual conference proposal due in January.',
          response: 'They share it with Daveed before submitting.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 12,
          at: '',
          raised: 'A virtual event in February or March.',
          response: 'Planned. Date and format to set once faculty are on board.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 13,
          at: '',
          raised: 'A possible in-person event in Florida in April or May.',
          response: 'To decide after the virtual event.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 14,
          at: '',
          raised: 'The Coordination Summit: human coordination, AI agents and community AI, possibly with the Meta-Layer, UCF, UCSF and Brave Voices as partners.',
          response: 'Daveed sends the draft summit materials for review.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 15,
          at: '',
          raised: 'A track on humane or responsible AI.',
          response: 'Proposed in the call; to decide with the other tracks.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 16,
          at: '',
          raised: 'An "AI for good" framing, including superintelligence, as a fourth track.',
          response: 'The group reviews the summit site and decides in about two weeks.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 17,
          at: '',
          raised: 'Is the summit site published, and does it take registrations?',
          response: 'To confirm before the materials go out.',
          status: 'to_decide',
          statusDate: HELD,
        },
      ],
    },
  ],
  followUps: {
    title: 'Things Daveed said he would do',
    items: [
      {
        text: 'Send the draft Coordination Summit materials.',
        owner: 'Daveed Benjamin',
        status: 'open',
      },
      {
        text: 'Build a learning pad for the course once the course objectives arrive.',
        owner: 'Daveed Benjamin',
        status: 'open',
      },
    ],
  },
  nextSteps: [
    'Daveed sends the draft summit materials and confirms whether the summit site takes registrations.',
    'The council member shares the conference proposal, the AI for All link and the course objectives.',
    'Decide the summit tracks, including the "AI for good" track, in about two weeks.',
    'Ask both council members whether they agree to be named, so this pad can be public.',
  ],
  inviteSummary:
    'How the Meta-Layer could come into UCF: first faculty contacts, a gender and technology class assignment, a course learning pad, events in 2027 and the Coordination Summit tracks.',
  chatStarters: [
    'What are the first steps with UCF?',
    'What would students build with the Canopi SDK?',
    'Which Coordination Summit tracks are still to decide?',
  ],
};
