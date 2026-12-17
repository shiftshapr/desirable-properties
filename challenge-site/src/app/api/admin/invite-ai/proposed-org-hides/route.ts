import { NextResponse } from 'next/server';
import { requireDpAdminForGovHubProxy } from '@/lib/dp-admin-api';
import { readProposedOrgHideBundle } from '@/lib/dp-invite-proposed-org-hides.server';

/** Admin-only: org/non-person hide list loaded from server env (not from the public repo). */
export async function GET() {
  const auth = await requireDpAdminForGovHubProxy();
  if (!auth.ok) return auth.response;

  const bundle = readProposedOrgHideBundle();
  const entries = bundle.entries.map((row) => ({
    email: row.email,
    ...(row.reason ? { reason: row.reason } : {}),
  }));

  return NextResponse.json({
    ok: true,
    generated_at: bundle.generated_at || null,
    count: bundle.count || entries.length,
    entries,
  });
}