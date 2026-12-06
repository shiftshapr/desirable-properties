import type { HistoryEntry } from '@/lib/ballots/ballot-history-core';
import type { QuestionResult } from '@/lib/ballots/ballot-core';

/**
 * The current rules of the listening series, derived from the published ballot results (owner, 3 Dec 2026: "a view
 * that shows the current rules for the series based on the votes"). Used by /rules and by "Still to be decided by the
 * community" on every session page, so a rule leaves the unresolved list as soon as a ballot that adopts it is
 * published.
 *
 * How a rule is read:
 * - Each topic lists the ballot questions that decide it ({ slug, key }). A question decides only when its published
 *   outcome is a winner, passed or not passed. Ties, "kept open for review" and "below quorum" decide nothing.
 * - When several ballots decide the same thing, the latest meeting wins (quorum: the 16 Nov ballot tied, the 23 Nov
 *   ballot chose 25% of the voting body).
 * - `stillOpen` names the part of a topic no ballot has decided yet; such a topic shows as partly decided.
 * - Any adopted question that no topic lists (a new ballot) still appears, under "Other decisions by ballot", so the
 *   page never misses a vote; a topic mapping can be added later for a better heading.
 *
 * Pure (type imports only), so scripts/series-rules.test.mjs can drive it.
 */

export type RuleSource = {
  slug: string;
  key: string;
  /** How the rule reads when a yes/no question passes; a choice question uses the winning option's label. */
  ifPassed?: string;
  /** How the rule reads when a yes/no question does not pass. */
  ifNotPassed?: string;
  /** Short label for this part of the topic ("Size of an elected council"). */
  part?: string;
};

export type RuleTopic = {
  id: string;
  title: string;
  /** What the topic covers, as the unresolved list has always described it. */
  question: string;
  sources: RuleSource[];
  /** The part of the topic no ballot has decided yet. */
  stillOpen?: string;
  /** Listed in "Still to be decided" while it is not fully decided. */
  governance?: boolean;
};

const S16 = 'meta-governance-2026-11-16';
const S23 = 'listening-2026-11-23';

