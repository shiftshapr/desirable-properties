import type { Metadata } from 'next';
import Link from 'next/link';
import InterestForm from '@/components/north-star/InterestForm';
import { NORTH_STAR_HREF, WORKFLOWS, type WorkflowKey } from '@/lib/north-star';
import { pageOpenGraph } from '@/lib/site-metadata';

const DESCRIPTION =
  'The workflows our community used to write The Layered Web, for groups that want to agree on what they stand for. See what they can be used for and tell us about your group.';

export const metadata: Metadata = {
  title: 'North Star: the Desirable Properties workflows for your group',
  description: DESCRIPTION,
  openGraph: pageOpenGraph({ title: 'North Star: find what your group stands for, together', description: DESCRIPTION, path: NORTH_STAR_HREF }),
};

const SECTION = 'scroll-mt-20 border-b border-slate-800';
const INNER = 'mx-auto max-w-6xl px-4 py-14 sm:px-6';
const LINK = 'text-cyan-300 hover:text-cyan-200';
const PRIMARY = 'inline-flex rounded-lg bg-cyan-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300';
const SECONDARY = 'inline-flex rounded-lg border border-slate-600 px-5 py-3 text-sm font-medium text-white hover:border-slate-400';

/** What each workflow does, and where to watch ours. Titles come from WORKFLOWS, which the form shares. */
const DETAILS: Record<WorkflowKey, { text: string; result: string; href: string; cta: string }> = {
  call: {
    text: 'You ask one question that people can answer from experience. AI reads every answer and helps write a first draft, and the originals stay on file so anyone can check it.',
    result: 'A first draft built from what people said',
    href: '/challenge',
    cta: 'See the question we asked',
  },
  proposals: {
    text: 'Anyone can suggest new wording for a passage. Named reviewers decide, and when they decline something they give a reason the author can read.',
    result: 'Better text, with a record of every decision',
    href: '/pads',
    cta: 'See our proposals',
  },
  weekly: {
    text: 'You meet and talk. A written record goes up for people to check, and a small council screens the questions before everyone votes. The results open the next meeting.',
    result: 'Decisions people can trace, week after week',
    href: '/this-week',
    cta: 'See this week’s cycle',
  },
  edition: {
    text: 'Proposals stop on a set date and a steering committee signs off. You publish a numbered version that credits the people behind it, then open the next one.',
    result: 'A document you can hand to anyone',
    href: '/v1-1',
    cta: 'See Version 1.1 of our book',
  },
};

const USES: Array<[string, string]> = [
  ['Write a constitution or charter', 'Who decides, how a rule changes, and what happens when people disagree.'],
  ['Set out desirable properties for your field', 'What must stay true about something you care about, whoever builds it. It could be a commons for democracy, or AI that is safe to live with.'],
  ['Gather what your community knows', 'The methods, mistakes and stories that would take a new member years to pick up.'],
  ['Agree on shared principles across organizations', 'A coalition or network can settle common ground without one member writing it for everyone.'],
  ['Shape a plan with the people it affects', 'A neighborhood, school or city can show what people asked for and what became of each idea.'],
  ['Keep a group deciding well', 'Use the weekly cycle alone, when you have no document to write but meetings keep ending without a decision.'],
];

const EVIDENCE: Array<[string, string]> = [
  ['24', 'desirable properties in the book'],
  ['87', 'people credited in Version 1.1'],
  ['1,013', 'proposals decided on the way to Version 1.1, and 615 adopted'],
  ['27', 'months from the first meeting to Version 1.1'],
];

const READY = [
  <>
    Our method is public. Read <Link href="/process" className={LINK}>how Version 1.0 was made</Link> and{' '}
    <Link href="/rules" className={LINK}>the rules our community voted for</Link>, and borrow what helps.
  </>,
  <>
    You can watch it run. <Link href="/this-week" className={LINK}>Our weekly cycle</Link> is open, and so are its{' '}
    <Link href="/ballots" className={LINK}>ballots and results</Link>.
  </>,
  <>We can talk with you about your group, which workflows fit, and what it would take to run them together.</>,
];

const NOT_YET = [
  'You can’t sign up and start on your own yet. The software was built for our community, and a group that joins now would be setting it up with us.',
  'No other group has run the full set of workflows yet. Early groups will help us find out what carries over and what has to change.',
  'We haven’t set a price or a start date. Your answers help us work out both.',
];

