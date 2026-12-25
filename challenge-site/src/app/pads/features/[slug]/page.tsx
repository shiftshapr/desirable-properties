import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import LearningPadEmbed from '@/components/pads/LearningPadEmbed';
import { GovHubPadCanopi } from '@/components/pads/PadCanopi';
import { featurePadHref, getFeaturePad } from '@/data/feature-pads';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { pageOpenGraph } from '@/lib/site-metadata';

/**
 * A feature pad (a Gov Hub pad about one feature or idea), shown on this site with Gov Hub's own pad script, as the
 * learning pads are (LearningPadEmbed mounts any pad). The content is read from this environment's Gov Hub when the
 * page opens, so a change to the pad in Gov Hub shows here without a deploy. Rendered per request so GOVHUB_BASE_URL
 * is read at runtime, not baked in at build time.
 */
export const dynamic = 'force-dynamic';

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const pad = getFeaturePad(slug);
  if (!pad) return { title: 'Not found | Desirable Properties', robots: { index: false, follow: false } };
  const path = featurePadHref(pad.slug);
  return {
    title: `${pad.title} | Feature pad | Desirable Properties`,
    description: pad.description,
    alternates: { canonical: path },
    openGraph: pageOpenGraph({ title: pad.title, description: pad.description, path }),
  };
}

export default async function FeaturePadPage({ params }: { params: Params }) {
  const { slug } = await params;
  const pad = getFeaturePad(slug);
  if (!pad) notFound();
  const api = GOVHUB_PUBLIC_BASE_URL.replace(/\/$/, '');
  const govhubHref = `${api}/pads/${encodeURIComponent(pad.layer)}/${encodeURIComponent(pad.slug)}/`;
  return (
    <main className="mx-auto w-full min-w-0 max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-slate-400">
        <Link href="/pads" className="text-cyan-300 hover:text-cyan-200">
          Pads
        </Link>
        <span aria-hidden="true"> / </span>
        <span>Feature pad</span>
      </nav>
      <LearningPadEmbed api={api} layer={pad.layer} slug={pad.slug} govhubHref={govhubHref} />
      <GovHubPadCanopi layer={pad.layer} slug={pad.slug} />
    </main>
  );
}
