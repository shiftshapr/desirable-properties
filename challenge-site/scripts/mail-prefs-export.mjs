/**
 * Mail preferences + footer links for a list of addresses, for DP mail jobs that send outside the site (box2
 * ballot-mail, review-open, council/co-editor mail). Same rules as the site (src/lib/mail-prefs/mail-prefs-core.ts):
 *
 *   printf 'a@example.org\nb@example.org\tGOVHUB-USER-ID\n' | \
 *     node --experimental-strip-types --env-file=.env.local scripts/mail-prefs-export.mjs --db env [--base URL] [--dry-run]
 *
 * Output (stdout, JSON): {"people":[{email, token, preference, allows:{<category>:bool}, links:{manage,leave,oneClick},
 *   footerHtml, footerText, headers}], "categories":[...]}
 * A sender keeps a person only when allows[category] is true, and adds footerHtml (and headers) to the mail.
 * Its own rules still apply on top: no reminders after voting, bounced addresses stay blocked.
 * --dry-run creates no new tokens (people without one come back with token null and no links).
 */
import pg from 'pg';
import { parseInput, tokenForEmail } from './broadcast-tokens.mjs';
import {
  allowsMail,
  defaultPreference,
  isMailLevel,
  isMailReason,
  listUnsubscribeHeaders,
  mailPrefFooterHtml,
  mailPrefFooterText,
  mailPrefLinks,
  MAIL_CATEGORIES,
} from '../src/lib/mail-prefs/mail-prefs-core.ts';

const DEFAULT_DB = 'postgresql:///desirable_properties_staging?host=/var/run/postgresql';

function arg(name) {
  const a = process.argv.slice(2);
  const i = a.indexOf(name);
  return i >= 0 ? a[i + 1] : null;
}

function iso(v) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

export function rowToPreference(row, email) {
  if (!row) return defaultPreference(email);
  return {
    ...defaultPreference(email),
    level: isMailLevel(row.level) ? row.level : 'reminders',
    coeditor: row.coeditor !== false,
    bookClub: row.book_club !== false,
    pausedUntil: iso(row.paused_until),
    leftAt: iso(row.left_at),
    reason: isMailReason(row.reason) ? row.reason : null,
    updatedAt: iso(row.updated_at),
  };
}

/** One person's entry, given their preference row (or none) and token. Pure. */
export function personEntry(email, row, token, base, now = new Date()) {
  const preference = rowToPreference(row, email);
  const allows = Object.fromEntries(MAIL_CATEGORIES.map((c) => [c, allowsMail(preference, c, now)]));
  const out = { email, token, preference, allows };
  if (token) {
    out.links = mailPrefLinks(base, token);
    out.footerHtml = mailPrefFooterHtml(base, token);
    out.footerText = mailPrefFooterText(base, token);
    out.headers = listUnsubscribeHeaders(base, token);
  }
  return out;
}

async function readStdin() {
  let s = '';
  for await (const chunk of process.stdin) s += chunk;
  return s;
}

async function main() {
  const db = arg('--db');
  const base = arg('--base') || process.env.DP_PUBLIC_BASE || 'https://desirableproperties.org';
  const dryRun = process.argv.includes('--dry-run');
  const url = db === 'env' ? process.env.DP_DATABASE_URL || process.env.DATABASE_URL || '' : String(db || DEFAULT_DB);
  if (!url) throw new Error('--db env: DP_DATABASE_URL is not set (run with --env-file=.env.local)');
  const wanted = parseInput(await readStdin());
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const q = (sql, params = []) => pool.query(sql, params);
  const people = [];
  try {
    let rows = new Map();
    try {
      const res = await q('SELECT * FROM dp_mail_preference WHERE email = ANY($1::text[])', [[...wanted.keys()]]);
      rows = new Map(res.rows.map((r) => [String(r.email), r]));
    } catch (err) {
      // The site creates the table on start; before that release everyone has the defaults.
      if (err?.code !== '42P01') throw err;
    }
    for (const [email, userId] of wanted) {
      const t = await tokenForEmail(q, email, userId, { dryRun });
      people.push(personEntry(email, rows.get(email), t.token, base));
    }
  } finally {
    await pool.end();
  }
  process.stdout.write(JSON.stringify({ people, categories: MAIL_CATEGORIES }) + '\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(`mail-prefs-export: ${err.message}`);
    process.exit(1);
  });
}
