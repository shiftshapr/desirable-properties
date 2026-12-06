import Link from 'next/link';
import { METAWEB_CHARTER_URL, RIGHTS_CHAPTER_DRAFT_URL, bookClubHref } from '@/data/book-club';
import { LocalTime } from '@/components/time/LocalTime';

const linkClass = 'text-cyan-300 hover:text-cyan-200';

/**
 * "Book club started Monday 30 November": the block on the 23 November session page (where the club was decided)
 * and on the 30 November session pad (/roundups/2026-11-30), where it sits at the top until that meeting is over
 * and lower down afterwards (owner, 27 Nov 2026). It links to the Book Club pad.
 *
 * `on` is the page it is shown on: the wording that points at "this meeting" and "the next session" differs.
 */
const RIGHTS_CHAPTER_COMMENT_DOC_URL = 'https://docs.google.com/document/d/1DMfFh9QvCyKza9bJXLJDvvnYexOhaiH2UkeMdl1c6SA/edit';

export default function BookClubStartsBlock({ on, className = 'mt-8' }: { on: 'decided' | 'session'; className?: string }) {
  if (on === 'session') return <BookClubNextBlock className={className} />;
  return (
    <section id="book-club" aria-labelledby="book-club-heading" className={`${className} scroll-mt-24 rounded-2xl border border-cyan-500/60 bg-cyan-950/30 px-5 py-5 sm:px-6`}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">Decided in this meeting</p>
      <h2 id="book-club-heading" className="mt-2 text-2xl font-bold text-white sm:text-3xl">Book club started Monday 30 November</h2>
      <p className="mt-3 text-base leading-relaxed text-slate-100">
        The next session opened with a 30-minute book club on <em>The Layered Web</em>, starting with the front matter:
        About this digital monument, the Foreword, the Introduction and the Acknowledgements. Everyone is welcome,
        whether or not you contributed to the book.
      </p>
      <p className="mt-2 text-sm text-slate-300">
        Salwa El Mais moved it and Leandra Preston seconded. Next meeting: <LocalTime iso="2026-12-07T18:00:00Z" style="long" fallback="Monday 7 December, 10:00 a.m. Pacific (6:00 p.m. UTC)" />, reading the proposed Rights chapter and the Metaweb Charter.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <a href={RIGHTS_CHAPTER_DRAFT_URL} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-lg bg-cyan-300 px-5 py-2.5 font-semibold text-slate-950 no-underline hover:bg-cyan-200">
          Read the proposed Rights chapter →
        </a>
        <a href={RIGHTS_CHAPTER_COMMENT_DOC_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
          Comment on it in Google Docs
        </a>
        <a href={METAWEB_CHARTER_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
          Read the Metaweb Charter →
        </a>
        <Link href={bookClubHref()} className="inline-flex rounded-lg border border-cyan-300 px-5 py-2.5 font-semibold text-cyan-200 no-underline hover:bg-cyan-300/10">
          Book Club pad →
        </Link>
        <Link href="/events/listening-2026-11-30" className={linkClass}>The 30 November session</Link>
      </div>
    </section>
  );
}

/** On the 30 November session pad: the club has started; the next meeting reads the proposed Rights chapter (decided 30 Nov) and the Metaweb Charter (owner, 6 Dec). */
function BookClubNextBlock({ className }: { className: string }) {
  return (
    <section id="book-club" aria-labelledby="book-club-heading" className={`${className} scroll-mt-24 rounded-2xl border border-cyan-500/60 bg-cyan-950/30 px-5 py-5 sm:px-6`}>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">Decided on 30 November</p>
      <h2 id="book-club-heading" className="mt-2 text-2xl font-bold text-white sm:text-3xl">Book club started Monday 30 November</h2>
      <p className="mt-3 text-base leading-relaxed text-slate-100">
        This session opened with a 30-minute book club on <em>The Layered Web</em>, on the front matter: About this
        digital monument, the Foreword, the Introduction and the Acknowledgements. Everyone is welcome, whether or not
        you contributed to the book.
      </p>
      <p className="mt-2 text-sm text-slate-300">
        Next meeting: <LocalTime iso="2026-12-07T18:00:00Z" style="long" fallback="Monday 7 December, 10:00 a.m. Pacific (6:00 p.m. UTC)" />. We decided to read the proposed Rights
        chapter, and we are adding the Metaweb Charter, which comes up in almost every session. Read them before the
        session if you can, and bring a question or insight.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <a href={RIGHTS_CHAPTER_DRAFT_URL} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-lg bg-cyan-300 px-5 py-2.5 font-semibold text-slate-950 no-underline hover:bg-cyan-200">
          Read the proposed Rights chapter →
        </a>
        <a href={RIGHTS_CHAPTER_COMMENT_DOC_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
          Comment on it in Google Docs
        </a>
        <a href={METAWEB_CHARTER_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
          Read the Metaweb Charter →
        </a>
        <Link href={bookClubHref()} className="inline-flex rounded-lg border border-cyan-300 px-5 py-2.5 font-semibold text-cyan-200 no-underline hover:bg-cyan-300/10">
          Book Club pad →
        </Link>
        <a href="https://luma.com/ihn1dfw9" className={linkClass} rel="noopener noreferrer">Register on Luma</a>
        <Link href="/events/listening-2026-11-30#decided-in-meeting" className={linkClass}>The 30 November decision</Link>
      </div>
    </section>
  );
}
