'use client';

import { useAuth } from '@/lib/auth-context';
import { personalText, personalUrl } from '@/lib/attribution/personal-link';

/** Share links and texts that credit the signed-in person. Signed out, everything stays as it is. */
export function usePersonalLink() {
  const id = useAuth().user?.canopiUserId ?? null;
  return { id, url: (u: string) => personalUrl(u, id), text: (t: string) => personalText(t, id) };
}
