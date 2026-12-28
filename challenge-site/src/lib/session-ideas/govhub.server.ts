import 'server-only';
import { govhubInternalApiSecret } from '@/lib/support-hermes-auth';
import { getGovHubProxyBaseUrl } from '@/lib/web3auth-config';

/**
 * The one way this site opens or closes a pad on Gov Hub: POST /api/pads/session-ideas/<step>/ (Gov Hub's
 * docs/PADS-FROM-SESSION-IDEAS.md), as the DP admin the pads belong to. Same credentials as the pad-votes admin proxy.
 */
type Got = { ok: true; slug: string; path: string; open: boolean } | { ok: false; error: string };

export async function govHubPad(step: 'open' | 'close' | 'reopen', body: Record<string, unknown>): Promise<Got> {
  const secret = (process.env.GOVHUB_HERMES_API_KEY || '').trim() || govhubInternalApiSecret();
  const email = (process.env.PAD_VOTES_GOVHUB_ADMIN_EMAIL || process.env.DP_ADMIN_EMAILS || '').split(',')[0].trim().toLowerCase();
  if (!secret || !email) return { ok: false, error: 'Gov Hub is not configured on this site' };
  try {
    const res = await fetch(`${getGovHubProxyBaseUrl()}/api/pads/session-ideas/${step}/`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${secret}`, 'X-DP-Admin-Email': email },
      body: JSON.stringify(body),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await res.json().catch(() => ({}))) as { pad?: { slug?: string; path?: string; open?: boolean }; error?: string };
    const pad = data.pad;
    if (!res.ok || !pad?.slug || !/^\/pads\/[a-z0-9-]+\/[a-z0-9-]+\/$/.test(pad.path ?? '')) {
      return { ok: false, error: `Gov Hub answered ${res.status}${data.error ? `: ${String(data.error).slice(0, 200)}` : ''}` };
    }
    // A pad somebody closed in the builder stays closed when it is asked for again.
    if (step !== 'close' && !pad.open) return { ok: false, error: 'the pad is closed on Gov Hub' };
    return { ok: true, slug: pad.slug, path: String(pad.path), open: Boolean(pad.open) };
  } catch (err) {
    return { ok: false, error: `Gov Hub did not answer (${err instanceof Error ? err.name : 'error'})` };
  }
}
