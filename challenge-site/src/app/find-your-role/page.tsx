import type { Metadata } from 'next';
import Link from 'next/link';
import RoleRings from '@/components/find-your-role/RoleRings';
import { ROLES, ROLE_SOURCE } from '@/lib/find-your-role';
import { pageOpenGraph } from '@/lib/site-metadata';

const TITLE = 'Find your role';
const DESCRIPTION =
  'Which role best reflects where you are right now: stewardship, co-creator, beneficiary, promoter, curious or uncertain? Pick one and see your next steps in Desirable Properties.';

export const metadata: Metadata = {
  title: `${TITLE} | Desirable Properties`,
  description: DESCRIPTION,
  alternates: { canonical: '/find-your-role' },
  openGraph: pageOpenGraph({ title: TITLE, description: DESCRIPTION, path: '/find-your-role' }),
};

export default function FindYourRolePage() {
  return (
    <main className="border-b border-slate-800">
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <Link href="/start-here" className="text-sm text-cyan-300 hover:text-cyan-200">
          ← Start here
        </Link>
        <p className="mt-6 text-sm font-medium uppercase tracking-[0.2em] text-cyan-400">Find your way in</p>
        <h1 className="mt-3 max-w-4xl text-4xl font-bold leading-tight text-white sm:text-5xl">
          Which role best reflects where you are right now?
        </h1>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-slate-300">
          Roles change, sometimes in the same week or the same piece of work. Pick the one that fits you today, by its
          note or its ring, and you will see where to go next. No role matters more than another; all of them are needed.
        </p>

        <figure className="mt-10 rounded-3xl border border-slate-800 bg-[#141a13] p-4 sm:p-8">
          <RoleRings roles={ROLES} />
          <figcaption className="mt-6 border-t border-slate-800 pt-4 text-sm leading-relaxed text-slate-400">
            Rings and roles from{' '}
            <a href={ROLE_SOURCE.pdf} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline hover:text-cyan-200">
              “{ROLE_SOURCE.title}”
            </a>
            , by{' '}
            {ROLE_SOURCE.authorUrl ? (
              <a href={ROLE_SOURCE.authorUrl} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline hover:text-cyan-200">
                {ROLE_SOURCE.author}
              </a>
            ) : (
              <span className="text-slate-200">{ROLE_SOURCE.author}</span>
            )}{' '}
            of{' '}
            <a href={ROLE_SOURCE.producerUrl} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline hover:text-cyan-200">
              {ROLE_SOURCE.producer}
            </a>{' '}
            for {ROLE_SOURCE.programme}, inspired by{' '}
            <a href={ROLE_SOURCE.inspiredByUrl} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline hover:text-cyan-200">
              {ROLE_SOURCE.inspiredBy}
            </a>
            . The quoted sentence on each role is theirs. We redrew the graphic and added the next steps on this site.
          </figcaption>
        </figure>
      </section>

      <section className="border-t border-slate-800 bg-slate-900/40">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-white">Why ask this at all</h2>
            <p className="mt-3 leading-relaxed text-slate-300">
              The exercise comes from network weaving: a moment at the start of a meeting or a piece of shared work to
              notice which role you are in right now. It helps you set expectations for yourself and lets others know
              what to expect of you. As {ROLE_SOURCE.producer} puts it:
            </p>
            <blockquote className="mt-4 border-l-4 border-[#ddb25e] pl-4 italic text-slate-200">
              “There is no role more important than the other, all are needed if an idea is to become manifest in the
              real world.”
            </blockquote>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Uncertain is a real answer</h2>
            <p className="mt-3 leading-relaxed text-slate-300">
              There are always more things to be part of than we have room for. If you are not sure why you are here,
              take the time to find out. Knowing where you put your energy is good for you and for the people you
              work with.
            </p>
            <p className="mt-4">
              <a
                href={ROLE_SOURCE.pdf}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex rounded-lg border border-cyan-800 px-4 py-2 text-sm font-semibold text-cyan-100 hover:bg-cyan-950"
              >
                See {ROLE_SOURCE.producer}’s original (PDF) ↗
              </a>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
