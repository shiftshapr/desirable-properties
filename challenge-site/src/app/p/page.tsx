import type { Metadata } from 'next';
import Link from 'next/link';
import ContributorPhoto from '@/components/contributors/ContributorPhoto';
import { CONTRIBUTORS_VERSION, listContributors } from '@/lib/contributors.server';
import { pageOpenGraph } from '@/lib/site-metadata';

const DESCRIPTION = 'The people credited in The Layered Web, and what each of them contributed.';

export const metadata: Metadata = {
  title: 'Contributors – Desirable Properties',
  description: DESCRIPTION,
  alternates: { canonical: '/p' },
  openGraph: pageOpenGraph({ title: 'Contributors to The Layered Web', description: DESCRIPTION, path: '/p' }),
};

export const dynamic = 'force-dynamic';

export default async function ContributorsPage() {
  const people = (await listContributors()).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return (
    <main className="mx-auto w-full min-w-0 max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-medium uppercase tracking-[0.15em] text-cyan-300">The Layered Web</p>
      <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Contributors</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-300">
        {`The people credited in Version ${CONTRIBUTORS_VERSION} of the book, by first name. If you are one of them, open your page and choose `}
        &ldquo;This is me&rdquo; to add your photo and what you bring.
      </p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {people.map((p) => (
          <li key={p.slug}>
            <Link href={`/p/${p.slug}`} className="flex h-full items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4 hover:border-cyan-700">
              <ContributorPhoto slug={p.slug} name={p.name} version={p.photoVersion} size="sm" />
              <span className="min-w-0">
                <span className="block font-semibold text-white">{p.name}</span>
                <span className="mt-0.5 line-clamp-2 block text-sm text-slate-400">{p.headline || p.credits[0]}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm text-slate-400">
        Missing, or is a name wrong?{' '}
        <Link href="/acknowledgements/request" className="text-cyan-300 hover:text-cyan-200">Ask for a change to the Acknowledgements</Link>.
      </p>
    </main>
  );
}
