/**
 * Record for DP Listening Experiment 2/4 (Zoom, Monday 30 November 2026, 10:00–11:30 a.m. PT), meeting
 * "Superintelligence, Version 1.1 and the book club". Durable page: /events/listening-2026-11-30.
 *
 * Sources: the meeting recording (87 minutes, starting at about 10:04 a.m. PT), transcribed word by word by speech
 * recognition, and the Zoom chat. Deepi, the meeting assistant, was not in this meeting, so speakers come from the
 * recording itself: a turn is attributed only when the host or another participant names the speaker, the speaker
 * introduces themselves, or the chat shows the same point under their name; otherwise "Speaker unclear".
 * Personal check-ins, contact details shared in the chat and a few asides are left out.
 * Not for search engines: whether meeting transcripts are public is not yet a settled policy.
 */
import type { MetaGovSection, MetaGovTurn } from '@/lib/meta-governance-2026-11-16-event';

export type ListeningTurn = MetaGovTurn;
export type ListeningSection = MetaGovSection;

export const LISTENING_1130_EVENT_PATH = '/events/listening-2026-11-30';
export const LISTENING_1130_DATE_LABEL = 'Monday 30 November 2026';
export const LISTENING_1130_TIME_LABEL = '10:00–11:30 a.m. Pacific Time';
export const LISTENING_1130_LUMA_URL = 'https://luma.com/gra1xda9';

