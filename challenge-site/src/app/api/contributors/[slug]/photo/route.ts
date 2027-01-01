import { fail, guarded, ok, owner, readJson } from '@/lib/contributors-api.server';
import { approveDraftPhoto, deletePhoto, getPhoto, MAX_PHOTO_BYTES, preparePhoto, savePhoto } from '@/lib/contributors.server';

/**
 * GET the photo on the page, or ?draft=1 the one waiting for the person's yes (theirs only).
 * PUT an image: the person's own choice, so it goes on the page. POST { action: 'approve' | 'discard' | 'remove' }.
 */
export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ slug: string }> };

export async function GET(request: Request, { params }: Ctx) {
  const { slug } = await params;
  return guarded(async () => {
    const draft = new URL(request.url).searchParams.get('draft') === '1';
    if (draft) {
      const who = await owner(slug);
      if ('response' in who) return who.response;
    }
    const image = await getPhoto(slug, draft ? 'draft' : 'public');
    if (!image) return fail(404, 'not_found', 'No photo.');
    return new Response(new Uint8Array(image), {
      headers: {
        'Content-Type': 'image/jpeg',
        'X-Content-Type-Options': 'nosniff',
        // Short, so a photo somebody removes is soon gone everywhere.
        'Cache-Control': draft ? 'private, no-store' : 'public, max-age=300',
      },
    });
  });
}

export async function PUT(request: Request, { params }: Ctx) {
  const { slug } = await params;
  return guarded(async () => {
    const who = await owner(slug);
    if ('response' in who) return who.response;
    // An image type on a PUT makes the browser ask first when another site sends it.
    if (!(request.headers.get('content-type') || '').startsWith('image/')) return fail(415, 'bad_type', 'Please choose a picture.');
    if (Number(request.headers.get('content-length') || 0) > MAX_PHOTO_BYTES) return fail(413, 'too_large', 'Please choose a picture under 10 MB.');
    const bytes = Buffer.from(await request.arrayBuffer());
    if (bytes.length > MAX_PHOTO_BYTES) return fail(413, 'too_large', 'Please choose a picture under 10 MB.');
    const image = await preparePhoto(bytes);
    if (!image) return fail(400, 'bad_image', 'That file could not be read as a picture. A JPEG or PNG works best.');
    await savePhoto(slug, 'public', image, 'own');
    await deletePhoto(slug, 'draft');
    return ok();
  });
}

export async function POST(request: Request, { params }: Ctx) {
  const { slug } = await params;
  return guarded(async () => {
    const who = await owner(slug);
    if ('response' in who) return who.response;
    const body = await readJson(request);
    if (body?.action === 'approve') return (await approveDraftPhoto(slug)) ? ok() : fail(404, 'not_found', 'There is no photo waiting.');
    if (body?.action === 'discard') await deletePhoto(slug, 'draft');
    else if (body?.action === 'remove') await deletePhoto(slug, 'public');
    else return fail(400, 'bad_action', 'Unknown action.');
    return ok();
  });
}
