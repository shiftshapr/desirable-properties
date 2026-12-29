import { decodeJwt } from 'jose';

/** True when the stored Web3Auth idToken has expired or expires within a minute (it lasts about an hour). */
export function signInTokenStale(idToken: string | undefined | null): boolean {
  if (!idToken) return false;
  try {
    const exp = Number(decodeJwt(idToken).exp || 0);
    return exp > 0 && exp * 1000 < Date.now() + 60_000;
  } catch {
    return false;
  }
}
