import 'server-only';
import crypto from 'crypto';
import sharp from 'sharp';
import file from '@/data/contributors.json';
import type { HermesSession } from '@/lib/auth-session';
import { fetchCanopiUserProfile } from '@/lib/canopi-api';
import { buildCanopiProfileUrl, fetchCanopiProfileByEmail } from '@/lib/canopi-public-profile';
import {
  canopiNameMatches,
  countBackgrounds,
  nameKey,
  ownPage,
  publicProfile,
  type AccountCredit,
  type Contributor,
  type ContributorProfile,
} from '@/lib/contributors-core';
import { ensureDpSchema } from '@/lib/dp-db';
import { fetchGovHubUserEmails } from '@/lib/dp-govhub-user';
import { GOVHUB_PUBLIC_BASE_URL } from '@/lib/govhub';
import { publicName } from '@/lib/public-name';
import { fetchGovHubHermes } from '@/lib/support-hermes-auth';
import { swr } from '@/lib/swr-cache';
import { getGovHubProxyBaseUrl } from '@/lib/web3auth-config';

export const CONTRIBUTORS = file.people as Contributor[];
export const CONTRIBUTORS_VERSION = file.version;
export const findContributor = (slug: string): Contributor | null => CONTRIBUTORS.find((p) => p.slug === slug) ?? null;

export class NoDatabaseError extends Error {}

async function db() {
  const pool = await ensureDpSchema();
  if (!pool) throw new NoDatabaseError('The DP database is not configured.');
  return pool;
}

type Row = {
  slug: string;
  published: ContributorProfile | null;
  draft: ContributorProfile | null;
  draft_source: string | null;
  hidden: boolean;
  contact_email: string | null;
  owner_id: string | null;
  owner_canopi_id: string | null;
  owner_canopi_handle: string | null;
  owner_via: string | null;
};

async function row(slug: string): Promise<Row | null> {
  const pool = await db();
  const r = await pool.query(`SELECT * FROM dp_contributor_profile WHERE slug = $1`, [slug]);
  return (r.rows[0] as Row) ?? null;
}

// --- Gov Hub: accounts and adopted proposals behind each credit ---------------------------------------------------

export type AdoptedProposal = { id: string; dp: number | null; section: string | null; href: string | null };
type DirectoryEntry = { name: string; user_ids: string[]; proposals: { id: string; dp: number | null; section: string | null; document: string | null }[] };

/** Gov Hub's list, kept for 30 minutes for all pages together. Empty when Gov Hub is slow or down: the page then shows the printed credits. */
async function directory(): Promise<DirectoryEntry[]> {
  return swr<DirectoryEntry[]>(
    'contributors:directory',
    async () => {
      const res = await fetchGovHubHermes(`${getGovHubProxyBaseUrl()}/api/internal/dp/contributors`, {}, 25000);
      const data = res?.ok ? await res.json().catch(() => null) : null;
      return Array.isArray(data?.contributors) ? data.contributors : [];
    },
    { freshMs: 30 * 60_000, waitMs: 3000, fallback: [], isBad: (v) => !v.length },
  ).catch(() => []);
}

const entryFor = async (person: Contributor) => (await directory()).find((e) => nameKey(e.name) === nameKey(person.name)) ?? null;

/** The Canopi profile of somebody who has not been here yet: through their account's email, and only if it already shows the printed name. */
async function canopiBeforeClaim(person: Contributor): Promise<string | null> {
  const entry = await entryFor(person);
  if (!entry?.user_ids.length) return null;
  const found = await swr<{ url: string | null }>(
    `contributors:canopi:${person.slug}`,
    async () => {
      const emails = await fetchGovHubUserEmails(entry.user_ids);
      for (const email of emails.values()) {
        const profile = await fetchCanopiProfileByEmail(email);
        if (profile && canopiNameMatches(person.name, profile.displayName)) return { url: profile.profileUrl };
      }
      return { url: null };
    },
    { freshMs: 6 * 3600_000, waitMs: 2500, fallback: { url: null } },
  ).catch(() => ({ url: null }));
  return found.url;
}

// --- The public page ----------------------------------------------------------------------------------------------

