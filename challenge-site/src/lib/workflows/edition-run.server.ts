import 'server-only';
import { NextResponse } from 'next/server';
import { requireDpAdmin } from '@/lib/dp-admin-api';
import { govhubInternalApiSecret } from '@/lib/support-hermes-auth';
import { getGovHubProxyBaseUrl } from '@/lib/web3auth-config';
import { editionParam, readEditionRun } from '@/lib/workflows/edition-run';

const NO_STORE = { 'Cache-Control': 'no-store' };
const fail = (status: number, message: string) => NextResponse.json({ ok: false, message }, { status, headers: NO_STORE });

/** One call to Gov Hub's Cadence API for a book edition, as the signed-in DP admin. `write`: events or dates. */
export async function editionRunResponse(rawEdition: string, write?: { to: 'events' | 'dates'; body: unknown }): Promise<NextResponse> {
  const auth = await requireDpAdmin();
  if (!auth.ok) return auth.response;
  const edition = editionParam(rawEdition);
  if (!edition) return fail(400, 'Give the edition, for example 1.1.');
  // On production Gov Hub checks GOVHUB_HERMES_API_KEY first (see lib/pad-votes/govhub.server.ts).
  const secret = (process.env.GOVHUB_HERMES_API_KEY || '').trim() || govhubInternalApiSecret();
  if (!secret) return fail(500, 'This site has no Gov Hub secret, so it cannot read the workflow.');
  try {
    const res = await fetch(`${getGovHubProxyBaseUrl()}/api/v1/cadence/runs/dp-book-edition/${edition}/${write ? `${write.to}/` : ''}`, {
      method: write ? 'POST' : 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${secret}`,
        'X-DP-Admin-Email': auth.email.toLowerCase(),
        ...(write ? { 'Content-Type': 'application/json' } : {}),
      },
      body: write ? JSON.stringify(write.body) : undefined,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(25_000),
    });
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    const run = res.ok ? readEditionRun(data) : null;
    if (run) return NextResponse.json({ ok: true, ...run }, { headers: NO_STORE });
    if (res.status === 404 && !data?.error) return fail(502, 'Gov Hub does not have the edition workflow yet.');
    return fail(res.ok ? 502 : res.status, data?.error || `Gov Hub answered ${res.status}.`);
  } catch {
    return fail(502, 'Gov Hub did not answer. This page tries again every minute.');
  }
}
