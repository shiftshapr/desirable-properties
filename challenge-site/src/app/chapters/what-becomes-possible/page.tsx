import type { Metadata } from 'next';
import Link from 'next/link';
import PaperBody from '@/components/papers/PaperBody';
import { bookClubHref } from '@/data/book-club';
import { WHAT_BECOMES_POSSIBLE as chapter, WHAT_BECOMES_POSSIBLE_PATH } from '@/data/chapters/what-becomes-possible';

export const metadata: Metadata = {
  title: chapter.seoTitle,
  description: chapter.seoDescription,
  openGraph: {
    title: chapter.seoTitle,
    description: chapter.seoDescription,
    url: `https://desirableproperties.org${WHAT_BECOMES_POSSIBLE_PATH}`,
    type: 'article',
  },
};

export default function WhatBecomesPossiblePage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <Link href={bookClubHref('2026-12-21')} className="text-sm text-cyan-300 hover:text-cyan-200">
        ← Book club, 21 December
      </Link>
      <header className="mt-8 border-b border-slate-800 pb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
          The Layered Web · Version 1.1
        </p>
        <h1 className="mt-3 text-3xl font-bold leading-tight text-white sm:text-5xl">{chapter.title}</h1>
        <p className="mt-4 text-xl leading-snug text-slate-300 sm:text-2xl">{chapter.subtitle}</p>
        <p className="mt-6 text-sm italic leading-relaxed text-slate-400">{chapter.status}</p>
      </header>
      <PaperBody markdown={chapter.bodyMarkdown} />
    </main>
  );
}
