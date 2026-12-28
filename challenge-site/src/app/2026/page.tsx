import type { Metadata } from 'next';
import Link from 'next/link';
import DiscussPatchLink from '@/components/DiscussPatchLink';
import { BallotArt, BesideArt, BookArt, LearnArt, YearRing } from '@/components/year-in-review/YearArt';
import { LUMA_CALENDAR_URL, METAWEB_ACADEMY_URL, VOTERS, YEAR_MONTHS_PATH, YEAR_PATH, yearNumbers } from '@/data/year-in-review-2026';
import { bookDiscussHref } from '@/lib/govhub';
import { READ_BOOK_HREF, THIS_WEEK_HREF } from '@/lib/hubs';
import { pageOpenGraph } from '@/lib/site-metadata';
import { V1_LAUNCH_SHORT } from '@/lib/v1-launch-event';

const TITLE = 'What 2026 made possible';
const DESCRIPTION =
  'A better web is something you can help make. Four things you can do now because of what people built together in 2026, and a ten-minute way to start.';

export const metadata: Metadata = {
  title: `${TITLE} | Desirable Properties`,
  description: DESCRIPTION,
  alternates: { canonical: YEAR_PATH },
  openGraph: pageOpenGraph({ title: TITLE, description: DESCRIPTION, path: YEAR_PATH }),
};

const CARD = 'group flex flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-5 transition-colors hover:border-slate-600 sm:p-6';
const LINK = 'inline-flex w-fit py-1 font-semibold text-cyan-300 hover:text-cyan-200';
const EXTERNAL = { target: '_blank', rel: 'noopener noreferrer' } as const;
const NewTab = () => <span className="sr-only"> (opens in a new tab)</span>;

export default function YearInReviewPage() {
  return (
    <main className="border-b border-slate-800">
      <section className="border-b border-slate-800 bg-gradient-to-b from-slate-900/80 to-slate-950">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-400">2026 in review</p>
            <h1 className="mt-4 text-4xl font-bold leading-tight text-white sm:text-5xl">
              A better web is something you can help make
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">
              The web gives you pages to read, and very little say in what happens around them. In 2026, people from
              Florida to Lebanon to Nairobi worked on changing that, in the open. Here is what you can do now because
              they did.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#start" className="rounded-lg bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-200">
                Start with ten minutes
              </a>
              <Link href={YEAR_MONTHS_PATH} className="rounded-lg border border-slate-700 px-5 py-3 text-sm font-medium text-slate-200 hover:border-slate-500">
                See the year month by month
              </Link>
            </div>
          </div>
          <YearRing className="mx-auto hidden h-auto w-full max-w-sm sm:block" />
        </div>
      </section>

      <section aria-label="What you can do now" className="border-b border-slate-800">
        <ol className="mx-auto grid max-w-6xl gap-5 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-2">
          <li className={CARD}>
            <BookArt />
            <h2 className="mt-5 text-2xl font-bold leading-snug text-white">1. See what a web you could trust would need</h2>
            <p className="mt-3 flex-1 leading-relaxed text-slate-300">
              The Layered Web gives 24 plain answers, on things like your privacy, your say over AI and who makes the
              rules. It has a foreword by Vint Cerf, one of the inventors of the internet, and it’s free.
            </p>
            <p className="mt-4">
              <a href={READ_BOOK_HREF} className={LINK} {...EXTERNAL}>
                Read the book →<NewTab />
              </a>
            </p>
          </li>
          <li className={CARD}>
            <BesideArt />
            <h2 className="mt-5 text-2xl font-bold leading-snug text-white">2. Talk with people about the page you’re both reading</h2>
            <p className="mt-3 flex-1 leading-relaxed text-slate-300">
              Canopi adds a conversation beside a web page. You can leave a note, ask a question or answer someone
              else’s, and nobody knows you’re reading unless you choose to be seen. Try it on the book, with nothing to
              install.
            </p>
            <p className="mt-4">
              <DiscussPatchLink href={bookDiscussHref()} className={LINK}>
                Open a chapter and join in →
              </DiscussPatchLink>
            </p>
          </li>
          <li className={CARD}>
            <BallotArt />
            <h2 className="mt-5 text-2xl font-bold leading-snug text-white">3. Have a say, even in your first week</h2>
            <p className="mt-3 flex-1 leading-relaxed text-slate-300">
              Each Monday session leads to a vote, open to anyone who signs in. One of this year’s votes added two
              chapters to the book. Since November, {VOTERS} people have voted.
            </p>
            <p className="mt-4">
              <Link href={THIS_WEEK_HREF} className={LINK}>
                See this week’s session →
              </Link>
            </p>
          </li>
          <li className={CARD}>
            <LearnArt />
            <h2 className="mt-5 text-2xl font-bold leading-snug text-white">4. Learn it with others</h2>
            <p className="mt-3 flex-1 leading-relaxed text-slate-300">
              The first group finished the Metaweb certification, and 13 people now hold Level 1. More ways to earn it
              are being worked out.
            </p>
            <p className="mt-4">
              <a href={METAWEB_ACADEMY_URL} className={LINK} {...EXTERNAL}>
                See the Metaweb Academy →<NewTab />
              </a>
            </p>
          </li>
        </ol>
      </section>

      <section id="start" aria-labelledby="start-heading" className="scroll-mt-20 border-b border-slate-800 bg-slate-900/40">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <h2 id="start-heading" className="text-3xl font-bold text-white">Start with ten minutes</h2>
          <div className="mt-8 grid items-center gap-8 lg:grid-cols-2">
            <video
              controls
              preload="none"
              playsInline
              poster={V1_LAUNCH_SHORT.poster}
              aria-label={V1_LAUNCH_SHORT.title}
              className="aspect-video w-full rounded-2xl border border-slate-800 bg-slate-950"
            >
              <source src={V1_LAUNCH_SHORT.src} type="video/mp4" />
            </video>
            <ol className="grid gap-6">
              {[
                { title: 'Get the idea.', text: 'Watch the 57-second launch video.', link: null },
                {
                  title: 'Come and listen.',
                  text: 'Join us on Monday at 10 a.m. Pacific. You don’t have to say a word.',
                  link: (
                    <a href={LUMA_CALENDAR_URL} className={LINK} {...EXTERNAL}>
                      See the Luma calendar →<NewTab />
                    </a>
                  ),
                },
                {
                  title: 'Find your place.',
                  text: 'Pick the role that fits you today. You can change it tomorrow.',
                  link: (
                    <Link href="/start-here#find-your-role" className={LINK}>
                      Find your role →
                    </Link>
                  ),
                },
              ].map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-300 font-bold text-slate-950">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-xl font-semibold text-white">{step.title}</h3>
                    <p className="mt-1 leading-relaxed text-slate-300">{step.text}</p>
                    {step.link}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section aria-labelledby="numbers-heading">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <h2 id="numbers-heading" className="text-2xl font-bold text-white">The year in four numbers</h2>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
            {yearNumbers(new Date()).map((n) => (
              <div key={n.label} className="flex flex-col-reverse justify-end border-l-2 border-cyan-400/60 pl-4">
                <dt className="mt-1 text-sm leading-snug text-slate-400">{n.label}</dt>
                <dd className="text-4xl font-bold tabular-nums text-white">{n.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-8">
            <Link href={YEAR_MONTHS_PATH} className={LINK}>
              See the year month by month →
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
