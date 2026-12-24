/**
 * What each Desirable Property asks of a builder (shown on /builders).
 *
 * Every `asks` line is a plain-language summary of that chapter's own "Minimum DPn Alignment" section
 * (DP22: "Minimum Viable Civic Memory Layer"). It is a way in, not the wording that counts: the chapter is.
 * When a minimum alignment section changes in the book, change its line here.
 */
export type BuilderAsk = {
  dp: number;
  name: string;
  /** What the property asks of a system, in one or two sentences. */
  asks: string;
  /** A first piece of work that moves a product toward it. */
  first: string;
};

export type BuilderGroup = { key: string; title: string; question: string; items: BuilderAsk[] };

/** The grouping is ours, to help a builder find a way in. The book numbers the properties and does not group them. */
export const BUILDER_GROUPS: readonly BuilderGroup[] = [
  {
    key: 'who',
    title: 'Who is acting, and can you prove it?',
    question: 'Identity, names and evidence',
    items: [
      {
        dp: 1,
        name: 'Federated Authentication & Accountability',
        asks: 'Tie every meaningful action to an identity that lasts, show whether a person or an AI took it, and give people a way to appeal.',
        first: 'Mark human, AI and mixed accounts differently wherever they appear.',
      },
      {
        dp: 5,
        name: 'Decentralized Namespace',
        asks: 'Let names resolve through more than one source, show whether a name is verified or disputed, and keep a history of who controlled it.',
        first: 'Warn people when a new name looks like an existing one.',
      },
      {
        dp: 15,
        name: 'Security and Provenance',
        asks: 'Sign what matters, check it when it is used and not only when it is made, and let anyone verify a claim without being an expert.',
        first: 'Show where a piece of content came from, and say so when you don’t know.',
      },
    ],
  },
  {
    key: 'person',
    title: 'Is the person in control?',
    question: 'Choice, data, language and access',
    items: [
      {
        dp: 2,
        name: 'Participant Agency and Empowerment',
        asks: 'Give people controls that change what the system does, let them see and revoke anything acting for them, and let them leave with their data.',
        first: 'List every agent and integration a person has switched on, each with an off switch.',
      },
      {
        dp: 4,
        name: 'Data Sovereignty and Privacy',
        asks: 'State a purpose for all data you collect and hold to it, make permissions travel with the data, and prove that a deletion reached your partners.',
        first: 'Write down the purpose and the end date of each kind of data you keep.',
      },
      {
        dp: 21,
        name: 'Multi-modal',
        asks: 'Keep meaning, consent and trust signals intact across text, voice, image and immersive forms, and say when one of them can’t carry the whole thing.',
        first: 'Meet the accessibility floor: captions, text alternatives, keyboard access and adjustable timing.',
      },
      {
        dp: 23,
        name: 'Universal Participation & Linguistic Interoperability',
        asks: 'Keep people’s original words, label machine translation as machine translation, and let people correct it.',
        first: 'Store the original beside every translation, one click away.',
      },
    ],
  },
  {
    key: 'ai',
    title: 'Is AI kept in bounds?',
    question: 'Disclosure, rules and limits',
    items: [
      {
        dp: 11,
        name: 'Safe and Ethical AI',
        asks: 'Say when AI is involved and what it can do, name who answers for it, and bring in a human when the stakes are high.',
        first: 'Put a visible label on AI output, with the name of whoever is responsible.',
      },
      {
        dp: 12,
        name: 'Community-based AI Governance',
        asks: 'Let communities set the rules AI follows, enforce those rules while it runs, and leave a record people can appeal.',
        first: 'Show people which rules are in force for the AI in the space they are in.',
      },
      {
        dp: 13,
        name: 'AI Containment',
        asks: 'Limit an agent’s tools, time, budget and network access, ask a human before risky actions, and keep a kill switch within reach.',
        first: 'Deny an agent everything by default, then allow tools one at a time.',
      },
    ],
  },
  {
    key: 'community',
    title: 'Can communities run themselves?',
    question: 'Rules, reputation and ownership',
    items: [
      {
        dp: 3,
        name: 'Adaptive Governance Supporting an Exponentially Growing Community',
        asks: 'Say who decides what, connect decisions to what the system does, and make emergency powers end by themselves.',
        first: 'Keep a public history of rule changes, with the reason for each.',
      },
      {
        dp: 8,
        name: 'Collaborative Environment and Meta-Communities',
        asks: 'Apply a community’s rules where people meet, before something spreads, and carry roles and reputation from page to page.',
        first: 'Show people when they enter or leave a space with its own rules.',
      },
      {
        dp: 18,
        name: 'Feedback Loops and Reputation',
        asks: 'Show people what happened to their feedback, keep reputation tied to a context, and let it fade, be disputed and be repaired.',
        first: 'Give every piece of feedback a status its author can see.',
      },
      {
        dp: 20,
        name: 'Community Ownership',
        asks: 'If you say a community owns something, give it real decisions, a view of the money, and a way to leave and take its work along.',
        first: 'Publish one kind of decision that members make, and the record of how they made it.',
      },
    ],
  },
  {
    key: 'upkeep',
    title: 'Is it paid for honestly?',
    question: 'Prices, rewards, plans and funding',
    items: [
      {
        dp: 6,
        name: 'Commerce',
        asks: 'Show the full price and every fee before someone commits, make cancelling as easy as signing up, and give a receipt that can be checked.',
        first: 'Itemize every fee on the screen before payment.',
      },
      {
        dp: 9,
        name: 'Developer and Community Incentives',
        asks: 'Publish how rewards are worked out, keep a record of each one, and give people a way to question a result.',
        first: 'Write the one-page rules the chapter describes for small programs: goals, judging, amounts, timing and funding.',
      },
      {
        dp: 16,
        name: 'Roadmap and Milestones',
        asks: 'Say what counts as done, separate a demo from something people can rely on, and record every change to a date.',
        first: 'Publish a roadmap with a dated changelog.',
      },
      {
        dp: 17,
        name: 'Financial Sustainability',
        asks: 'Say where the money comes from and how it shapes what the system does, and protect a budget for upkeep, security and governance.',
        first: 'Mark each roadmap item as funded, partly funded or not funded.',
      },
    ],
  },
  {
    key: 'shared',
    title: 'Does it work with everyone else?',
    question: 'Trust signals, portability, learning and memory',
    items: [
      {
        dp: 7,
        name: 'Simplicity and Interoperability',
        asks: 'Let people move their things in and out with structure and consent intact, and tell them what is lost on the way.',
        first: 'Add a “what did not come across” note to every import and export.',
      },
      {
        dp: 10,
        name: 'Education',
        asks: 'Explain in plain language what the system does and what the risks are, before asking someone to do anything that matters.',
        first: 'Add a short glossary, opened from the words themselves.',
      },
      {
        dp: 14,
        name: 'Trust and Transparency',
        asks: 'Back every explanation and trust signal with evidence people can open, challenge and see the history of.',
        first: 'Link each badge or score to the evidence behind it.',
      },
      {
        dp: 19,
        name: 'Amplifying Presence and Community Engagement',
        asks: 'Say plainly what exists and what is only planned, correct mistakes where people saw them, and ask before you feature someone.',
        first: 'Label each public claim as concept, prototype, pilot or live, with a date.',
      },
      {
        dp: 22,
        name: 'Civic Memory & Epistemic Continuity',
        asks: 'Keep sources, revisions and disagreement attached to shared knowledge, so people can later see how a conclusion was reached.',
        first: 'Keep links to the sources inside every AI summary.',
      },
      {
        dp: 24,
        name: 'Cross-Layer Resilience and Compromise Containment',
        asks: 'Assume the page or another layer may be hostile: keep credentials away from it, share the screen with other layers, and stop safely when a check fails.',
        first: 'Write down what your product trusts, and what happens if that trust is broken.',
      },
    ],
  },
];