/** Summary drafted by Claude from the transcript. Timestamps link into the transcript. */
export const LISTENING_1130_SUMMARY: readonly string[] = [
  'Opening statement, “Super-intelligently wrong” (00:00:52 to 00:05:11): the host said the web publishes information but builds little shared knowledge across it; a hyperlink does not say whether one claim supports, contradicts or supersedes another. If superintelligence arrived in seven months, what kind of knowledge environment would it inherit, and what could humanity build, learn, protect or change in those months to become collectively wiser? The host called it one major inquiry, opened, not settled.',
  'Reflections (00:06:19 to 00:15:32): protect the systems that sustain us, such as water, finance and food (speaker unclear, 00:06:19); lead it like a parent towards a co-intelligent partnership (Laura Del Campo, 00:07:39); invest first in human-to-human understanding and the social side (Phahsa, 00:08:53); who is AI aligning with, and who steers it? (the host, 00:10:54 and 00:11:57); calling artificial intelligence “superintelligence” muddies the conversation (speaker unclear, 00:12:43); whose values? Steering should include educators, civil society and young people, not only governments and companies (Renad Baomar, 00:13:57).',
  'More reflections (00:15:42 to 00:38:06): Lord M.E.G.A Zion asked who defines superintelligence, spoke of living ledgers rather than fixed white papers, of proximity and accountability for AI companies in their own neighbourhoods, and of one agreed AI playground for this community (00:18:25, 00:31:17, 00:34:20). Allison Gustavson asked for inclusive, non-threatening pockets that bring in people who are scared or offline (00:22:26). Phahsa asked for new, human-driven measures of success instead of speed and money (00:25:05); the host added that success must be collective (00:27:19). Rick Botelho said it comes down to definitions, and that we need community practice (sangha) and a collective change of mind (00:28:03, 00:28:50). In the chat, Laura Del Campo wrote that financial ROI cannot be the only measure; societal ROI is crucial.',
  'Results of the 23 November ballot (00:39:01 to 00:43:20): 6 people voted; the close was extended after the vote store was down for about an hour, and the results were published at 7:45 a.m. Quorum: 25% of the voting body won, 19 votes from the next ballot on. Passed: an option needs a second before it goes into the draft ballot; plain English first; an optional 30-second check-in; one major inquiry per session; Deepi raises its hand; opt-in text reminders; transcripts published and kept. The book club reads chapters the group picks. The host asked everyone to vote and to bring others (00:39:01).',
  'The process for this session (00:43:20): Claude drafts the summary and ballot, there is a 48-hour review, the interim council screens it, then the community votes for 72 hours. A yes-or-no question with at least 50% and under 60% stays open for review, as do ties and questions on a ballot without quorum (00:41:58).',
  'Version 1.1 (00:43:20 to 00:48:54): the host proposed freezing Version 1.1 on 14 December and publishing it by 31 December (online, PDF and a print-on-demand paperback, on sale), with an ISBN, and entering it for the 2027 Nautilus Book Awards, which need a 2026 publication date. The host showed two categories: Global Transformation and Emerging Futures, and Community Building and Belonging (00:44:13). Of the 40 open proposals, co-editors can decide now; anything left by 15 December goes to the council; what misses the freeze goes to Version 1.2 (00:46:40). Phahsa said the nonprofit Phahsa works with could help with fees (00:48:54).',
  'Where revenue from the book should go (00:46:40 to 00:55:30): the host proposed the Meta-Layer Initiative, managed by the council, to pay or reimburse costs such as ISBNs and award entries (00:49:10). Lord M.E.G.A Zion proposed investing in outreach, with incentives for people who bring others in (00:49:46); the host seconded it (00:51:18). The host asked for a second to the host’s own option and a participant the recording does not identify said “Yeah, of course” (00:51:32). The host said the two can go together (00:51:34). A participant the recording does not identify suggested a small portion as thanks to people who give a lot of time (00:53:53); the host liked it (00:55:30) and added that revenue from a second edition of The Metaweb could go into the same pot.',
  'Promotion (00:52:01 to 00:53:53): Renad Baomar proposed side events in participants’ communities around the launch, for example with Brave Voices, and book ambassadors who share the book and publish educational content, and asked for a second (00:52:01, 00:53:27). A participant the recording does not identify backed it (00:53:53). The host added that referrals could be tracked and rewarded (00:52:36). In the chat Micah Nyatindo offered explainers or whiteboard animations for younger readers.',
  'Rick Botelho proposed a membership community of practice around the book (a small monthly amount, a chapter a week, small groups) rather than relying on sales (00:56:20); the host said it goes to next week as a new proposal (00:58:14). The host proposed a chapter of cross-DP use cases and pilot demonstrations for next week’s vote (00:59:09); a participant who mentioned their DP12 insertion on community governance said it fits (00:58:41, 00:59:51).',
  'Book club on the front matter (00:59:52 to 01:06:49): Leandra Preston loved the Introduction and Vint Cerf’s pre-internet perspective (01:01:46). The host was struck that for ten years the web’s builders imagined only text, so it is no surprise they did not foresee misinformation and scams (01:02:56). A participant the recording does not identify said the front matter grounds the project in its history and named trust as the precondition for all other freedoms (01:04:04).',
  'A Rights chapter (01:06:49 to 01:11:12): the host said the rights in The Metaweb’s digital bill of rights (privacy, transparency, data sovereignty, cognitive freedom and others) are implicit in the DPs but never discussed, and proposed a Rights chapter mapping rights to DPs, then to requirements, architectural decision records and code, with the community in the loop. One participant answered “I think so” (01:10:27). The host said Claude has drafted it, it goes on the ballot, and next week’s book club reads it (01:10:28, 01:26:41).',
  'From book club to a global learning community (01:11:28 to 01:16:23): Renad Baomar proposed a permanent online reading and learning community across countries, with reflections, shared publications and side events, starting as a pilot (01:11:28). Allison Gustavson is interested (01:15:07). The host said it goes on the ballot as something to explore; Renad Baomar will write a first step, and Allison Gustavson and the host will review it (01:15:11).',
  'Early Warning on the Meta-Layer (01:19:19 to 01:26:39): Micah Nyatindo showed a prototype that brings emergency alerts where people already are, with source, location, time and verification on each alert, a Canopi sidebar tab for Kenya and the US, maps and a Mark Safe button. Every alert is simulated and nothing is connected to a live source, so it must not be relied on. Micah Nyatindo asked what makes an alert trustworthy, which sources to connect first, for introductions to weather or disaster agencies, and proposed a small pilot with one live public source per country (01:24:19). The host will share the early warning pad (01:26:41).',
];

/** Decisions taken in the room (not by ballot). */
export const LISTENING_1130_DECIDED: readonly string[] = [
  'Next week’s book club reads the draft Rights chapter. Announced by the host (01:10:28) and confirmed at the close (01:26:41); one participant answered “I think so” (01:10:27) and no one objected. No second is recorded.',
];

