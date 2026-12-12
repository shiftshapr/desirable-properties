import 'server-only';
import { ensureDpSchema } from '@/lib/dp-db';
import type { SessionVideo } from '@/lib/sessions/session-video-core';

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

/** The session's meeting video, or null (none yet, or no database). */
export async function getSessionVideo(slug: string): Promise<SessionVideo | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  const r = await pool.query(`SELECT slug, youtube_id, title, updated_at FROM dp_session_video WHERE slug = $1`, [slug]);
  const row = r.rows[0];
  return row ? { slug: String(row.slug), youtubeId: String(row.youtube_id), title: row.title == null ? null : String(row.title), updatedAt: iso(row.updated_at) } : null;
}

/** Sets (or replaces) the session's video. */
export async function saveSessionVideo(slug: string, youtubeId: string, title: string | null, by: string): Promise<SessionVideo | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  await pool.query(
    `INSERT INTO dp_session_video (slug, youtube_id, title, updated_by, updated_at) VALUES ($1,$2,$3,$4, clock_timestamp())
     ON CONFLICT (slug) DO UPDATE SET youtube_id = EXCLUDED.youtube_id, title = EXCLUDED.title,
       updated_by = EXCLUDED.updated_by, updated_at = clock_timestamp()`,
    [slug, youtubeId, title, by],
  );
  return getSessionVideo(slug);
}

/** Takes the session's video off its page (a removal request). True if there was one. */
export async function removeSessionVideo(slug: string): Promise<boolean | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  const r = await pool.query(`DELETE FROM dp_session_video WHERE slug = $1`, [slug]);
  return (r.rowCount ?? 0) > 0;
}