export type ContributorPage = {
  person: Contributor;
  profile: ContributorProfile | null;
  canopiUrl: string | null;
  proposals: AdoptedProposal[];
  photoVersion: string | null;
  claimed: boolean;
};

/** Null when there is no such page, or the person took it down. */
export async function contributorPage(slug: string): Promise<ContributorPage | null> {
  const person = findContributor(slug);
  if (!person) return null;
  // If the database is down we cannot tell whether somebody took their page down, so this throws rather than show it.
  const r = process.env.DP_DATABASE_URL || process.env.DATABASE_URL ? await row(slug) : null;
  if (r?.hidden) return null;
  const profile = publicProfile(r?.published ?? null);
  const claimed = Boolean(r?.owner_id);
  // Once somebody has published their page, the Canopi link is their choice.
  const canopiUrl = r?.published
    ? r.published.showCanopi && r.owner_canopi_handle ? buildCanopiProfileUrl(r.owner_canopi_handle) : null
    : await canopiBeforeClaim(person);
  const proposals = ((await entryFor(person))?.proposals ?? []).map((p) => ({
    id: p.id,
    dp: p.dp,
    section: p.section,
    href: p.document ? `${GOVHUB_PUBLIC_BASE_URL}/doc/draft/${encodeURIComponent(p.document)}/#proposal-${encodeURIComponent(p.id)}` : null,
  }));
  return { person, profile, canopiUrl, proposals, photoVersion: r ? await photoVersion(slug, 'public') : null, claimed };
}

/** Everyone for /p, without the people who took their page down. */
export async function listContributors(): Promise<(Contributor & { headline: string; photoVersion: string | null })[]> {
  const configured = process.env.DP_DATABASE_URL || process.env.DATABASE_URL;
  const pool = configured ? await db() : null;
  const rows = pool
    ? (await pool.query(
        `SELECT p.slug, p.hidden, p.published->>'headline' AS headline, f.updated_at AS photo
           FROM dp_contributor_profile p LEFT JOIN dp_contributor_photo f ON f.slug = p.slug AND f.state = 'public'`,
      )).rows
    : [];
  const bySlug = new Map(rows.map((r) => [String(r.slug), r]));
  return CONTRIBUTORS.filter((p) => !bySlug.get(p.slug)?.hidden).map((p) => {
    const r = bySlug.get(p.slug);
    return { ...p, headline: String(r?.headline || ''), photoVersion: r?.photo ? String(new Date(r.photo).getTime()) : null };
  });
}

/** /p/<their Canopi handle> leads to their page too, once they have taken it and link Canopi. */
export async function slugForCanopiHandle(handle: string): Promise<string | null> {
  const pool = await ensureDpSchema().catch(() => null);
  if (!pool) return null;
  const r = await pool.query(
    `SELECT slug FROM dp_contributor_profile
      WHERE lower(owner_canopi_handle) = lower($1) AND NOT hidden AND published->>'showCanopi' = 'true'`,
    [handle],
  );
  return r.rows[0] ? String(r.rows[0].slug) : null;
}

// --- Whose page is it ---------------------------------------------------------------------------------------------

const isOwner = (r: Row | null, s: HermesSession) =>
  Boolean(r?.owner_id) && (r!.owner_id === s.userId || (Boolean(s.canopiUserId) && r!.owner_canopi_id === s.canopiUserId));

