import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import WorkgroupCollabClient from '@/app/workgroups/[slug]/WorkgroupCollabClient';
import { fetchWorkgroupDpActivity } from '@/lib/activity-feed';
import type { NextStepsReadiness } from '@/components/workgroup/WorkgroupNextSteps';
import { READINESS_ITEMS } from '@/data/dp-process';
import { fetchDpReadiness } from '@/lib/v1-readiness.server';
import { getRequestedWorkgroupSlug } from '@/lib/dp-welcome-workgroup';
import { resolveAdminEmail } from '@/lib/dp-admin-auth';
import CommunityGroups from '@/components/community/CommunityGroups';
import { readSession } from '@/lib/auth-session';
import { extractDpId, GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { dpDetailHref } from '@/lib/dp-links';
import { isWorkgroupCollabEnabled } from '@/lib/workgroup-links.server';
import { workgroupGovHubHref } from '@/lib/workgroup-links';
import {
  fetchPublicWorkgroupMessages,
  fetchWorkgroupMembershipSnapshot,
} from '@/lib/workgroup-membership.server';
import { fetchWorkgroupRoster } from '@/lib/workgroup-members-roster.server';
import { enrichWorkgroupRosterWithCanopi } from '@/lib/workgroup-roster-canopi.server';
import type { WorkgroupCollabSummary, WorkgroupMessage } from '@/lib/workgroup-collab-types';

/** Membership is session-specific; never ISR-cache this page shell. */
export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ joined?: string }>;
};

async function fetchWorkgroup(
  slug: string,
  idToken?: string | null,
): Promise<WorkgroupCollabSummary | null> {
  try {
    const headers: HeadersInit = { Accept: 'application/json' };
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    const res = await fetch(
      `${GOVHUB_PUBLIC_BASE_URL}/api/workgroups/by-slug/${encodeURIComponent(slug)}/`,
      { next: { revalidate: 60 }, headers },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as WorkgroupCollabSummary;
    if (!data?.id || !data?.name) return null;
    return {
      ...data,
      slug: data.slug || slug,
    };
  } catch {
    return null;
  }
}

/** This DP's readiness items that do not pass yet, for the Next steps tab. */
async function fetchOpenReadiness(dpId: string | null): Promise<NextStepsReadiness | null> {
  if (!dpId) return null;
  const dp = await fetchDpReadiness(dpId).catch(() => null);
  if (!dp) return null;
  return {
    passed: dp.passed,
    total: READINESS_ITEMS.length,
    open: READINESS_ITEMS.filter((item) => dp.checks[item.key]?.pass === false).map((item) => ({
      key: item.key,
      label: item.label,
      due: item.due,
      detail: dp.checks[item.key]?.detail || '',
      manual: item.check === 'manual',
    })),
  };
}

async function fetchTeaserMessages(workgroupId: string): Promise<WorkgroupMessage[]> {
  return (await fetchPublicWorkgroupMessages(workgroupId)) ?? [];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug: raw } = await params;
  const slug = getRequestedWorkgroupSlug(raw);
  if (!slug) return { title: 'Workgroup · Desirable Properties Challenge' };
  const wg = await fetchWorkgroup(slug);
  return {
    title: wg ? `${wg.name} · Workgroup` : 'Workgroup · Desirable Properties Challenge',
    description: wg?.description
      ? String(wg.description).slice(0, 160)
      : 'Co-edit a Desirable Property: decide proposals for Version 1.0, propose changes, and chat with the workgroup.',
  };
}

export default async function WorkgroupCollabPage({ params, searchParams }: PageProps) {
  const { slug: raw } = await params;
  const { joined } = await searchParams;
  const slug = getRequestedWorkgroupSlug(raw);
  if (!slug) notFound();
  const justJoined = joined === '1' || joined === 'true';

  if (!(await isWorkgroupCollabEnabled())) {
    redirect(workgroupGovHubHref(slug));
  }

  const [session, cookieStore] = await Promise.all([readSession(), cookies()]);
  const isDpAdmin = Boolean(await resolveAdminEmail(cookieStore));

  const workgroup = await fetchWorkgroup(slug, session?.idToken);
  if (!workgroup) notFound();

  const joinHref = workgroupGovHubHref(workgroup.slug, 'join');
  const dpId = extractDpId(workgroup.name);
  const dpDetailHrefValue = dpId ? dpDetailHref(dpId, `/workgroups/${workgroup.slug}`) : null;
  // These Gov Hub / Canopi reads don't depend on each other, so they run together (they used to run one after
  // another, adding up their waits; Daveed, 19 Dec 2026: no page should wait on slow live reads in a row).
  const [membership, initialActivity, roster, readiness] = await Promise.all([
    fetchTeaserMessages(workgroup.id).then((teaserMessages) =>
      fetchWorkgroupMembershipSnapshot(workgroup.id, { teaserMessages }),
    ),
    fetchWorkgroupDpActivity({
      workgroupId: workgroup.id,
      workgroupSlug: workgroup.slug,
      workgroupName: workgroup.name,
      dpId,
      draftRef: workgroup.document_draft_ref || null,
      draftLabel: workgroup.document_label || null,
      limit: 40,
    }),
    fetchWorkgroupRoster(workgroup.id).then(enrichWorkgroupRosterWithCanopi),
    fetchOpenReadiness(dpId),
  ]);
  const initialMessages = membership.messages;

  return (
    <main className="border-b border-slate-800">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <Suspense
          fallback={
            <div className="text-slate-400">Loading workgroup…</div>
          }
        >
          <WorkgroupCollabClient
            workgroup={workgroup}
            initialMessages={initialMessages}
            joinHref={joinHref}
            dpId={dpId}
            dpDetailHref={dpDetailHrefValue}
            initialActivity={initialActivity}
            initialIsMember={membership.isMember}
            initialMembershipResolved={membership.membershipResolved}
            initialCanPost={membership.canPost}
            initialIsDpAdmin={isDpAdmin}
            initialCanEdit={Boolean(workgroup.can_edit)}
            justJoined={justJoined}
            initialMembers={roster}
            readiness={readiness}
          />
        </Suspense>
        <CommunityGroups
          returnTo={`/workgroups/${workgroup.slug}#community-groups`}
          heading="Community chat"
          className="mt-10"
        />
      </div>
    </main>
  );
}
