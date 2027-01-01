import { readSession } from '@/lib/auth-session';
import { guarded, ok } from '@/lib/contributors-api.server';
import { pageOf } from '@/lib/contributors.server';

/** The signed-in person's own contributor page, for /account. */
export const dynamic = 'force-dynamic';

export async function GET() {
  return guarded(async () => {
    const session = await readSession();
    return ok({ slug: session ? await pageOf(session) : null });
  });
}
