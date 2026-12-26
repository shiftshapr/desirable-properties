import Link from 'next/link';
import type { Metadata } from 'next';
import ContributionActivityClient from './ContributionActivityClient';
import { readSession } from '@/lib/auth-session';
import { isEmailAdmin } from '@/lib/dp-admin-auth';
import { hermesUpstreamHeaders } from '@/lib/hermes-proxy';
import { getHermesChatUrl } from '@/lib/web3auth-config';
import { contributionRows, contributionSummary } from '@/lib/contribution-activity';
import { swr } from '@/lib/swr-cache';

export const metadata: Metadata = {
  title: 'Contribution activity · Desirable Properties Challenge',
  description:
    'Published Discuss patches, inserts, and comments across Desirable Properties book pages.',
};

export const dynamic = 'force-dynamic';

async function fetchContributionActivity(session?: {
  verifierId: string;
  email?: string | null;
  idToken: string;
} | null) {
  const upstreamUrl = new URL(`${getHermesChatUrl()}/api/hermes/contribution-activity`);
  upstreamUrl.searchParams.set('scope', 'all');

  const headers: Record<string, string> = { ...hermesUpstreamHeaders() };
  let isAdmin = false;

  if (session) {
    upstreamUrl.searchParams.set('verifierId', session.verifierId);
    const email = String(session.email || session.verifierId || '').trim().toLowerCase();
    isAdmin = email ? await isEmailAdmin(email) : false;
    if (isAdmin) {
      upstreamUrl.searchParams.set('admin', '1');
      headers['X-Hermes-Admin-Email'] = email;
      headers['X-Hermes-Id-Token'] = session.idToken;
    } else {
      upstreamUrl.searchParams.set('public', '1');
    }
  } else {
    upstreamUrl.searchParams.set('public', '1');
  }

  // The public view (everyone who is not an admin) is the same for all, so it is cached in memory (fresh 2 min,
  // then stale while one refresh runs). The upstream call can take up to 30 s; admins always read live.
  const read = () => readActivity(upstreamUrl.toString(), headers, isAdmin);
  if (isAdmin) return read();
  return swr('contribution-activity:public', read, { freshMs: 2 * 60_000, isBad: (r) => !r.ok });
}

async function readActivity(url: string, headers: Record<string, string>, isAdmin: boolean) {
  const upstream = await fetch(url, {
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    return { ok: false as const, error: data.error || 'Could not load contribution activity' };
  }
  return {
    ok: true as const,
    rows: contributionRows(data.rows, { admin: isAdmin }),
    summary: contributionSummary(data.summary),
    isAdmin,
    showContributors: true,
  };
}

export default async function ContributionActivityPage() {
  const session = await readSession();
  const data = await fetchContributionActivity(session);

  if (!data.ok) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-2xl font-bold text-white">Contribution activity unavailable</h1>
        <p className="mt-3 text-slate-300">{data.error}</p>
        <Link href="/" className="mt-6 inline-block text-cyan-300 hover:text-cyan-200">
          Back to home →
        </Link>
      </div>
    );
  }

  return (
    <ContributionActivityClient
      initialRows={data.rows}
      initialSummary={data.summary}
      isAdmin={data.isAdmin}
      showContributors={data.showContributors}
      initialScope="all"
    />
  );
}
