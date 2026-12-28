import type { Metadata } from 'next';
import Link from 'next/link';
import { YEAR_MONTHS_PATH, YEAR_PATH, yearMonths } from '@/data/year-in-review-2026';
import { pageOpenGraph } from '@/lib/site-metadata';

const TITLE = '2026, month by month';
const DESCRIPTION = 'What happened in each month of 2026: the gatherings, the book, the votes and the tools behind a layer above the web.';

export const metadata: Metadata = {
  title: `${TITLE} | Desirable Properties`,
  description: DESCRIPTION,
  alternates: { canonical: YEAR_MONTHS_PATH },
  openGraph: pageOpenGraph({ title: TITLE, description: DESCRIPTION, path: YEAR_MONTHS_PATH }),
};

export default function YearMonthsPage() {
  return (
    <main className="border-b border-slate-800">
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <Link href={YEAR_PATH} className="text-sm text-cyan-300 hover:text-cyan-200">
          ← What 2026 made possible
        </Link>
        <p className="mt-6 text-sm font-medium uppercase tracking-[0.2em] text-cyan-400">2026 in review</p>
        <h1 className="mt-3 text-4xl font-bold leading-tight text-white sm:text-5xl">The year, month by month</h1>
        <ol className="mt-10 border-l-2 border-slate-800">
          {yearMonths(new Date()).map((m) => (
            <li key={m.month} className="relative grid gap-1 pb-9 pl-7 last:pb-0 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-6 sm:pl-9">
              <span aria-hidden className="absolute -left-[7px] top-2 h-3 w-3 rounded-full bg-cyan-300 ring-4 ring-slate-950" />
              <h2 className="text-xl font-semibold leading-7 text-white">{m.month}</h2>
              <p className="text-lg leading-7 text-slate-300">{m.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-12">
          <Link href={`${YEAR_PATH}#start`} className="inline-flex rounded-lg bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-200">
            Start with ten minutes
          </Link>
        </p>
      </section>
    </main>
  );
}
