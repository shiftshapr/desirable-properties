import type { MeetingPad, MeetingPadLink } from '@/lib/meeting-pads/types';

/**
 * Version 1.1 steering call, Tuesday 15 December 2026: the interim council met as the Version 1.1 steering committee.
 * Daveed hosted; two council members joined. Neither has consented yet to being named, so they appear as council
 * participants, nothing they said is quoted, the pad is private (staging preview only) and there is no transcript.
 * The call's second part, about UCF, has its own pad (2026-12-15-ucf-meta-layer).
 *
 * Items marked at '' were not raised in the call: they are what was pending in Gov Hub on 15 Dec, added so the
 * committee can see everything open before the freeze, each with a suggested way to settle it (a proposal for the
 * committee, not a decision). Proposal authors other than Daveed are not named; counts are as of 15 Dec.
 */

const STEERING_PAGE: MeetingPadLink = { label: 'Version 1.1 steering page', href: '/steering/v1-1' };
const UCF_PAD: MeetingPadLink = { label: 'UCF and the Meta-Layer (same call)', href: '/pads/meetings/2026-12-15-ucf-meta-layer' };
const HELD = '2026-12-15';

export const MEETING_PAD_2026_12_15_V11_STEERING: MeetingPad = {
  slug: '2026-12-15-v11-steering',
  date: HELD,
  dateLabel: '15 Dec 2026',
  title: 'Version 1.1 steering call',
  heldLabel: 'Tue 15 Dec 2026, 10:00 AM PT',
  durationMinutes: 60,
  format: 'Zoom',
  visibility: 'private',
  visibilityNote:
    'Private until the two council members agree to be named. Until then they appear as council participants, nothing they said is quoted, and there is no transcript or recording.',
  participants: [
    { shownAs: 'Daveed Benjamin', role: 'host', consent: 'consented' },
    { shownAs: 'Council participant A', role: 'interim council member, university instructor', consent: 'pending' },
    { shownAs: 'Council participant B', role: 'interim council member, student', consent: 'pending' },
  ],
  reviewed: {
    label: 'Version 1.1 steering: front matter (Contents and Acknowledgements)',
    href: STEERING_PAGE.href,
    note: 'Shared in the invite on the morning of the call.',
  },
  synthesis: [
    'The interim council met for the first time as the Version 1.1 steering committee. Daveed and two council members joined.',
    'Version 1.1 is a cleanup release: the glossary proposals (most of them straightforward), about 20 places where proposals conflict, and the front matter.',
    'The council oversees the wider effort, and each version gets its own steering committee. Whether the council is advisory, and whether the work lives in a for-profit or a nonprofit, were left open.',
    'This pad also lists everything pending in Gov Hub on 15 Dec, about 490 proposals of which about 390 are glossary terms, with a suggested way to settle each. The suggestions are proposals for the committee, not decisions.',
  ],
  keyPoints: [
    'Scope: glossary, the conflicts, and the front matter.',
    'Daveed splits the work into sections by who has time, and writes options for each conflict.',
    'Glossary terms that are not ready, and terms defined differently in two chapters, stay out of the batch approval.',
    'One council member can review education-related glossary terms after finals (through 29 Dec).',
    'Still open: is the council advisory, and for-profit or nonprofit.',
  ],
  groups: [
    {
      id: 'scope',
      title: 'What the call settled',
      intro: 'Agreed in the call, and what each step needs next.',
      items: [
        {
          n: 1,
          at: '',
          raised: 'Version 1.1 covers three things: the glossary proposals, the conflicted items, and the front matter.',
          response: 'Agreed as the scope of the release.',
          status: 'kept',
          statusDate: HELD,
          links: [STEERING_PAGE],
        },
        {
          n: 2,
          at: '',
          raised: 'The council oversees the overall effort; each version of the Desirable Properties gets its own steering committee.',
          response: 'Agreed. The interim council acts as the Version 1.1 steering committee.',
          status: 'kept',
          statusDate: HELD,
        },
        {
          n: 3,
          at: '',
          raised: 'Divide the work into sections and give each section a reviewer, based on who has time.',
          response: 'Daveed checks availability and sends the split. DP22 (13 substantive proposals) and DP21 (19 pending) are big enough for a reviewer each.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 4,
          at: '',
          raised: 'Write options for each of the roughly 20 conflicted items, using consent wording and qualifications so a middle option is possible.',
          response: 'Daveed drafts the options. Items 8, 11 to 14, 16, 17 and 27 below are the candidates.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 5,
          at: '',
          raised: 'A council member offered to review the education-related glossary terms once finals are over (through 29 Dec).',
          response: 'Planned for after 29 Dec. Daveed pulls the education terms into one list for the review.',
          status: 'planned',
          statusDate: HELD,
        },
      ],
    },
    {
      id: 'glossary',
      title: 'Glossary (about 390 pending)',
      intro: 'Added after the call from Gov Hub. Most proposals add a new term with a clear definition; a few are not ready.',
      items: [
        {
          n: 6,
          at: '',
          raised: 'Most glossary proposals are new terms with clear definitions.',
          response: 'Suggested: approve them as one batch per chapter once that chapter\'s reviewer has skimmed it, rather than one vote per term.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 7,
          at: '',
          raised: 'Some glossary proposals are not ready: fragments in DP4, list items filed as terms in DP5, about 11 schema field names in DP10, machine-drafted terms in DP13 and DP15, questions in DP17, and about 9 definitions cut off mid-sentence in DP23.',
          response: 'Suggested: hold these out of the batch and fix them with a copyedit or send them back to their authors.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 8,
          at: '',
          raised: 'The same term is defined differently in two chapters: Policy-execution gap (DP13, DP15), Historical erasure (DP16, DP17), Capture by concentrated stakeholders (DP3, DP20), and Timestamp and Feedbackrefs (DP10, DP11).',
          response: 'Suggested: keep one definition per term and have the other chapter point to it. Each pair becomes a conflict option.',
          status: 'to_decide',
          statusDate: HELD,
        },
      ],
    },
    {
      id: 'conflicts',
      title: 'Substantive proposals and conflicts',
      intro: 'Added after the call from Gov Hub: about 65 substantive proposals across the chapters, and the ones that need a choice.',
      items: [
        {
          n: 9,
          at: '',
          raised: 'Two near-identical pairs of proposals, one pair in DP11 and one in DP13.',
          response: 'Suggested: ask each author which one to keep and withdraw the other.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 10,
          at: '',
          raised: '21 proposals filed for their authors at the Version 1.1 deadline are still waiting for those authors to approve the wording.',
          response: 'Suggested: leave them out of Version 1.1 unless the author approves before the freeze.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 27,
          at: '',
          raised: 'On 14 Dec, the researcher whose comments two of those proposals came from (one in DP1, one in DP11) asked that both be held until he and Daveed have talked, and asked for attribution to his published paper.',
          response: 'Suggested: hold both out of Version 1.1 until Daveed has answered him.',
          status: 'to_decide',
          statusDate: '2026-12-16',
        },
        {
          n: 11,
          at: '',
          raised: 'DP1 has 8 pending: Daveed\'s two glossary redrafts (MCP, Serial predators), two delegation items claimed by their authors, a counterparty verification item, and an item on "sealed" content that clashes with the note shared by DP4 and DP22.',
          response: 'Suggested: approve the two redrafts (Daveed said yes on 11 Dec), and make the sealed item a conflict option with the DP4 and DP22 note.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 12,
          at: '',
          raised: 'DP21 has a clash inside the chapter: a MUST on semantic objects against an open question on the same point.',
          response: 'Suggested: one conflict option, MUST, SHOULD, or keep it as an open question. The chapter\'s other pending proposals go in the batch review.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 13,
          at: '',
          raised: 'Four DP3 proposals filed on 15 Dec, one of which overlaps a DP20 proposal.',
          response: 'Suggested: review the four together and merge the overlap into one option for both chapters.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 14,
          at: '',
          raised: 'Communities as first-class objects: two proposals in DP8 and one in DP20.',
          response: 'Suggested: one conflict option across both chapters, worded so a community owns its own data and how it is updated.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 15,
          at: '',
          raised: 'DP22 has 13 substantive proposals pending, more than any other chapter.',
          response: 'Suggested: its own reviewer in the section split (item 3).',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 16,
          at: '',
          raised: 'A DP15 proposal contradicts a rule that DP15 itself sets.',
          response: 'Suggested: decline it, or ask the author to reword it to fit the rule.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 17,
          at: '',
          raised: 'A DP17 proposal changes "must" to "MUST".',
          response: 'Suggested: approve it only if DP17 uses requirement keywords elsewhere; otherwise decline it.',
          status: 'to_decide',
          statusDate: HELD,
        },
      ],
    },
    {
      id: 'front-matter',
      title: 'Front matter and other chapters',
      intro: 'The front matter the call looked at, and smaller items in other chapters, added after the call.',
      items: [
        {
          n: 18,
          at: '',
          raised: 'The front matter review page: Contents and Acknowledgements, with their pending proposals.',
          response: 'Live before the call and shared in the invite.',
          status: 'built',
          statusDate: HELD,
          links: [STEERING_PAGE],
        },
        {
          n: 19,
          at: '',
          raised: 'A correction to a contributor\'s name in the Acknowledgements was accepted on 24 Nov but has not been applied.',
          response: 'Apply it before the freeze.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 20,
          at: '',
          raised: 'A possible Contributors line crediting the First Call for Input (2024) and DP4.',
          response: 'A council decision: include it, or leave the credit to the chapters.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 21,
          at: '',
          raised: 'The Rights chapter has 15 pending: 7 copyedits from a steering member, 6 drafted for Daveed (one removes the note that a steering group is still to come, since the interim council was seated on 16 Nov), and 2 from another contributor.',
          response: 'Suggested: approve the copyedits and the note removal; review the other 8 one by one.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 22,
          at: '',
          raised: 'The Meta-Layer document has one pending change: the reference to Charter Article VI, decided on 6 Dec.',
          response: 'Apply it, since it was already decided.',
          status: 'planned',
          statusDate: HELD,
        },
        {
          n: 23,
          at: '',
          raised: 'Five edits promised to a section author of the applications chapter (section 5) are drafted but not applied.',
          response: 'Apply them before the freeze, once the chapter\'s current home in Gov Hub is confirmed.',
          status: 'planned',
          statusDate: HELD,
        },
      ],
    },
    {
      id: 'council',
      title: 'Open questions for the council',
      intro: 'Raised in the call and left open.',
      items: [
        {
          n: 24,
          at: '',
          raised: 'Is the council advisory, or does it decide?',
          response: 'Open. A ballot question at a Monday session could settle it.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 25,
          at: '',
          raised: 'Should the work sit in a for-profit or a nonprofit?',
          response: 'Open.',
          status: 'to_decide',
          statusDate: HELD,
        },
        {
          n: 26,
          at: '',
          raised: 'When does Version 1.1 freeze?',
          response: 'Not set in the call. Suggested: set it once the section split (item 3) is out, so each reviewer knows their deadline.',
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
        text: 'Check who has time and divide the Version 1.1 work into sections.',
        owner: 'Daveed Benjamin',
        status: 'open',
      },
      {
        text: 'Write proposal options for the roughly 20 conflicted items.',
        owner: 'Daveed Benjamin',
        status: 'open',
        note: 'Candidates are items 8, 11 to 14, 16, 17 and 27 on this pad.',
      },
      {
        text: 'Send the Overweb Instagram account details again.',
        owner: 'Daveed Benjamin',
        status: 'open',
      },
      {
        text: 'Send the draft Coordination Summit materials.',
        owner: 'Daveed Benjamin',
        status: 'open',
        note: 'Tracked on the UCF pad.',
        links: [UCF_PAD],
      },
    ],
  },
  nextSteps: [
    'Daveed sends the section split and the conflict options to the committee.',
    'The committee approves the glossary batch chapter by chapter, holding back items 7 and 8.',
    'Apply what is already agreed: the two DP1 redrafts, the Acknowledgements correction, the Charter reference and the applications chapter edits.',
    'Set the freeze date.',
    'Ask both council members whether they agree to be named, so this pad can be public.',
  ],
  inviteSummary:
    'The interim council met as the Version 1.1 steering committee: the scope of the release, how the work gets split, and every item still open before the freeze, with a suggested way to settle each.',
  chatStarters: [
    'What is still open before the Version 1.1 freeze?',
    'Which glossary proposals are not ready for a batch approval?',
    'Which conflicts need options, and what are the options?',
  ],
};
