import Link from 'next/link';
import { READ_BOOK_HREF } from '@/lib/hubs';
import { BUILDERS_HREF, V1_1_PDF_HREF, v11ChangesFor } from '@/lib/v1-1-launch';

const CARD = 'flex h-full flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6';
const CTA = 'mt-3 inline-flex w-fit items-center rounded-lg border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-100 hover:border-slate-500 hover:text-white';

function publishedLabel(publishedAt: string | null): string {
  if (!publishedAt) return 'Date to come';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Los_Angeles' }).format(new Date(publishedAt));
}

/**
 * The Version 1.1 landing page. /v1-1 shows it once 1.1 is published (src/lib/v1-1-launch.ts); staging can look at it
 * earlier with ?preview=landing, where items still waiting on approval carry a label.
 */
export default function V11Landing({
  publishedAt,
  preview,
  builders,
}: {
  publishedAt: string | null;
  /** Not published yet: staging only. */
  preview: boolean;
  /** Whether the builders page can be opened on this host. */
  builders: boolean;
}) {
  const changes = v11ChangesFor(preview);
  return (
    <main>
      <section
        aria-labelledby="v11-title"
        className="border-b border-amber-400/30 bg-[radial-gradient(ellipse_at_70%_40%,rgba(217,164,65,0.18),transparent_55%),linear-gradient(180deg,#05070d,#0b1120)]"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12 lg:py-12">
          <div className="order-2 lg:order-1">
            {preview ? (
              <p className="mb-6 rounded-lg border border-amber-700/70 bg-amber-950/20 px-3 py-2 text-sm text-amber-100">
                Staging preview. On desirableproperties.org this address keeps showing “Follow Version 1.1” until the edition is
                published, and then shows only what has been approved.
              </p>
            ) : null}
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-300">
              Version 1.1 · {publishedLabel(publishedAt)}
            </p>
            <h1 id="v11-title" className="mt-3 text-4xl font-bold leading-tight text-white sm:text-5xl">
              The Layered Web
            </h1>
            <p className="mt-1 text-xl font-semibold text-amber-200">The Desirable Properties of a Meta-Layer</p>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-200">
              What would a web you could trust have to get right? This book gives 24 answers. The people who wrote them did it
              in the open, and Version 1.1 carries what readers have changed since the first edition.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a href={READ_BOOK_HREF} className="inline-flex items-center rounded-lg bg-amber-400 px-6 py-3.5 text-base font-bold text-slate-950 hover:bg-amber-300">
                Read it free online →
              </a>
              <a
                href={V1_1_PDF_HREF}
                className="inline-flex items-center rounded-lg bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/15"
              >
                Download the PDF
              </a>
            </div>
            <p className="mt-5 text-sm text-slate-400">Foreword by Vint Cerf · CC BY 4.0 · Published by Bridgit DAO</p>
          </div>
          <div className="order-1 flex justify-center lg:order-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/v1/book-3d-600.webp"
              srcSet="/images/v1/book-3d-600.webp 600w, /images/v1/book-3d-1200.webp 1200w"
              sizes="(min-width: 1024px) 416px, (min-width: 640px) 320px, 256px"
              width={600}
              height={600}
              alt="The cover of The Layered Web: The Desirable Properties of a Meta-Layer, foreword by Vint Cerf"
              className="w-64 sm:w-80 lg:w-[26rem]"
            />
          </div>
        </div>
      </section>

      {changes.length ? (
        <section aria-labelledby="v11-new" className="border-b border-slate-800 bg-slate-950">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 id="v11-new" className="text-3xl font-bold text-white">
              What’s new since Version 1.0
            </h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {changes.map((c) => (
                <li key={c.key} className={CARD}>
                  {!c.confirmed ? (
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-300">Waiting on approval</p>
                  ) : null}
                  <h3 className="text-lg font-semibold text-white">{c.title}</h3>
                  <p className="flex-1 text-sm leading-relaxed text-slate-400">{c.text}</p>
                  {c.href ? (
                    <a href={c.href} className={CTA}>
                      {c.cta} →
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="v11-next" className="border-b border-slate-800">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 id="v11-next" className="text-3xl font-bold text-white">
            What will you do with it?
          </h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <li className={CARD}>
              <h3 className="text-lg font-semibold text-white">Read one chapter</h3>
              <p className="flex-1 text-sm leading-relaxed text-slate-400">
                Pick the property closest to something that bothers you about the web. Every page has a discussion beside it.
              </p>
              <Link href="/#dps" className={CTA}>
                Choose a property →
              </Link>
            </li>
            {builders ? (
              <li className="flex h-full flex-col gap-2 rounded-xl border-2 border-amber-400/70 bg-amber-950/20 p-5 sm:p-6">
                <h3 className="text-lg font-semibold text-white">Build to it, or build with us</h3>
                <p className="flex-1 text-sm leading-relaxed text-slate-300">
                  See what each property asks of a product, in plain words, with a first piece of work for each.
                </p>
                <Link href={BUILDERS_HREF} className={CTA}>
                  For builders →
                </Link>
              </li>
            ) : null}
            <li className={CARD}>
              <h3 className="text-lg font-semibold text-white">Change the next one</h3>
              <p className="flex-1 text-sm leading-relaxed text-slate-400">
                Version 1.2 is open. Select a passage in the book, propose better words, and follow what happens to them.
              </p>
              <Link href="/improve" className={CTA}>
                Help shape Version 1.2 →
              </Link>
            </li>
          </ul>
        </div>
      </section>

      <section aria-labelledby="v11-how" className="bg-slate-950">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 id="v11-how" className="text-2xl font-bold text-white">
            People decided every change
          </h2>
          <p className="mt-3 max-w-3xl leading-relaxed text-slate-300">
            In September 2024, Vint Cerf challenged the Meta-Layer Initiative to identify the desirable properties of a new
            infrastructure layer on top of the web before locking in technical decisions. People have been answering ever since,
            first in two public calls and now every Monday. AI helped sort and draft. People proposed,
            reviewed and approved what is in the book, and the record is public.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/steering" className={CTA}>
              See how it was decided →
            </Link>
            <Link href="/v1-1/changes" className={CTA}>
              See the last editorial changes →
            </Link>
            <Link href="/this-week" className={CTA}>
              Come on Monday →
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
