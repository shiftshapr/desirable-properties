'use client';

import Script from 'next/script';
import { useSearchParams } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { DP_CANOPI_EMBED_ID, canopiEmbedScriptForHost } from '@/lib/canopi-embed';

/** Hands v1.js the link this visitor came by, for a sign-up in the sidebar: the cookie is HttpOnly and v1.js only sees
 *  a link on the page it landed on (canopi docs/referral-attribution/SIGNUP_PARAMS.md). */
async function passReferral() {
  try {
    const r = (await (await fetch('/api/auth/canopi/referral', { cache: 'no-store' })).json()) as { refToken?: string; ref?: string };
    const embed = (window as Window & { CanopiEmbed?: { setReferral?: (r: { refToken?: string; ref?: string }) => unknown } }).CanopiEmbed;
    if (r.refToken || r.ref) embed?.setReferral?.(r);
  } catch {
    // The credit is lost, nothing else.
  }
}

const noSubscribe = () => () => {};

/**
 * Canopi Discuss web-embed — one script tag, no publisher bridge.
 * Page targeting and domain whitelist: canopi.live admin for embed instance.
 * When ?canopiRoom=<uuid> is present, v1.js opens the Rooms tab and room.
 * Each post names its provenance level (sealed, signed, witnessed) unless the reader chose otherwise in Settings.
 * The script comes from the Canopi the site signs in against: staging hosts use staging Canopi.
 */
export default function CanopiWebEmbed() {
  const searchParams = useSearchParams();
  const canopiRoom = (searchParams.get('canopiRoom') || '').trim();
  const autoOpen = canopiRoom ? 'rooms' : 'discuss';
  // Known only in the browser; the script loads after hydration anyway (afterInteractive).
  const hostname = useSyncExternalStore(noSubscribe, () => window.location.hostname, () => '');
  if (!hostname) return null;

  return (
    <Script
      src={canopiEmbedScriptForHost(hostname)}
      data-canopi-id={DP_CANOPI_EMBED_ID}
      data-canopi-theme="dark"
      data-canopi-provenance="marks"
      data-canopi-auth-session="/api/auth/canopi/embed-session"
      data-canopi-auth-refresh="/api/auth/canopi/refresh-embed"
      data-canopi-auto-open={autoOpen}
      strategy="afterInteractive"
      onReady={() => void passReferral()}
    />
  );
}
