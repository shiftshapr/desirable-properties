'use client';

import { refreshSessionIdToken } from '@/lib/web3auth-login';

/**
 * fetch() that renews the site's Web3Auth sign-in once when the server answers 401. The session cookie lasts 24 h
 * but the Web3Auth idToken it carries for Gov Hub expires after about an hour; Gov Hub then treats the member as
 * signed out (owner, 18 Dec 2026: steering members saw no buttons and approvals failed).
 */
export async function fetchWithFreshSignIn(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (res.status !== 401) return res;
  const refreshed = await refreshSessionIdToken().catch(() => false);
  return refreshed ? fetch(url, init) : res;
}