export const RULE_TOPICS: readonly RuleTopic[] = [
  {
    id: 'who-can-vote',
    title: 'Who can vote',
    question: 'Voting eligibility, and how it is checked.',
    sources: [],
    stillOpen:
      'No ballot has decided eligibility yet. Today anyone signed in on the site can vote once per ballot; for the quorum, the voting body is counted as the people the session emails go to (the host’s reading, not a vote).',
    governance: true,
  },
  {
    id: 'quorum',
    title: 'Quorum',
    question: 'Whether a minimum turnout applies, and how much.',
    sources: [
      { slug: S16, key: 'q5', part: 'Quorum during the pilot' },
      { slug: S23, key: 'q1', part: 'Quorum during the pilot' },
    ],
    governance: true,
  },
  {
    id: 'thresholds',
    title: 'Thresholds and voting method',
    question: 'What share of votes passes a ballot item, and how votes are cast.',
    sources: [{ slug: S16, key: 'q4', part: 'Approval rule' }],
    governance: true,
  },
  {
    id: 'council',
    title: 'Council',
    question: 'Its remit, its membership and how it is chosen, and the threshold it uses for screening.',
    sources: [
      { slug: S16, key: 'q9', part: 'Remit', ifPassed: 'An elected council screens ballots for readiness; it does not decide them.', ifNotPassed: 'No elected council screens ballots.' },
      {
        slug: S16,
        key: 'q10',
        part: 'Interim council',
        ifPassed: 'Daveed Benjamin, Leandra Preston, Michelle Thuo, Phahsa and Renad Baomar serve until a council is elected, and prepare the elections.',
      },
      { slug: S16, key: 'q11', part: 'Size of an elected council' },
      { slug: S16, key: 'q12', part: 'Scope of an elected council' },
      { slug: S16, key: 'q13', part: 'Screening criteria', ifPassed: 'Screening uses published criteria, with written reasons for every item held back.' },
    ],
    stillOpen:
      'How the council is elected. The screening threshold in use (a question goes to the ballot unless a council member objects, with a reason) is the host’s rule for the pilot, not yet voted on.',
    governance: true,
  },
  {
    id: 'transcripts',
    title: 'Transcript access',
    question: 'Who can read meeting transcripts, how long they are kept, and whether they are public.',
    sources: [{ slug: S23, key: 'q8', part: 'Transcripts', ifPassed: 'Session transcripts are published on the session page and kept.', ifNotPassed: 'Session transcripts are not published on the session page.' }],
    governance: true,
  },
  {
    id: 'attend',
    title: 'Who can attend and contribute',
    question: 'Including whether anonymous contributions are allowed.',
    sources: [],
    governance: true,
  },
  {
    id: 'verification-changes',
    title: 'Changes during verification',
    question: 'What happens when a correction would change a ballot item substantially.',
    sources: [],
    governance: true,
  },
  {
    id: 'scope',
    title: 'Scope',
    question: 'Desirable Properties only, or the wider Meta-Layer and Overweb.',
    sources: [{ slug: S16, key: 'q12', part: 'Scope of an elected council' }],
    stillOpen: 'The vote set the council’s scope; the scope of the series itself has not been voted on.',
    governance: true,
  },
  {
    id: 'live-processing',
    title: 'Live processing limits',
    question: 'Budget and limits for live transcription and AI processing.',
    sources: [],
    governance: true,
  },
  {
    id: 'pilot',
    title: 'The weekly cycle',
    question: 'How the listen, draft, verify, screen and vote cycle runs.',
    sources: [
      { slug: S16, key: 'q1', part: 'Pilot', ifPassed: 'The weekly listen, draft, verify, screen and vote cycle runs as a four-session pilot, evaluated afterward.' },
      { slug: S16, key: 'q2', part: 'Correction window' },
      { slug: S16, key: 'q3', part: 'Voting period' },
    ],
  },
  {
    id: 'draft-ballot',
    title: 'Writing the draft ballot',
    question: 'How options get onto the draft ballot.',
    sources: [
      { slug: S23, key: 'q2', part: 'Seconding', ifPassed: 'An option needs a second from another participant before it goes into the draft ballot.' },
      { slug: S23, key: 'q3', part: 'Plain English', ifPassed: 'Draft ballot options are written in plain English first, before formal wording.' },
    ],
  },
  {
    id: 'session-format',
    title: 'Session format',
    question: 'How each session runs.',
    sources: [
      { slug: S23, key: 'q4', part: 'Check-in', ifPassed: 'Each session opens with an optional 30-second check-in.' },
      { slug: S23, key: 'q5', part: 'One inquiry', ifPassed: 'Each session focuses on one major inquiry.' },
      { slug: S23, key: 'q6', part: 'Deepi', ifPassed: 'Deepi, the meeting assistant, raises its hand when it notices something to add.' },
      { slug: S23, key: 'q7', part: 'Text reminders', ifPassed: 'The Desirable Properties offer opt-in text reminders.' },
      { slug: S23, key: 'q9', part: 'Book club reading' },
    ],
  },
  {
    id: 'co-editors',
    title: 'Co-editors and chapter titles',
    question: 'How co-editors are chosen and approve changes.',
    sources: [
      { slug: S16, key: 'q6', part: 'Co-editor seats' },
      { slug: S16, key: 'q7', part: 'When a co-editor declines' },
      { slug: S16, key: 'q14', part: 'Co-editor agreement', ifPassed: 'New co-editors sign a co-editor agreement.' },
      { slug: S16, key: 'q15', part: 'Vetting new co-editors' },
      { slug: S16, key: 'q8', part: 'Chapter title changes' },
    ],
  },
];

export type AdoptedRule = {
  part: string;
  text: string;
  /** The ballot question it comes from. */
  slug: string;
  key: string;
  n: number;
  question: string;
  outcome: string;
  date: string;
  pagePath: string;
  meetingTitle: string;
  /** A later ballot decided the same part, so this one no longer applies. */
  superseded?: boolean;
};

export type TopicState = {
  topic: RuleTopic;
  status: 'decided' | 'partly' | 'open';
  rules: AdoptedRule[];
};

