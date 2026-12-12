import type { Metadata } from 'next';
import Link from 'next/link';
import { PAPERS } from '@/data/papers';
import { paperPath } from '@/lib/papers';

export const metadata: Metadata = {
  title: 'Papers | Desirable Properties',
  description:
    'Working papers that develop the Desirable Properties into architecture, open for comment in Canopi.',
};

export default function PapersIndexPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">Desirable Properties</p>
      <h1 className="mt-3 text-3xl font-bold text-white sm:text-5xl">Papers</h1>
      <p className="mt-4 text-lg leading-relaxed text-slate-300">
        Working papers that take the Desirable Properties toward architecture. Each is a draft for
        comment: read it, then add your view in Canopi.
      </p>
      <ul className="mt-10 space-y-6">
        {PAPERS.map((paper) => (
          <li key={paper.slug} className="rounded-xl border border-slate-800 p-6 hover:border-cyan-800">
            <p className="text-xs font-semibold uppercase tracking-wide text-cyan-400">{paper.number}</p>
            <h2 className="mt-2 text-2xl font-bold text-white">
              <Link href={paperPath(paper.slug)} className="hover:text-cyan-200">
                {paper.title}
              </Link>
            </h2>
            <p className="mt-2 text-base text-slate-300">{paper.subtitle}</p>
            <p className="mt-3 text-sm text-slate-500">{paper.status}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
