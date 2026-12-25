import { Suspense } from 'react';
import CanopiWebEmbed from '@/components/canopi/CanopiWebEmbed';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { govHubPadUrl, padCanopiFromGovHub, sitePadCanopiOn } from '@/lib/pads/pad-canopi';

/** Canopi on a pad that lives in this repo, if its page is switched on (src/lib/pads/pad-canopi.ts). */
export function SitePadCanopi({ path }: { path: string }) {
  if (!sitePadCanopiOn(path)) return null;
  return (
    <Suspense fallback={null}>
      <CanopiWebEmbed />
    </Suspense>
  );
}

async function GovHubSwitch({ layer, slug }: { layer: string; slug: string }) {
  try {
    const r = await fetch(govHubPadUrl(GOVHUB_PUBLIC_BASE_URL, layer, slug), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 60 },
    });
    return r.ok && padCanopiFromGovHub(await r.json()) ? <CanopiWebEmbed /> : null;
  } catch {
    return null;
  }
}

/** Canopi on a pad that lives in Gov Hub, if its switch is on there. The page never waits for the answer. */
export function GovHubPadCanopi({ layer, slug }: { layer: string; slug: string }) {
  return (
    <Suspense fallback={null}>
      <GovHubSwitch layer={layer} slug={slug} />
    </Suspense>
  );
}
