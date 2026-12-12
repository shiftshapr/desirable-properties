import Link from 'next/link';
import type { PaperMeta } from '@/lib/papers';
import { paperDiscussHref } from '@/lib/papers';

export default function PaperHeader({ paper }: { paper: PaperMeta }) {
  return (
    <header className="border-b border-slate-800 pb-10">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
        {paper.number} · Desirable Properties
      </p>
      <h1 className="mt-3 text-3xl font-bold leading-tight text-white sm:text-5xl">{paper.title}</h1>
      <p className="mt-4 text-xl leading-snug text-slate-300 sm:text-2xl">{paper.subtitle}</p>
      <p className="mt-4 text-base italic leading-relaxed text-slate-400 sm:text-lg">{paper.deck}</p>
      <p className="mt-6 text-sm text-slate-500">{paper.status}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {paper.dps.map((dp) => (
          <Link
            key={dp}
            href={`/dp/${dp}`}
            className="rounded-full border border-slate-700 px-3 py-1 text-xs font-medium uppercase tracking-wide text-slate-300 hover:border-cyan-600 hover:text-cyan-200"
          >
            {dp.toUpperCase()}
          </Link>
        ))}
      </div>
      <aside
        className="mt-8 rounded-lg border border-cyan-900/50 bg-cyan-950/20 px-4 py-3 text-sm leading-relaxed text-cyan-50/90"
        role="note"
      >
        <strong className="font-semibold text-white">Working paper:</strong> This is an exploratory
        proposal for community review, not a canonical Desirable Property or a standard. Comments
        are open in Canopi.{' '}
        <a href={paperDiscussHref(paper.slug)} className="font-medium text-cyan-300 underline underline-offset-2 hover:text-cyan-200">
          Open the discussion
        </a>
        {paper.pdfPath ? (
          <>
            {' · '}
            <a href={paper.pdfPath} className="font-medium text-cyan-300 underline underline-offset-2 hover:text-cyan-200">
              Illustrated briefing (PDF)
            </a>
          </>
        ) : null}
      </aside>
    </header>
  );
}
