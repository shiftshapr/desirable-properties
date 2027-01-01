import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cache, type ReactNode } from 'react';
import ContributorActions from '@/components/contributors/ContributorActions';
import ContributorPhoto from '@/components/contributors/ContributorPhoto';
import { BACKGROUNDS, creditParts, linkText } from '@/lib/contributors-core';
import { contributorPage, CONTRIBUTORS_VERSION, findContributor, slugForCanopiHandle } from '@/lib/contributors.server';
import { pageOpenGraph } from '@/lib/site-metadata';

/** One person credited in The Layered Web: how they contributed, and whatever they chose to add. */
export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ handle: string }> };

const load = cache(contributorPage);
const LINK = 'text-cyan-300 hover:text-cyan-200';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load((await params).handle);
  if (!page) return { title: 'Contributor – Desirable Properties', robots: { index: false } };
  const { person, profile } = page;
  const title = `${person.name}, contributor to The Layered Web`;
  const description = profile?.headline || `How ${person.name} contributed to The Layered Web: ${person.credits.join('; ')}.`.slice(0, 200);
  return {
    title: `${person.name} – Desirable Properties`,
    description,
    alternates: { canonical: `/p/${person.slug}` },
    openGraph: pageOpenGraph({ title, description, path: `/p/${person.slug}` }),
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      {children}
    </section>
  );
}

const Text = ({ children }: { children: string }) => <p className="mt-2 whitespace-pre-line break-words leading-relaxed text-slate-200">{children}</p>;

export default async function ContributorPage({ params }: Props) {
  const { handle } = await params;
  const page = await load(handle);
  if (!page) {
    if (!findContributor(handle)) {
      const lower = handle.toLowerCase();
      const slug = findContributor(lower)?.slug ?? (await slugForCanopiHandle(lower));
      if (slug) redirect(`/p/${slug}`);
    }
    notFound();
  }
  const { person, profile, canopiUrl, proposals, photoVersion, claimed } = page;
  return (
    <main className="mx-auto w-full min-w-0 max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-medium uppercase tracking-[0.15em] text-cyan-300">
        <Link href="/p" className="hover:text-cyan-200">Contributors to The Layered Web</Link>
      </p>
      <header className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
        <ContributorPhoto slug={person.slug} name={person.name} version={photoVersion} size="lg" />
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-bold text-white sm:text-4xl">{person.name}</h1>
          {profile?.headline ? <p className="mt-2 break-words text-lg text-slate-300">{profile.headline}</p> : null}
          {canopiUrl ? (
            <p className="mt-2 text-sm">
              <a href={canopiUrl} target="_blank" rel="noopener noreferrer" className={LINK}>Canopi profile</a>
            </p>
          ) : null}
        </div>
      </header>
      <ContributorActions slug={person.slug} name={person.name} claimed={claimed} />

      {profile?.bio ? <Section title="About"><Text>{profile.bio}</Text></Section> : null}
      {profile?.brings ? <Section title="What I bring"><Text>{profile.brings}</Text></Section> : null}

      <Section title="Contributions to the book">
        <ul className="mt-3 space-y-2">
          {person.credits.map((c) => (
            <li key={c} className="rounded-lg border border-slate-800 bg-slate-900/40 px-4 py-3 text-slate-200">
              {creditParts(c).map((p, i) => (p.href ? <Link key={i} href={p.href} className={LINK}>{p.text}</Link> : <span key={i}>{p.text}</span>))}
            </li>
          ))}
        </ul>
        {proposals.length ? (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-slate-300 hover:text-cyan-200">
              {proposals.length === 1 ? 'Read the adopted proposal' : `Read the ${proposals.length} adopted proposals`}
            </summary>
            <ul className="mt-2 flex flex-wrap gap-2">
              {proposals.map((p, i) => {
                const where = p.dp ? `DP${p.dp}` : (p.section || '').replace(/^the /, '');
                const same = proposals.filter((q) => q.dp === p.dp && q.section === p.section);
                const label = same.length > 1 ? `${where}, ${same.indexOf(p) + 1} of ${same.length}` : where;
                return (
                  <li key={p.id || i} className="rounded-full border border-slate-700 px-3 py-1 text-slate-300">
                    {p.href ? <a href={p.href} target="_blank" rel="noopener noreferrer" className={LINK}>{label}</a> : label}
                  </li>
                );
              })}
            </ul>
          </details>
        ) : null}
        <p className="mt-3 text-xs text-slate-500">Credits as printed in Version {CONTRIBUTORS_VERSION}.</p>
      </Section>

      {profile?.next ? <Section title="What I would like to work on next"><Text>{profile.next}</Text></Section> : null}
      {profile?.background.length ? (
        <Section title="Background">
          <ul className="mt-2 flex flex-wrap gap-2">
            {profile.background.map((b) => <li key={b} className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300">{BACKGROUNDS[b]}</li>)}
          </ul>
        </Section>
      ) : null}
      {profile?.links.length ? (
        <Section title="Links">
          <ul className="mt-2 space-y-1">
            {profile.links.map((l) => (
              <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer nofollow ugc" className={`${LINK} break-words`}>{linkText(l)}</a></li>
            ))}
          </ul>
        </Section>
      ) : null}

      <p className="mt-10 border-t border-slate-800 pt-4 text-sm text-slate-400">
        Is something wrong, or would you rather not have this page?{' '}
        <Link href="/acknowledgements/request" className={LINK}>Tell us</Link>. If it is yours, you can also take it down yourself under Edit your page.
      </p>
    </main>
  );
}
