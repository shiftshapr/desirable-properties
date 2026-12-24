import 'server-only';
import crypto from 'crypto';
import { PROJECT_STATUSES, type BuilderProject, type ProjectInput, type ProjectStatus } from '@/lib/builder-projects';
import { ensureDpSchema } from '@/lib/dp-db';

export type BuilderProjectRow = BuilderProject & {
  createdAt: string;
  contact: string;
  status: ProjectStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
};

const PER_ADDRESS_PER_HOUR = 5;
const ALL_PER_DAY = 100;
const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

const toProject = (row: Record<string, unknown>): BuilderProject => ({
  id: String(row.id),
  name: String(row.name),
  summary: String(row.summary),
  dps: (row.dps as unknown[]).map(Number),
  builder: String(row.builder || ''),
  repoUrl: String(row.repo_url || ''),
  linkUrl: String(row.link_url || ''),
});

/** Approved projects for /builders, newest first. Empty if the database is down: the page still works. */
export async function listApprovedProjects(): Promise<BuilderProject[]> {
  try {
    const pool = await ensureDpSchema();
    if (!pool) return [];
    const r = await pool.query(
      `SELECT id, name, summary, dps, builder, repo_url, link_url FROM dp_builder_project
        WHERE status = 'approved' ORDER BY created_at DESC LIMIT 200`,
    );
    return r.rows.map(toProject);
  } catch {
    return [];
  }
}

export function projectAddressKey(ip: string): string {
  return crypto.createHash('sha256').update(`builder-project:${ip || 'unknown'}`).digest('hex').slice(0, 32);
}

/** Stores a registration. Nothing shows on the page until an admin approves it. */
export async function createProject(
  input: ProjectInput,
  addressKey: string,
): Promise<{ ok: true; id: string } | { ok: false; error: 'no_database' | 'too_many' }> {
  const pool = await ensureDpSchema();
  if (!pool) return { ok: false, error: 'no_database' };
  const counts = await pool.query(
    `SELECT count(*) FILTER (WHERE address_key = $1 AND created_at > now() - interval '1 hour') AS mine,
            count(*) FILTER (WHERE created_at > now() - interval '1 day') AS everyone
       FROM dp_builder_project`,
    [addressKey],
  );
  if (Number(counts.rows[0].mine) >= PER_ADDRESS_PER_HOUR || Number(counts.rows[0].everyone) >= ALL_PER_DAY) {
    return { ok: false, error: 'too_many' };
  }
  const id = crypto.randomUUID();
  await pool.query(
    `INSERT INTO dp_builder_project (id, name, summary, dps, builder, repo_url, link_url, contact, address_key)
     VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9)`,
    [id, input.name, input.summary, JSON.stringify(input.dps), input.builder, input.repoUrl, input.linkUrl, input.contact, addressKey],
  );
  return { ok: true, id };
}

/** Admin: every registration, or those with one status. Null without a database. */
export async function listProjects(status?: string): Promise<BuilderProjectRow[] | null> {
  const pool = await ensureDpSchema();
  if (!pool) return null;
  const filter = (PROJECT_STATUSES as readonly string[]).includes(status || '') ? status : null;
  const r = await pool.query(
    `SELECT * FROM dp_builder_project WHERE ($1::text IS NULL OR status = $1) ORDER BY created_at DESC LIMIT 500`,
    [filter],
  );
  return r.rows.map((row) => ({
    ...toProject(row),
    createdAt: iso(row.created_at) || '',
    contact: String(row.contact || ''),
    status: row.status as ProjectStatus,
    reviewedBy: (row.reviewed_by as string) || null,
    reviewedAt: iso(row.reviewed_at),
  }));
}

export async function setProjectStatus(id: string, status: string, by: string): Promise<boolean | null> {
  if (!(PROJECT_STATUSES as readonly string[]).includes(status)) return false;
  const pool = await ensureDpSchema();
  if (!pool) return null;
  const r = await pool.query(
    `UPDATE dp_builder_project SET status = $2::text, reviewed_by = CASE WHEN $2::text = 'new' THEN NULL ELSE $3 END,
            reviewed_at = CASE WHEN $2::text = 'new' THEN NULL ELSE clock_timestamp() END WHERE id = $1`,
    [id, status, by],
  );
  return (r.rowCount ?? 0) > 0;
}
