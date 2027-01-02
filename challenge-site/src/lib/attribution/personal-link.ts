/**
 * A person's own link to one of our pages, so that whoever joins by it is credited to them: the pattern of Canopi's
 * app/lib/referralLink.ts (Daveed, 2027-01-01). The link carries the sender's Canopi account id as ?ref=<uuid>, or as
 * canopi_ref when ?ref= already holds a message tag (inv-whatsapp, em-1122-closes). middleware.ts keeps it
 * (attribution-core.ts); the sign-in records it. Pure: scripts/referrals.test.mjs drives it.
 */
import { parseReferrer } from '@/lib/attribution/attribution-core';

const OUR_HOST_RE = /(^|\.)desirableproperties\.org$/i;
const OUR_URL_RE = /https:\/\/(?:[a-z0-9-]+\.)?desirableproperties\.org(?:\/[A-Za-z0-9\-._~%!$&'*+=:@/?#]*)?/gi;

/** `url` with the sender on it. Unchanged when nobody is signed in, or when it is not a page of ours. */
export function personalUrl(url: string, canopiUserId: string | null | undefined): string {
  const id = parseReferrer(canopiUserId);
  if (!id) return url;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return url;
  }
  if (!OUR_HOST_RE.test(u.hostname)) return url;
  u.searchParams.set(u.searchParams.has('ref') ? 'canopi_ref' : 'ref', id);
  return u.toString();
}

/** Ready-made post text with the sender on each of our links. */
export function personalText(text: string, canopiUserId: string | null | undefined): string {
  if (!parseReferrer(canopiUserId)) return text;
  return text.replace(OUR_URL_RE, (match) => {
    const end = /[.,!:?']+$/.exec(match)?.[0] ?? '';
    return personalUrl(match.slice(0, match.length - end.length), canopiUserId) + end;
  });
}
