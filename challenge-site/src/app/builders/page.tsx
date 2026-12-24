import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import {
  ADRS_HREF,
  BUILDER_GROUPS,
  BUILDER_STARTS,
  CANOPI_SDK_HREF,
  MOST_RAISED,
  OVERWEB_DEVELOPERS_HREF,
  OVERWEB_REPO_HREF,
  REQS_HREF,
  reqHref,
  SUBMISSIONS_ON_FILE,
  WORKING_REQUIREMENTS,
  type BuilderAsk,
} from '@/data/builders';
import ProjectRegistration from '@/components/builders/ProjectRegistration';
import { dpName, linkLabel, type BuilderProject } from '@/lib/builder-projects';
import { listApprovedProjects } from '@/lib/builder-projects.server';
import { bookViewerHref } from '@/lib/govhub';
import { pageOpenGraph } from '@/lib/site-metadata';
import { BUILDERS_HREF, BUILDERS_PAGE_LIVE, showBuildersPage } from '@/lib/v1-1-launch';

export const dynamic = 'force-dynamic';

const DESCRIPTION =
  'Twenty-four Desirable Properties say what a layer above the web has to get right. See what each one asks of your product and where to start.';

export const metadata: Metadata = {
  title: 'For builders | Desirable Properties',
  description: DESCRIPTION,
  openGraph: pageOpenGraph({ title: 'For builders: build to it, or build with us', description: DESCRIPTION, path: BUILDERS_HREF }),
};

const SECTION = 'scroll-mt-20 border-b border-slate-800';
const INNER = 'mx-auto max-w-6xl px-4 py-14 sm:px-6';
const LINK = 'text-cyan-300 hover:text-cyan-200';
const PRIMARY = 'inline-flex rounded-lg bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300';
const SECONDARY = 'inline-flex rounded-lg border border-slate-600 px-5 py-3 text-sm font-medium text-white hover:border-slate-400';

const EVIDENCE: Array<[string, string]> = [
  [String(SUBMISSIONS_ON_FILE), 'submissions on file from two public Calls for Input'],
  ['237', 'changes proposed by 57 community contributors in the open review of Version 1.0'],
  ['69', 'contributors named in Version 1.0'],
];

const LAYERS: Array<{ title: string; text: string; href: string; cta: string; external: boolean }> = [
  {
    title: 'The properties',
    text: 'What must be true, and why. One chapter each. They don’t tell you how to build it, so two very different products can both do it well.',
    href: bookViewerHref(),
    cta: 'Read the book',
    external: true,
  },
  {
    title: 'Minimum alignment',
    text: 'The least a system must do before it can claim a property. It is a short section near the end of each chapter, about 550 words at most. Start here.',
    href: '#properties',
    cta: 'See all 24 in plain words',
    external: false,
  },
  {
    title: 'Working requirements',
    text: `The same asks, broken into checks: ${WORKING_REQUIREMENTS.count} requirements as of ${WORKING_REQUIREMENTS.asOf}. They are a draft set and have not been approved as numbered requirements. Most were drafted before Version 1.0 came out.`,
    href: REQS_HREF,
    cta: 'Open the requirements',
    external: true,
  },
];

const STEPS: Array<[string, string]> = [
  ['Pick one or two properties', 'Take the ones your product already touches. Nobody does all 24 on day one.'],
  ['Read their minimum alignment', 'Go line by line and mark what you do, what you don’t do yet and what doesn’t apply.'],
  ['Build the first missing line', 'Then say in public what you meet and what you don’t. That is what DP16 and DP19 ask for.'],
  ['Tell us where it breaks', 'If a line can’t be built, or asks for the wrong thing, propose better wording. It goes into Version 1.2.'],
];

/** What happens next, in Daveed's order and with Daveed's dates (23 Dec 2026). Plans, not promises. */
const NEXT_STEPS: Array<{ title: string; text: string; when: string }> = [
  { title: 'Requirements', text: 'We generate the requirements for Version 1.1.', when: 'Q1 2027' },
  { title: 'Community decision', text: 'The community goes through them and decides.', when: 'Q1 2027' },
  {
    title: 'Architecture decisions',
    text: 'We generate the architecture decision records, or ADRs. Each one says how a part will be built, and why.',
    when: 'Q1 2027',
  },
  { title: 'Community review', text: 'The community goes through those too.', when: 'Q1 2027' },
  {
    title: 'The Overweb substrate',
    text: 'We build the shared ground that applications run on, so each one doesn’t have to build its own identity and security.',
    when: 'Q2 2027',
  },
];