/** Follow-ups named in the meeting. */
export const LISTENING_1130_FOLLOW_UPS: readonly string[] = [
  'Daveed Benjamin: email the co-editors asking them to act on their open proposals before the 14 December freeze, if the freeze goes ahead (00:46:40).',
  'Renad Baomar: write the first step for the global learning community; Allison Gustavson and Daveed Benjamin review it, so it can go on a later ballot (01:15:11).',
  'Daveed Benjamin and Lord M.E.G.A Zion: talk this week about how the community’s projects link up (00:21:12).',
  'Daveed Benjamin: share the early warning pad with the group (01:26:41); Micah Nyatindo: share the slides (01:21:56).',
  'Anyone who does not want their video in a compilation of this discussion: say so in the chat or the session chat (00:38:06). No one did in the Zoom chat.',
  'Anyone who wants text reminders when the vote opens, or to join the WhatsApp group: tell the host (01:16:48).',
  'Phahsa: the nonprofit Phahsa works with offered to help with fees such as the ISBN and award entry (00:48:54).',
  'Everyone: read the draft Rights chapter (on Gov Hub as ML-Draft-058, linked in the Book club section below), and the Foreword if you have not yet, before next week (01:10:28).',
];

/** Who spoke, in order of first contribution. */
export const LISTENING_1130_SPEAKERS: readonly string[] = [
  'Daveed Benjamin (host)',
  'Laura Del Campo',
  'Phahsa',
  'Renad Baomar',
  'Lord M.E.G.A Zion (Zoom name)',
  'Allison Gustavson',
  'Rick Botelho',
  'Leandra Preston',
  'Micah Nyatindo',
  'participants the recording does not identify (marked “Speaker unclear”)',
];

/** Titles of the draft ballot questions (the "Decisions coming up" list). */
export const LISTENING_1130_DECISIONS: readonly string[] = [
  'Should Version 1.1 be frozen on 14 December, published by 31 December and entered for the Nautilus Book Awards?',
  'Should revenue from the book go to the Meta-Layer Initiative, managed by the council?',
  'Should part of any revenue from the book go to outreach?',
  'Should part of any revenue go to thanking people who give a lot of time?',
  'Should the book have ambassadors and community side events around its launch?',
  'Should we explore a membership community of practice around the book?',
  'Should we explore turning the book club into a global learning community?',
  'Should Version 1.1 add a Rights chapter?',
  'Should the book add a chapter of cross-DP use cases?',
];

/** Questions raised and not resolved, with who raised them. */
export const LISTENING_1130_OPEN_QUESTIONS: readonly string[] = [
  'If superintelligence arrived in seven months, what could humanity build, learn, protect or change to become collectively wiser? Raised by Daveed Benjamin as this session’s major inquiry (00:05:11); opened, not settled.',
  'Who is AI aligning with, whose values, and who steers it? Raised by Daveed Benjamin (00:10:54, 00:11:57) and Renad Baomar (00:13:57).',
  'Who defines “superintelligence” and “intelligence”? Raised by Lord M.E.G.A Zion (00:18:25), Phahsa (00:25:05) and Rick Botelho (00:28:03).',
  'What would collective, human-driven measures of success look like? Raised by Phahsa (00:25:05) and Daveed Benjamin (00:27:19).',
  'How do we bring in people who are scared of AI, or rarely online? Raised by Allison Gustavson (00:22:26).',
  'Can voters get a confirmation of their vote, or a list of votes? Asked by Lord M.E.G.A Zion in the Zoom chat during the results; not answered in the meeting.',
  'Who reviews which open proposals before a 14 December freeze, and which Nautilus categories should the book enter? Raised by Daveed Benjamin (00:46:40); the agenda lists different categories from the ones shown in the meeting.',
  'Early warning: what makes an alert trustworthy, what do people need to see before acting, and which live sources should be connected first? Raised by Micah Nyatindo (01:24:19).',
  'On the agenda, not reached: the co-editor agreement, the vetting questionnaire and how council elections run.',
  'Proposed on the site, not reached: none. No participant proposals were posted for this session.',
];