/** North Star: what the workflows are, what they can be used for, and a form to say you are interested (Daveed, 1 Jan 2027). */
export default function NorthStarPage() {
  return (
    <main>
      <section className="border-b border-cyan-400/30 bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950/50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">North Star · The Desirable Properties workflows</p>
          <h1 className="mt-3 max-w-4xl text-4xl font-bold leading-tight text-white sm:text-5xl">
            Find what your group stands for, and write it down together
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-relaxed text-slate-200">
            North Star is the way our community wrote <em>The Layered Web</em>, offered to other groups. It takes you from
            one big question to a shared document that people helped write, voted on and can keep improving.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#interest" className={PRIMARY}>Tell us about your group →</a>
            <a href="#how" className={SECONDARY}>See how it works</a>
          </div>
        </div>
      </section>

      <section aria-labelledby="what-heading" className={SECTION}>
        <div className={INNER}>
          <h2 id="what-heading" className="text-3xl font-bold text-white">What is a north star?</h2>
          <div className="mt-4 max-w-3xl space-y-4 text-lg leading-relaxed text-slate-300">
            <p>
              It’s a short list of things your group agrees must stay true. We call them desirable properties. Each one says
              what matters and why, and leaves open how to get there, so people can take different routes and still head the
              same way.
            </p>
            <p>
              Ours began in September 2024, when Vint Cerf asked what a new layer above the web should be like before anyone
              built it. Your question will be different. The workflows for answering it can be much the same.
            </p>
          </div>
        </div>
      </section>

      <section id="how" aria-labelledby="how-heading" className={`${SECTION} bg-slate-950`}>
        <div className={INNER}>
          <h2 id="how-heading" className="text-3xl font-bold text-white">Four workflows, together or one at a time</h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-400">Each one links to ours, so you can see it in use.</p>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOWS.map((w, i) => {
              const d = DETAILS[w.key];
              return (
                <li key={w.key} className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                  <p aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-cyan-950 font-semibold text-cyan-300">{i + 1}</p>
                  <h3 className="text-lg font-semibold text-white">{w.title}</h3>
                  <p className="flex-1 text-sm leading-relaxed text-slate-300">{d.text}</p>
                  <p className="border-t border-slate-800 pt-3 text-sm text-amber-200">
                    <span className="block text-xs text-slate-400">You end up with</span>
                    {d.result}
                  </p>
                  <Link href={d.href} className={`text-sm ${LINK}`}>{d.cta} →</Link>
                </li>
              );
            })}
          </ol>
          <p className="mt-8 max-w-3xl text-slate-300">
            <strong className="font-semibold text-white">AI helps with the reading, and people decide.</strong> It can
            compare a new idea with everything already written and point out where the two conflict. No AI approved a change
            in our book.
          </p>
        </div>
      </section>

      <section id="uses" aria-labelledby="uses-heading" className={SECTION}>
        <div className={INNER}>
          <h2 id="uses-heading" className="text-3xl font-bold text-white">What could you use it for?</h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-400">
            These are ideas, not a list of groups already using it. Yours may be something we haven’t thought of.
          </p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {USES.map(([title, text]) => (
              <li key={title} className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <h3 className="text-lg font-semibold leading-snug text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="ours-heading" className={`${SECTION} bg-slate-950`}>
        <div className={INNER}>
          <h2 id="ours-heading" className="text-3xl font-bold text-white">What it did for us</h2>
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
            {EVIDENCE.map(([n, label]) => (
              <div key={label} className="flex flex-col-reverse justify-end gap-1">
                <dt className="text-sm leading-relaxed text-slate-400">{label}</dt>
                <dd className="text-4xl font-bold text-amber-300">{n}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-8 max-w-3xl text-slate-300">
            It took patient volunteers and AI tools, and very little cash.{' '}
            <a href="https://bridgit.substack.com/p/what-would-this-book-have-cost-a" target="_blank" rel="noopener noreferrer" className={LINK}>
              Read what it cost →
            </a>
          </p>
        </div>
      </section>

      <section id="ready" aria-labelledby="ready-heading" className={SECTION}>
        <div className={INNER}>
          <h2 id="ready-heading" className="text-3xl font-bold text-white">What’s ready, and what isn’t</h2>
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-cyan-700/70 bg-cyan-950/20 p-6">
              <h3 className="text-xl font-bold text-white">Today</h3>
              <ul className="mt-4 list-disc space-y-3 pl-5 leading-relaxed text-slate-200">
                {READY.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </div>
            <div className="rounded-2xl border border-slate-700 bg-slate-900/40 p-6">
              <h3 className="text-xl font-bold text-white">Not yet</h3>
              <ul className="mt-4 list-disc space-y-3 pl-5 leading-relaxed text-slate-300">
                {NOT_YET.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section id="interest" aria-labelledby="interest-heading" className="scroll-mt-20 bg-slate-950">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <h2 id="interest-heading" className="text-3xl font-bold text-white">Tell us about your group</h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-300">
            A rough idea is enough, and filling this in doesn’t commit you to anything.
          </p>
          <div className="mt-8">
            <InterestForm />
          </div>
        </div>
      </section>
    </main>
  );
}
