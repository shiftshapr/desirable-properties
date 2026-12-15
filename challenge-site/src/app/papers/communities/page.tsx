import type { Metadata } from 'next';
import Link from 'next/link';
import CanopiWebEmbed from '@/components/canopi/CanopiWebEmbed';
import PaperBody from '@/components/papers/PaperBody';
import PaperHeader from '@/components/papers/PaperHeader';
import { COMMUNITIES_PAPER } from '@/data/papers/communities';
import { featurePadHref } from '@/data/feature-pads';
import { PAPERS_PATH, paperDiscussHref, paperPath } from '@/lib/papers';

const paper = COMMUNITIES_PAPER;

export const metadata: Metadata = {
  title: paper.seoTitle,
  description: paper.seoDescription,
  openGraph: {
    title: paper.seoTitle,
    description: paper.seoDescription,
    url: `https://desirableproperties.org${paperPath(paper.slug)}`,
    type: 'article',
  },
};

export default function CommunitiesPaperPage() {
  return (
    <>
      <CanopiWebEmbed />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <Link href={PAPERS_PATH} className="text-sm text-cyan-300 hover:text-cyan-200">
          ← Papers
        </Link>
        <div className="mt-8">
          <PaperHeader paper={paper} />
          <PaperBody markdown={paper.bodyMarkdown} />
          <section className="mt-16 rounded-xl border border-cyan-900/40 bg-cyan-950/20 p-6">
            <p className="text-sm font-medium uppercase tracking-wide text-cyan-400">Comment</p>
            <h2 className="mt-2 text-xl font-bold text-white">Where do you agree, and where not?</h2>
            <p className="mt-2 text-base text-slate-300">
              Comments on this paper live in Canopi, alongside the page. Sign in once and add your view
              on any section.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={paperDiscussHref(paper.slug)}
                className="inline-flex rounded-lg bg-cyan-700 px-4 py-2 text-sm font-medium text-white hover:bg-cyan-600"
              >
                Open the discussion →
              </a>
              <Link
                href="/dp/dp8"
                className="inline-flex rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:border-cyan-600"
              >
                Read DP8
              </Link>
              <Link
                href={featurePadHref('first-class-communities')}
                className="inline-flex rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:border-cyan-600"
              >
                Feature pad: requirements and status
              </Link>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
