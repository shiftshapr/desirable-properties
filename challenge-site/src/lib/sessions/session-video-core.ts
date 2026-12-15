/**
 * The meeting video of a community session (Daveed, 7 Dec 2026): box2 downloads the Zoom recording after the meeting,
 * trims it, posts it on YouTube and records the video id here. The session page shows the video at the top from the
 * end of the meeting until community verification closes; after that the ballot takes the top, and the video moves
 * down into the record.
 */

export type SessionVideo = { slug: string; youtubeId: string; title: string | null; updatedAt: string };

const ID = /^[A-Za-z0-9_-]{11}$/;

/** A YouTube video id from an id or a watch / youtu.be / embed / shorts / live URL; null if it is not one. */
export function youtubeIdFrom(input: string): string | null {
  const v = input.trim();
  if (ID.test(v)) return v;
  let url: URL;
  try {
    url = new URL(v);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = url.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = url.searchParams.get('v');
    const m = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/);
    if (!id && m) id = m[1];
  }
  return id && ID.test(id) ? id : null;
}

/** Problems with a video record from box2 or /admin; empty when it can be saved. */
export function checkVideoInput(body: unknown, knownSlugs: readonly string[]): { problems: string[]; slug?: string; youtubeId?: string; title?: string | null } {
  const b = (body ?? {}) as Record<string, unknown>;
  const problems: string[] = [];
  const slug = typeof b.slug === 'string' ? b.slug.trim() : '';
  if (!knownSlugs.includes(slug)) problems.push('Unknown session slug.');
  const raw = typeof b.youtube === 'string' ? b.youtube : typeof b.youtubeId === 'string' ? b.youtubeId : '';
  const youtubeId = youtubeIdFrom(raw);
  if (!youtubeId) problems.push('youtube must be a YouTube video id or link.');
  const title = typeof b.title === 'string' && b.title.trim() ? b.title.trim().slice(0, 200) : null;
  return problems.length || !youtubeId ? { problems } : { problems, slug, youtubeId, title };
}

/**
 * Whether the video sits at the top of the session page: from the end of the meeting until community verification
 * closes. While the review has not opened (draft pending host approval), verification has not closed, so it stays on top.
 */
export function videoOnTop(now: Date, heldTo: string, verificationClosesAt: string | null | undefined): boolean {
  if (now < new Date(heldTo)) return false;
  if (!verificationClosesAt) return true;
  return now < new Date(verificationClosesAt);
}