export type SeriesRules = {
  topics: TopicState[];
  /** Adopted questions that no topic lists. */
  other: AdoptedRule[];
  /** Ballots whose results were read (published), newest first. */
  ballots: { slug: string; date: string; meetingTitle: string; pagePath: string }[];
};

/** A published outcome that decides something, or null. */
export function adoptedText(q: QuestionResult, src?: RuleSource): { text: string; outcome: string } | null {
  const o = q.outcome;
  switch (o.result) {
    case 'winner':
      return { text: o.label, outcome: `chosen, ${votesFor(q, o.option)} of ${q.ballots}` };
    case 'passed':
      return { text: src?.ifPassed ?? `Yes: ${q.question}`, outcome: `passed, ${o.yes} Yes to ${o.no} No` };
    case 'not_passed':
      return { text: src?.ifNotPassed ?? `No: ${q.question}`, outcome: `not passed, ${o.yes} Yes to ${o.no} No` };
    case 'approval': {
      // Decides something once no option is kept open for review: the options that passed (possibly none).
      if (o.options.some((x) => x.result === 'open_for_review')) return null;
      const passed = o.options.filter((x) => x.result === 'passed');
      return {
        text: passed.length ? passed.map((x) => x.label).join('; ') : `None of the options: ${q.question}`,
        outcome: passed.length
          ? `passed, ${passed.map((x) => `${x.label} ${x.votes} of ${o.answered}`).join(', ')}`
          : `no option passed (${o.answered} voted)`,
      };
    }
    default:
      return null;
  }
}

function votesFor(q: QuestionResult, option: string): number {
  return q.options.find((x) => x.key === option)?.votes ?? 0;
}

export function seriesRules(history: readonly HistoryEntry[]): SeriesRules {
  const published = history.filter((e) => e.results);
  const byRef = new Map<string, { e: HistoryEntry; q: QuestionResult }>();
  for (const e of published) for (const q of e.results!.questions) byRef.set(`${e.slug}#${q.key}`, { e, q });

  const mapped = new Set<string>();
  const topics: TopicState[] = RULE_TOPICS.map((topic) => {
    const rules: AdoptedRule[] = [];
    for (const src of topic.sources) {
      const ref = `${src.slug}#${src.key}`;
      mapped.add(ref);
      const hit = byRef.get(ref);
      if (!hit) continue;
      const adopted = adoptedText(hit.q, src);
      if (!adopted) continue;
      rules.push(rule(hit.e, hit.q, adopted, src.part ?? hit.q.question));
    }
    // The latest meeting wins for each part.
    const latest = new Map<string, string>();
    for (const r of rules) if (!latest.has(r.part) || latest.get(r.part)! < r.date) latest.set(r.part, r.date);
    for (const r of rules) if (latest.get(r.part)! > r.date) r.superseded = true;
    const live = rules.filter((r) => !r.superseded);
    const status: TopicState['status'] = !live.length ? 'open' : topic.stillOpen ? 'partly' : 'decided';
    return { topic, status, rules };
  });

  const other: AdoptedRule[] = [];
  for (const e of published) {
    for (const q of e.results!.questions) {
      if (mapped.has(`${e.slug}#${q.key}`)) continue;
      const adopted = adoptedText(q);
      if (adopted) other.push(rule(e, q, adopted, q.question));
    }
  }

  return {
    topics,
    other,
    ballots: [...published]
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .map((e) => ({ slug: e.slug, date: e.date, meetingTitle: e.meetingTitle, pagePath: e.pagePath })),
  };
}

function rule(e: HistoryEntry, q: QuestionResult, adopted: { text: string; outcome: string }, part: string): AdoptedRule {
  return {
    part,
    text: adopted.text,
    slug: e.slug,
    key: q.key,
    n: q.n,
    question: q.question,
    outcome: adopted.outcome,
    date: e.date,
    pagePath: e.pagePath,
    meetingTitle: e.meetingTitle,
  };
}

/** "16 Nov" from YYYY-MM-DD. */
export function shortMeetingDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
