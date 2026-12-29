import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { readPrototype } from '@/lib/session-ideas/store.server';
import { prototypeDocument } from '@/lib/session-ideas/versions';

/**
 * The clickable part of Claude's first version of an idea, linked from its pad. It runs in a frame with no access to this
 * site, no network and no way to move the page (sandbox plus the policy in prototypeDocument).
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'First version of an idea', robots: { index: false, follow: false } };

type Props = { params: Promise<{ slug: string; idea: string }> };

export default async function IdeaPrototypePage({ params }: Props) {
  const { slug, idea } = await params;
  const p = await readPrototype(slug, idea).catch(() => null);
  if (!p) notFound();
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 text-slate-100 sm:px-6">
      <p className="text-sm">
        <Link href={`/events/${slug}#idea-${idea}`} className="text-cyan-300 hover:text-cyan-200">The idea on the session page</Link>
      </p>
      <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">{p.title}</h1>
      <p className="mt-3 rounded-lg border border-amber-600/60 bg-amber-950/40 px-4 py-2 text-sm text-amber-100">
        A first version, made by Claude and not checked by anyone. Nothing you type or press here is sent or kept.
      </p>
      <iframe
        title={`First version: ${p.title}`}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        srcDoc={prototypeDocument(p.html)}
        className="mt-5 h-[75vh] w-full rounded-xl border border-slate-700 bg-white"
      />
      <p className="mt-5">
        <a href={`${p.padHref}#feedback`} className="inline-flex rounded-lg bg-cyan-300 px-5 py-2.5 font-semibold text-slate-950 no-underline hover:bg-cyan-200">
          Say what you would change
        </a>
      </p>
    </main>
  );
}
