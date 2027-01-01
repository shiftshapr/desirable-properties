import { fail, guarded, ok, owner, readJson, signedIn } from '@/lib/contributors-api.server';
import { readProfile } from '@/lib/contributors-core';
import { discardDraft, ownerView, publishProfile, saveOwnDraft, setHidden } from '@/lib/contributors.server';

/** A contributor's own page (/p/<slug>/edit): GET what only they may see; PUT { action, profile? } changes it. */
export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const { slug } = await params;
  return guarded(async () => {
    const who = await signedIn(slug);
    if ('response' in who) return who.response;
    const view = await ownerView(slug, who.session);
    return ok({ view });
  });
}

export async function PUT(request: Request, { params }: Ctx) {
  const { slug } = await params;
  return guarded(async () => {
    const who = await owner(slug);
    if ('response' in who) return who.response;
    const body = await readJson(request);
    if (!body) return fail(400, 'bad_request', 'The form could not be read.');
    if (body.action === 'publish' || body.action === 'draft') {
      const read = readProfile(body.profile);
      if (!read.ok) return fail(400, 'bad_profile', read.message);
      await (body.action === 'publish' ? publishProfile : saveOwnDraft)(slug, read.profile);
    } else if (body.action === 'discard') await discardDraft(slug);
    else if (body.action === 'hide' || body.action === 'show') await setHidden(slug, body.action === 'hide');
    else return fail(400, 'bad_action', 'Unknown action.');
    return ok({ view: await ownerView(slug, who.session) });
  });
}