function StartLinks({ dps }: { dps: number[] }) {
  return (
    <span className="flex flex-wrap gap-2">
      {dps.map((dp) => (
        <a
          key={dp}
          href={`#dp${dp}`}
          className="inline-flex rounded-lg border border-cyan-800 px-3 py-1.5 text-sm text-cyan-100 hover:bg-cyan-950"
        >
          DP{dp}
        </a>
      ))}
    </span>
  );
}

function PropertyCard({ item }: { item: BuilderAsk }) {
  return (
    <li id={`dp${item.dp}`} className="flex scroll-mt-24 flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <p className="text-xs font-semibold text-amber-300">DP{item.dp}</p>
      <h4 className="text-lg font-semibold leading-snug text-white">{item.name}</h4>
      <p className="text-sm leading-relaxed text-slate-300">{item.asks}</p>
      <p className="flex-1 text-sm leading-relaxed text-slate-400">
        <strong className="font-semibold text-slate-200">Start with:</strong> {item.first}
      </p>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <a href={bookViewerHref({ dpId: `DP${item.dp}` })} target="_blank" rel="noopener noreferrer" className={LINK}>
          The chapter →
        </a>
        <a href={reqHref(item.dp)} target="_blank" rel="noopener noreferrer" className={LINK}>
          Working requirements →
        </a>
      </p>
    </li>
  );
}

