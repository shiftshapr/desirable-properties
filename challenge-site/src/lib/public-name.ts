/**
 * Names safe to show publicly. Nobody is ever called a "user" (Daveed, 23 Dec 2026), so names an account got
 * automatically at sign-in are skipped: "user3", "participant3", "wallet_ab12", a wallet address, a phone number or an email address.
 * Mirrors services/public_names.py in Gov Hub.
 */
export const NEUTRAL_NAME = 'Participant';

const AUTO_NAME = /^((?:user|participant)([ _-]?\d+)?|(wallet|0x)[ _-]?[0-9a-z.…_-]*\d[0-9a-z.…_-]*)$/i;
const PHONE_CHARS = /^\+?[\d\s().-]+$/;

export function isPrivateOrAutoName(text: string): boolean {
  const s = text.trim();
  return s.includes('@') || AUTO_NAME.test(s) || (PHONE_CHARS.test(s) && s.replace(/\D/g, '').length >= 7);
}

/** The first candidate that reads as a name someone chose; `fallback` when there is none. */
export function publicName(candidates: ReadonlyArray<string | null | undefined>, fallback: string = NEUTRAL_NAME): string {
  for (const c of candidates) {
    const s = (c ?? '').trim();
    if (s && !isPrivateOrAutoName(s)) return s;
  }
  return fallback;
}