/** "If you are building…, start with…". A suggestion for a first read, not a list of what applies. */
export const BUILDER_STARTS: ReadonlyArray<{ building: string; dps: number[]; why: string }> = [
  { building: 'Something people sign in to', dps: [2, 4], why: 'control over what acts for them, and over their data' },
  { building: 'An AI agent or assistant', dps: [11, 13], why: 'saying what it is, and limiting what it can do' },
  { building: 'A community or social space', dps: [8, 3], why: 'rules people can see, and a say in changing them' },
  { building: 'Something that shows facts, news or scores', dps: [14, 15], why: 'evidence behind each claim, and where it came from' },
  { building: 'A shop, a market or a rewards program', dps: [6, 9], why: 'honest prices, and rewards people can check' },
  { building: 'An overlay or a browser extension', dps: [24, 7], why: 'staying safe on any page, and working with other layers' },
];

/** Submissions to the two Calls for Input that address each property directly (src/data/allstructured.json). */
export const MOST_RAISED: ReadonlyArray<{ dp: number; name: string; count: number }> = [
  { dp: 14, name: 'Trust and Transparency', count: 36 },
  { dp: 2, name: 'Participant Agency and Empowerment', count: 29 },
  { dp: 4, name: 'Data Sovereignty and Privacy', count: 29 },
  { dp: 7, name: 'Simplicity and Interoperability', count: 26 },
  { dp: 8, name: 'Collaborative Environment and Meta-Communities', count: 23 },
  { dp: 11, name: 'Safe and Ethical AI', count: 23 },
];
export const SUBMISSIONS_ON_FILE = 47;

/** The working requirements at theoverweb.org/reqs, read on 23 December 2026. */
export const WORKING_REQUIREMENTS = { count: 150, must: 293, asOf: '23 December 2026' } as const;

export const REQS_HREF = 'https://theoverweb.org/reqs/';
export const ADRS_HREF = 'https://theoverweb.org/adrs/';
export const reqHref = (dp: number) => `https://theoverweb.org/reqs/dp${dp}/`;
export const OVERWEB_DEVELOPERS_HREF = 'https://app.canopi.live/c/overweb-developers/join';
export const CANOPI_SDK_HREF = 'https://github.com/Bridgit-DAO/canopi-sdk';

/** The Overweb repo's public address. Null until it is public: the page then says it is coming and links nothing. */
export const OVERWEB_REPO_HREF: string | null = null;