async function creditsOf(session: HermesSession): Promise<AccountCredit[]> {
  try {
    const res = await fetch(`${getGovHubProxyBaseUrl()}/api/dp/acknowledgements/credits/me/`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${session.idToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    const data = res.ok ? await res.json().catch(() => null) : null;
    return Array.isArray(data?.credits) ? data.credits : [];
  } catch {
    return [];
  }
}

async function setOwner(slug: string, s: { userId: string; canopiUserId?: string | null }, via: string): Promise<boolean> {
  const handle = s.canopiUserId ? (await fetchCanopiUserProfile(s.canopiUserId))?.handle ?? null : null;
  const pool = await db();
  const r = await pool.query(
    `INSERT INTO dp_contributor_profile (slug, owner_id, owner_canopi_id, owner_canopi_handle, owner_via, owned_at)
     VALUES ($1,$2,$3,$4,$5, clock_timestamp())
     ON CONFLICT (slug) DO UPDATE SET owner_id = EXCLUDED.owner_id, owner_canopi_id = EXCLUDED.owner_canopi_id,
       owner_canopi_handle = EXCLUDED.owner_canopi_handle, owner_via = EXCLUDED.owner_via, owned_at = clock_timestamp()
     WHERE dp_contributor_profile.owner_id IS NULL RETURNING slug`,
    [slug, s.userId, s.canopiUserId ?? null, handle, via],
  );
  return (r.rowCount ?? 0) > 0;
}

/** The page this account already has, if any. */
export async function pageOf(session: HermesSession): Promise<string | null> {
  const pool = await db();
  const r = await pool.query(
    `SELECT slug FROM dp_contributor_profile WHERE owner_id = $1 OR ($2::text IS NOT NULL AND owner_canopi_id = $2) LIMIT 1`,
    [session.userId, session.canopiUserId ?? null],
  );
  return r.rows[0] ? String(r.rows[0].slug) : null;
}

export type ClaimResult = 'yours' | 'review' | 'taken' | 'other_page';

/**
 * "This is me". Matched at once when Gov Hub lists the account under this name with credits it earned itself, or when
 * the address it signed in with is the one we hold for this person. Otherwise it waits for a check.
 */
export async function claimPage(slug: string, session: HermesSession, note: string): Promise<ClaimResult> {
  const person = findContributor(slug);
  if (!person) return 'taken';
  const current = await row(slug);
  if (isOwner(current, session)) return 'yours';
  const mine = await pageOf(session);
  if (mine) return 'other_page';
  if (!current?.owner_id) {
    const email = String(session.email || '').trim().toLowerCase();
    const byAddress = Boolean(email) && current?.contact_email === email;
    if (byAddress || ownPage(CONTRIBUTORS, await creditsOf(session))?.slug === slug) {
      if (await setOwner(slug, session, byAddress ? 'sign-in address' : 'Gov Hub credits')) return 'yours';
    }
  }
  const pool = await db();
  const open = await pool.query(`SELECT count(*) AS n FROM dp_contributor_claim WHERE account_id = $1 AND status = 'new'`, [session.userId]);
  if (Number(open.rows[0].n) < 3) {
    await pool.query(
      `INSERT INTO dp_contributor_claim (id, slug, account_id, account, note) VALUES ($1,$2,$3,$4::jsonb,$5) ON CONFLICT DO NOTHING`,
      [
        crypto.randomUUID(), slug, session.userId,
        JSON.stringify({ name: publicName([session.displayName, session.username]), email: session.email ?? null, canopiUserId: session.canopiUserId ?? null }),
        note,
      ],
    );
  }
  return current?.owner_id ? 'taken' : 'review';
}

// --- The person's own editing -------------------------------------------------------------------------------------

export type OwnerView = {
  slug: string;
  name: string;
  hidden: boolean;
  published: ContributorProfile | null;
  draft: ContributorProfile | null;
  draftSource: string | null;
  canopiHandle: string | null;
  photo: string | null;
  draftPhoto: string | null;
};

export async function ownerView(slug: string, session: HermesSession): Promise<OwnerView | null> {
  const r = await row(slug);
  const person = findContributor(slug);
  if (!r || !person || !isOwner(r, session)) return null;
  return {
    slug,
    name: person.name,
    hidden: r.hidden,
    published: r.published,
    draft: r.draft,
    draftSource: r.draft_source,
    canopiHandle: r.owner_canopi_handle,
    photo: await photoVersion(slug, 'public'),
    draftPhoto: await photoVersion(slug, 'draft'),
  };
}

export async function ownsPage(slug: string, session: HermesSession): Promise<boolean> {
  return isOwner(await row(slug), session);
}

/** Publishing replaces any draft: what the person pressed Publish on is what they saw. */
export async function publishProfile(slug: string, profile: ContributorProfile) {
  await (await db()).query(
    `UPDATE dp_contributor_profile SET published = $2::jsonb, draft = NULL, draft_source = NULL, updated_at = clock_timestamp() WHERE slug = $1`,
    [slug, JSON.stringify(profile)],
  );
}

export async function saveOwnDraft(slug: string, profile: ContributorProfile) {
  await (await db()).query(
    `UPDATE dp_contributor_profile SET draft = $2::jsonb, draft_source = 'own', updated_at = clock_timestamp() WHERE slug = $1`,
    [slug, JSON.stringify(profile)],
  );
}

export async function discardDraft(slug: string) {
  const pool = await db();
  await pool.query(`UPDATE dp_contributor_profile SET draft = NULL, draft_source = NULL, updated_at = clock_timestamp() WHERE slug = $1`, [slug]);
}

export async function setHidden(slug: string, hidden: boolean) {
  await (await db()).query(`UPDATE dp_contributor_profile SET hidden = $2, updated_at = clock_timestamp() WHERE slug = $1`, [slug, hidden]);
}

// --- Photos -------------------------------------------------------------------------------------------------------

export type PhotoState = 'public' | 'draft';
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

async function photoVersion(slug: string, state: PhotoState): Promise<string | null> {
  const r = await (await db()).query(`SELECT updated_at FROM dp_contributor_photo WHERE slug = $1 AND state = $2`, [slug, state]);
  return r.rows[0] ? String(new Date(r.rows[0].updated_at).getTime()) : null;
}

export async function getPhoto(slug: string, state: PhotoState): Promise<Buffer | null> {
  const r = await (await db()).query(
    `SELECT f.image FROM dp_contributor_photo f LEFT JOIN dp_contributor_profile p ON p.slug = f.slug
      WHERE f.slug = $1 AND f.state = $2 AND ($2 = 'draft' OR NOT COALESCE(p.hidden, false))`,
    [slug, state],
  );
  return (r.rows[0]?.image as Buffer) ?? null;
}

/** A 640 px square JPEG, turned upright, with every bit of metadata (place, camera) left out. Null when it is not a picture. */
export async function preparePhoto(bytes: Buffer): Promise<Buffer | null> {
  try {
    const img = sharp(bytes, { limitInputPixels: 60_000_000 });
    const { format } = await img.metadata();
    if (!format || !['jpeg', 'png', 'webp', 'heif', 'gif'].includes(format)) return null;
    return await img.rotate().resize(640, 640, { fit: 'cover', position: 'attention' }).flatten({ background: '#0f172a' }).jpeg({ quality: 86 }).toBuffer();
  } catch {
    return null;
  }
}

export async function savePhoto(slug: string, state: PhotoState, image: Buffer, source: string) {
  await (await db()).query(
    `INSERT INTO dp_contributor_photo (slug, state, image, source) VALUES ($1,$2,$3,$4)
     ON CONFLICT (slug, state) DO UPDATE SET image = EXCLUDED.image, source = EXCLUDED.source, updated_at = clock_timestamp()`,
    [slug, state, image, source],
  );
}

/** The person said yes to the photo in their draft. One statement, so the page never has neither. */
export async function approveDraftPhoto(slug: string): Promise<boolean> {
  const r = await (await db()).query(
    `WITH d AS (DELETE FROM dp_contributor_photo WHERE slug = $1 AND state = 'draft' RETURNING image, source)
     INSERT INTO dp_contributor_photo (slug, state, image, source) SELECT $1, 'public', image, source FROM d
     ON CONFLICT (slug, state) DO UPDATE SET image = EXCLUDED.image, source = EXCLUDED.source, updated_at = clock_timestamp()
     RETURNING slug`,
    [slug],
  );
  return (r.rowCount ?? 0) > 0;
}

export async function deletePhoto(slug: string, state: PhotoState) {
  await (await db()).query(`DELETE FROM dp_contributor_photo WHERE slug = $1 AND state = $2`, [slug, state]);
}

// --- Drafts made for people, and review (admins and the site's own jobs) -------------------------------------------

/** Put a draft in front of a person. Never public, and never over something they wrote or already published. */
export async function importDraft(
  slug: string,
  source: string,
  given: { profile?: ContributorProfile; photo?: Buffer },
): Promise<{ profile: boolean; photo: boolean }> {
  const pool = await db();
  const out = { profile: false, photo: false };
  if (given.profile) {
    const r = await pool.query(
      `INSERT INTO dp_contributor_profile (slug, draft, draft_source) VALUES ($1,$2::jsonb,$3)
       ON CONFLICT (slug) DO UPDATE SET draft = EXCLUDED.draft, draft_source = EXCLUDED.draft_source, updated_at = clock_timestamp()
       WHERE dp_contributor_profile.published IS NULL AND COALESCE(dp_contributor_profile.draft_source, '') <> 'own'
       RETURNING slug`,
      [slug, JSON.stringify(given.profile), source],
    );
    out.profile = (r.rowCount ?? 0) > 0;
  }
  if (given.photo && !(await photoVersion(slug, 'public'))) {
    await savePhoto(slug, 'draft', given.photo, source);
    out.photo = true;
  }
  return out;
}

export async function setContactEmail(slug: string, email: string | null) {
  await (await db()).query(
    `INSERT INTO dp_contributor_profile (slug, contact_email) VALUES ($1,$2)
     ON CONFLICT (slug) DO UPDATE SET contact_email = EXCLUDED.contact_email, updated_at = clock_timestamp()`,
    [slug, email],
  );
}

export type ClaimRow = { id: string; createdAt: string; slug: string; name: string; account: { name?: string; email?: string | null }; note: string };

/** For /admin: open claims and where each page stands. Drafts themselves are not shown: they are the person's. */
export async function adminOverview() {
  const pool = await db();
  const [claims, rows] = await Promise.all([
    pool.query(`SELECT id, created_at, slug, account, note FROM dp_contributor_claim WHERE status = 'new' ORDER BY created_at`),
    pool.query(
      `SELECT slug, published, (draft IS NOT NULL) AS has_draft, hidden, (contact_email IS NOT NULL) AS has_address, owner_via,
              EXISTS (SELECT 1 FROM dp_contributor_photo f WHERE f.slug = p.slug AND f.state = 'draft') AS has_draft_photo
         FROM dp_contributor_profile p`,
    ),
  ]);
  return {
    claims: claims.rows.map((c): ClaimRow => ({
      id: String(c.id),
      createdAt: new Date(c.created_at).toISOString(),
      slug: String(c.slug),
      name: findContributor(String(c.slug))?.name ?? String(c.slug),
      account: c.account,
      note: String(c.note || ''),
    })),
    pages: rows.rows.map((r) => ({
      slug: String(r.slug),
      published: Boolean(r.published),
      hasDraft: Boolean(r.has_draft),
      hasDraftPhoto: Boolean(r.has_draft_photo),
      hidden: Boolean(r.hidden),
      hasAddress: Boolean(r.has_address),
      ownerVia: (r.owner_via as string) || null,
    })),
    backgrounds: countBackgrounds(rows.rows.map((r) => r.published).filter(Boolean)),
    total: CONTRIBUTORS.length,
  };
}

export async function decideClaim(id: string, accept: boolean, by: string): Promise<'done' | 'not_found' | 'taken'> {
  const pool = await db();
  const r = await pool.query(`SELECT slug, account_id, account FROM dp_contributor_claim WHERE id = $1 AND status = 'new'`, [id]);
  const c = r.rows[0];
  if (!c) return 'not_found';
  if (accept && !(await setOwner(String(c.slug), { userId: String(c.account_id), canopiUserId: c.account?.canopiUserId }, `checked by ${by}`))) return 'taken';
  await pool.query(
    `UPDATE dp_contributor_claim SET status = $2, reviewed_by = $3, reviewed_at = clock_timestamp() WHERE id = $1`,
    [id, accept ? 'accepted' : 'declined', by],
  );
  return 'done';
}

/** Undo a page taken by the wrong account. What was published comes down; the printed credits stay. */
export async function releasePage(slug: string) {
  const pool = await db();
  await pool.query(
    `UPDATE dp_contributor_profile SET owner_id = NULL, owner_canopi_id = NULL, owner_canopi_handle = NULL, owner_via = NULL, owned_at = NULL,
            published = NULL, draft = NULL, draft_source = NULL, hidden = false, updated_at = clock_timestamp() WHERE slug = $1`,
    [slug],
  );
  await pool.query(`DELETE FROM dp_contributor_photo WHERE slug = $1`, [slug]);
}