function ProjectCard({ project: p }: { project: BuilderProject }) {
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <h3 className="break-words text-lg font-semibold leading-snug text-white">{p.name}</h3>
      {p.builder ? <p className="break-words text-sm text-slate-400">By {p.builder}</p> : null}
      <p className="flex-1 break-words text-sm leading-relaxed text-slate-300">{p.summary}</p>
      <ul aria-label="Properties it focuses on" className="mt-1 flex flex-wrap gap-2">
        {p.dps.map((dp) => (
          <li key={dp}>
            <a href={`#dp${dp}`} title={dpName(dp)} className="inline-flex rounded-lg border border-cyan-800 px-2.5 py-1 text-xs text-cyan-100 hover:bg-cyan-950">
              DP{dp}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex flex-col gap-1 text-sm">
        {[p.repoUrl, p.linkUrl].filter(Boolean).map((url) => (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer nofollow ugc" className={`break-all ${LINK}`}>
            {linkLabel(url)} →
          </a>
        ))}
      </p>
    </li>
  );
}

/** For builders: what the 24 properties ask, how to start, and the two ways in (Daveed, 23 Dec 2026). */
export default async function BuildersPage() {
  if (!showBuildersPage((await headers()).get('host'))) notFound();
  const max = Math.max(...MOST_RAISED.map((r) => r.count));
  const projects = await listApprovedProjects();

  return (
    <main>
      <section className="border-b border-amber-400/30 bg-gradient-to-b from-slate-900 to-slate-950">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          {!BUILDERS_PAGE_LIVE ? (
            <p className="mb-6 max-w-3xl rounded-lg border border-amber-700/70 bg-amber-950/20 px-3 py-2 text-sm text-amber-100">
              Staging preview. This page is not on desirableproperties.org yet.
            </p>
          ) : null}
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">For builders</p>
          <h1 className="mt-3 max-w-4xl text-4xl font-bold leading-tight text-white sm:text-5xl">
            This is what people asked for. Build to it, or build with us.
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-relaxed text-slate-200">
            We asked people what a layer above today’s web would have to get right. Their answers became 24 Desirable
            Properties, and each one spells out the least a system must do.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#properties" className={PRIMARY}>
              See what each property asks →
            </a>
            <a href="#two-ways" className={SECONDARY}>
              Two ways to build
            </a>
          </div>
        </div>
      </section>

      <section id="start" aria-labelledby="start-heading" className={`${SECTION} bg-slate-950`}>
        <div className={INNER}>
          <h2 id="start-heading" className="text-3xl font-bold text-white">
            Where to start
          </h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-400">Find the line closest to what you are building. These are our suggestions for a first read.</p>
          <ul className="mt-8 divide-y divide-slate-800 rounded-xl border border-slate-800">
            {BUILDER_STARTS.map((s) => (
              <li key={s.building} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="font-semibold text-white">{s.building}</p>
                  <p className="mt-1 text-sm text-slate-400">For {s.why}.</p>
                </div>
                <StartLinks dps={s.dps} />
              </li>
            ))}
          </ul>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
                <p className="text-sm font-semibold text-cyan-300">Step {i + 1}</p>
                <p className="mt-1 font-semibold text-white">{title}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="properties" aria-labelledby="properties-heading" className={SECTION}>
        <div className={INNER}>
          <h2 id="properties-heading" className="text-3xl font-bold text-white">
            What each property asks of you
          </h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-400">
            All 24, in plain words, with a first piece of work for each. These are summaries. The chapter’s own wording is the
            one that counts.
          </p>
          {BUILDER_GROUPS.map((group) => (
            <div key={group.key} className="mt-12">
              <h3 className="text-2xl font-bold text-white">{group.title}</h3>
              <p className="mt-1 text-sm text-slate-400">{group.question}</p>
              <ul className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {group.items.map((item) => (
                  <PropertyCard key={item.dp} item={item} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section id="spec" aria-labelledby="spec-heading" className={`${SECTION} bg-slate-950`}>
        <div className={INNER}>
          <h2 id="spec-heading" className="text-3xl font-bold text-white">
            How firm is it?
          </h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-300">
            This is the Overweb spec. The properties are settled enough to build to. The detailed requirements under them are
            still a draft, and you can help settle them.
          </p>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {LAYERS.map((l) => (
              <li key={l.title} className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
                <h3 className="text-lg font-semibold text-white">{l.title}</h3>
                <p className="flex-1 text-sm leading-relaxed text-slate-400">{l.text}</p>
                <a href={l.href} {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={`text-sm ${LINK}`}>
                  {l.cta} →
                </a>
              </li>
            ))}
          </ul>
          <h3 id="next" className="mt-12 scroll-mt-24 text-2xl font-bold text-white">
            What happens next
          </h3>
          <p className="mt-1 text-sm text-slate-400">This is the plan as it stands. Dates can move.</p>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {NEXT_STEPS.map((s, i) => (
              <li key={s.title} className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
                <p className="text-sm font-semibold text-cyan-300">Step {i + 1}</p>
                <p className="mt-1 font-semibold text-white">{s.title}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.text}</p>
                <p className="mt-3 text-sm font-semibold text-amber-200">Planned for {s.when}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 max-w-3xl text-slate-300">
            There is no conformance test yet, so nobody can certify a product against the properties, and that includes us.
            Say which lines you meet and show how.
          </p>
        </div>
      </section>

      <section id="evidence" aria-labelledby="evidence-heading" className={SECTION}>
        <div className={INNER}>
          <h2 id="evidence-heading" className="text-3xl font-bold text-white">
            Who asked for this?
          </h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-300">
            People who answered two public calls, proposed changes to the text, and came to talk it through. This is what
            they raised most often.
          </p>
          <div className="mt-8 grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="text-sm text-slate-400">
                Submissions that address each property directly, out of {SUBMISSIONS_ON_FILE}. Some people sent more than one.
              </p>
              <ul className="mt-4 space-y-3">
                {MOST_RAISED.map((r) => (
                  <li key={r.dp}>
                    <p className="flex justify-between gap-4 text-sm text-slate-200">
                      <a href={`#dp${r.dp}`} className="hover:text-white">
                        DP{r.dp} · {r.name}
                      </a>
                      <span className="font-semibold text-white">{r.count}</span>
                    </p>
                    <span aria-hidden="true" className="mt-1 block h-2 rounded-full bg-slate-800">
                      <span className="block h-2 rounded-full bg-amber-400" style={{ width: `${Math.round((r.count / max) * 100)}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <dl className="space-y-5">
              {EVIDENCE.map(([n, label]) => (
                <div key={label}>
                  <dt className="sr-only">{label}</dt>
                  <dd className="text-3xl font-bold text-amber-300">{n}</dd>
                  <dd className="mt-1 text-sm text-slate-400">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="mt-8 max-w-3xl text-slate-400">
            This is a community that cares about the web, not a survey of the whole market. Use it as a strong starting
            guess, and test it with the people you build for.
          </p>
        </div>
      </section>

      <section id="two-ways" aria-labelledby="two-ways-heading" className={`${SECTION} bg-slate-950`}>
        <div className={INNER}>
          <h2 id="two-ways-heading" className="text-3xl font-bold text-white">
            Two ways to build
          </h2>
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <div className="flex flex-col gap-3 rounded-2xl border-2 border-amber-400/70 bg-amber-950/20 p-6 sm:p-8">
              <h3 className="text-2xl font-bold text-white">Build to it</h3>
              <p className="flex-1 leading-relaxed text-slate-200">
                Make your own product, on your own stack, and design it to meet the properties that matter for it. You don’t
                need our permission. The book is free to use and adapt under CC BY 4.0, as long as you give credit.
              </p>
              <div className="mt-2 flex flex-wrap gap-3">
                <a href="#start" className={PRIMARY}>
                  Pick your first property →
                </a>
                <a href="#projects" className={SECONDARY}>
                  Register your project
                </a>
              </div>
            </div>
            <div className="flex flex-col gap-3 rounded-2xl border-2 border-cyan-400/70 bg-cyan-950/30 p-6 sm:p-8">
              <h3 className="text-2xl font-bold text-white">Build with us</h3>
              <p className="flex-1 leading-relaxed text-slate-200">
                The Overweb is meant to be the shared layer built to these properties, and it is going to be an open source
                project.{' '}
                {OVERWEB_REPO_HREF
                  ? 'The code is open now.'
                  : 'The code isn’t open yet. Until it is, the place to be is Overweb Developers, and the draft requirements and first design decisions are there to read and argue with. The ones for Version 1.1 are still to come.'}
              </p>
              <div className="mt-2 flex flex-wrap gap-3">
                {OVERWEB_REPO_HREF ? (
                  <a href={OVERWEB_REPO_HREF} target="_blank" rel="noopener noreferrer" className={PRIMARY}>
                    See the code →
                  </a>
                ) : null}
                <a
                  href={OVERWEB_DEVELOPERS_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex rounded-lg bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-200"
                >
                  Join Overweb Developers →
                </a>
                <a href={ADRS_HREF} target="_blank" rel="noopener noreferrer" className={SECONDARY}>
                  See the first design decisions
                </a>
              </div>
              <p className="text-sm text-slate-400">Joining takes a Canopi account, which is where the community meets.</p>
            </div>
          </div>
          <p className="mt-6 max-w-3xl text-sm leading-relaxed text-slate-400">
            Want something to build on today? Canopi is one application above the page, separate from the Overweb project. The
            sdk is public now.{' '}
            <a href={CANOPI_SDK_HREF} target="_blank" rel="noopener noreferrer" className={LINK}>
              Open the Canopi SDK →
            </a>
          </p>
        </div>
      </section>

      <section id="projects" aria-labelledby="projects-heading" className={SECTION}>
        <div className={INNER}>
          <h2 id="projects-heading" className="text-3xl font-bold text-white">
            Projects building on these
          </h2>
          <p className="mt-3 max-w-3xl text-lg text-slate-300">
            Building on one or more of the properties? Tell people what you are making, which properties you focus on and
            where to learn more.
          </p>
          {projects.length ? (
            <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {projects.map((p) => (
                <ProjectCard key={p.id} project={p} />
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-slate-400">No projects are listed yet. Yours could be the first.</p>
          )}
          <div className="mt-8">
            <ProjectRegistration />
          </div>
          <p className="mt-6 max-w-3xl text-sm text-slate-400">
            Builders describe their own projects. A listing doesn’t mean that we tested or endorse one. To change or remove
            yours,{' '}
            <Link href="/support" className={LINK}>
              write to us
            </Link>
            .
          </p>
        </div>
      </section>

      <section aria-labelledby="change-heading" className="bg-slate-950">
        <div className={INNER}>
          <h2 id="change-heading" className="text-2xl font-bold text-white">
            Building teaches us things that writing can’t
          </h2>
          <p className="mt-3 max-w-3xl text-slate-300">
            When a line doesn’t survive contact with real code, we want to know. Propose a change, or bring it to a Monday
            session.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/improve" className={SECONDARY}>
              Propose a change →
            </Link>
            <Link href="/this-week" className={SECONDARY}>
              Come on Monday →
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
