'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { refreshSessionIdToken } from '@/lib/web3auth-login';

const GUARD_KEY = 'v11-steering-signin-refresh';

/**
 * Rendered on /steering when the stored Web3Auth idToken has expired (the page then loaded as if signed out: no
 * approve, reword or decline buttons). Renews the sign-in in the background and reloads the list once; a guard in
 * sessionStorage keeps a failed renewal from reloading in a loop.
 */
export default function V11SignInRefresh() {
  const router = useRouter();
  useEffect(() => {
    let last = 0;
    try {
      last = Number(window.sessionStorage.getItem(GUARD_KEY) || 0);
    } catch {
      // storage unavailable: still try once
    }
    if (Date.now() - last < 60_000) return;
    try {
      window.sessionStorage.setItem(GUARD_KEY, String(Date.now()));
    } catch {
      // ignore
    }
    refreshSessionIdToken()
      .then((ok) => {
        if (ok) router.refresh();
      })
      .catch(() => {});
  }, [router]);
  return null;
}
