import type { Metadata } from 'next';
import Link from 'next/link';
import ProposeForNextSession from '@/components/sessions/ProposeForNextSession';

/**
 * Canonical landing page for Metaweb Inquiry 001, "Superintelligently Wrong" (owner, 1 Dec 2026).
 * Every article, video and session for the inquiry links here. Built to the Metaweb Inquiry Playbook v1.0, section 5.3.
 */

const PATH = '/inquiries/superintelligently-wrong';
/** Article 1 on Gometa (Wed 2 Dec 2026, 7 AM PT). */
const ARTICLE_1_URL = 'https://gometa.substack.com/p/superintelligently-wrong';
/** Article 2 on Gometa, the practical continuation (published Wed 9 Dec 2026). */
const ARTICLE_2_URL = 'https://gometa.substack.com/p/where-are-all-the-digital-knowledge';
/** The Nov 30 session, where the seven-month question was first put to the community. */
const FIRST_SESSION_PATH = '/events/listening-2026-11-30';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Superintelligently Wrong | A Metaweb Inquiry',
  description:
    'An open inquiry: if superintelligence recognizes that the architecture of human knowledge is broken, will it repair it for humanity, or overcome it only for itself?',
};

const QUESTIONS: { label: string; text: string }[] = [
  {
    label: 'Readiness',
    text: 'If superintelligence arrives in seven months, what could humanity do in those seven months to become collectively wiser?',
  },
  {
    label: 'Inheritance',
    text: 'If the architecture of knowledge has inhibited humanity’s collective wisdom, what reason do we have to assume superintelligence will overcome its limitations?',
  },
  {
    label: 'Agency',
    text: 'If superintelligence can overcome those limitations for itself, what reason do we have to believe it will overcome them for us?',
  },
];

/** Raised at the 30 November session and carried into the inquiry as open questions. */
const OPEN_QUESTIONS: string[] = [
  'Who defines “superintelligence” and “intelligence”, and does the term help or muddy the conversation?',
  'Who steers AI, and whose values count: governments and companies only, or educators, civil society and young people too?',
  'What should protecting the systems that sustain us (water, finance, food) look like in the seven-month window?',
  'What human-driven, collective measures of success could replace speed and money?',
  'How do we bring in people who are scared of AI or offline, without making the conversation threatening?',
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="border-b border-slate-800 pb-2 text-2xl font-bold text-white">{title}</h2>
      <div className="mt-5 space-y-4 text-lg leading-relaxed text-slate-300">{children}</div>
    </section>
  );
}

const linkClass = 'text-cyan-300 hover:text-cyan-200';

export default function SuperintelligentlyWrongInquiryPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <header className="border-b border-slate-800 pb-10">
        <p className="text-sm font-medium uppercase tracking-[0.15em] text-cyan-400">Metaweb Inquiry 001 · Open</p>
        <h1 className="mt-3 text-4xl font-bold text-white sm:text-5xl">Superintelligently Wrong</h1>
        <p className="mt-4 text-sm text-slate-400">Last reviewed 9 December 2026</p>
        <div className="mt-8 space-y-4 text-lg leading-relaxed text-slate-300">
          <p>
            We are building extraordinary artificial intelligence. But we have yet to build a comparable capacity to
            construct shared knowledge across the web. A claim lives on one page, the evidence on another, the rebuttal in
            a thread nobody links to, and the correction never reaches the original. What happens when a mind far more
            capable than ours inherits that environment?
          </p>
          <p>
            We are investigating one question: if superintelligence recognizes that the architecture of human knowledge is
            broken, will it repair it for humanity, or simply overcome it for itself? Our first exploration is in{' '}
            <a href={ARTICLE_1_URL} className={linkClass}>
              <em>Superintelligently Wrong</em>
            </a>{' '}
            (the problem) and{' '}
            <a href={ARTICLE_2_URL} className={linkClass}>
              <em>Where Are All the Digital Knowledge Builders?</em>
            </a>{' '}
            (part two: who already does this work, and a small experiment to test what would help). These are starting
            points, and we invite you to challenge them.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href="#join"
            className="rounded-lg bg-cyan-500 px-5 py-3 font-semibold text-slate-950 no-underline hover:bg-cyan-400"
          >
            Join the inquiry
          </a>
          <a
            href={ARTICLE_1_URL}
            className="rounded-lg border border-slate-700 px-5 py-3 text-slate-200 no-underline hover:border-cyan-700"
          >
            Read the problem article
          </a>
        </div>
      </header>

      <div className="mt-12 space-y-14">
        <Section id="questions" title="The three questions">
          <ul className="space-y-4">
            {QUESTIONS.map((q) => (
              <li key={q.label}>
                <strong className="text-white">{q.label}:</strong> {q.text}
              </li>
            ))}
          </ul>
        </Section>

        <Section id="join" title="Join the inquiry">
          <p>
            Read the articles, contribute a source or an objection, answer the seven-month question, or join a live
            conversation at a weekly listening session (dates are on the{' '}
            <Link href="/events" className={linkClass}>
              Events
            </Link>{' '}
            page). You can also simply follow along. Contributions that
            genuinely advance understanding, including evidence that we are wrong, can be recognized with a Pearl.
          </p>
          <p>
            Label what you offer as evidence, inference, values or speculation. We are capturing disagreement, not forcing
            consensus.
          </p>
        </Section>

        <ProposeForNextSession pagePath={PATH} />

        <Section id="open-questions" title="Open questions so far">
          <p>
            The seven-month question was first put to the community on{' '}
            <Link href={FIRST_SESSION_PATH} className={linkClass}>
              30 November
            </Link>
            . These threads came out of it and are still open:
          </p>
          <ul className="list-disc space-y-2 pl-6">
            {OPEN_QUESTIONS.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </Section>

        <Section id="how-it-works" title="How this inquiry works">
          <p>
            An inquiry is a continuing, contestable investigation, not a campaign for a predetermined answer. The articles
            are versioned starting points; corrections are recorded rather than quietly replaced. Votes on the open issues
            are signals of what participants think, not truth and not decisions. Anything that should become a decision
            goes to Gov Hub as a separate proposal, through the community’s review, council screening and vote.
          </p>
          <p>
            Recording happens only with consent, and you can take part under your name, a pseudonym, or not publicly at
            all. Stewarded by the Meta-Layer community; steward: Daveed Benjamin.
          </p>
        </Section>
      </div>
    </main>
  );
}
