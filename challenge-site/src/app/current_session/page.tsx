import { redirect } from 'next/navigation';
import { currentSession } from '@/lib/current-session';

/**
 * desirableproperties.org/current_session: a fixed link (for pinned messages, slides, emails) that always opens the
 * current community session's page. It follows the same rule as the menu's "Current session" link
 * (src/lib/current-session.ts), worked out on every request, so it moves to the next session on its own.
 */
export const dynamic = 'force-dynamic';

export default function CurrentSessionLink() {
  redirect(currentSession().href);
}
