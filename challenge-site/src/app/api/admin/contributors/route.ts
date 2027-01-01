import { requireDpAdmin } from '@/lib/dp-admin-api';
import { fail, guarded, ok, readJson } from '@/lib/contributors-api.server';
import { adminOverview, decideClaim, findContributor, releasePage } from '@/lib/contributors.server';

/** Admin: claims we could not match by ourselves, where each page stands, and the background count. */
export const dynamic = 'force-dynamic';

export async function GET() {
  return guarded(async () => {
    const auth = await requireDpAdmin();
    return auth.ok ? ok(await adminOverview()) : auth.response;
  });
}

/** PATCH { claimId, accept } decides a claim; PATCH { release: slug } frees a page taken by the wrong account. */
export async function PATCH(request: Request) {
  return guarded(async () => {
    const auth = await requireDpAdmin();
    if (!auth.ok) return auth.response;
    const body = await readJson(request);
    if (typeof body?.claimId === 'string' && typeof body.accept === 'boolean') {
      const done = await decideClaim(body.claimId, body.accept, auth.email);
      if (done === 'not_found') return fail(404, 'not_found', 'That claim was already decided.');
      if (done === 'taken') return fail(409, 'taken', 'Somebody already has this page. Release it first if that was a mistake.');
      return ok();
    }
    if (typeof body?.release === 'string' && findContributor(body.release)) {
      await releasePage(body.release);
      return ok();
    }
    return fail(400, 'bad_request', 'Nothing to do.');
  });
}
