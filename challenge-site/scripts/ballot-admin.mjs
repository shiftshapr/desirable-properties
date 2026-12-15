/**
 * Session ballots: status, results and publishing (see src/lib/ballots/ballot-core.ts). Votes live on Gov Hub
 * (handoff/specs/pad-votes-govhub-api.md); opening and closing need no command: the window (opensAt..closesAt) is in
 * the ballot definition.
 *
 *   node --experimental-strip-types scripts/ballot-admin.mjs list    [--json]                            # every session ballot and its window
 *   node --experimental-strip-types scripts/ballot-admin.mjs status  [--slug s]
 *   node --experimental-strip-types scripts/ballot-admin.mjs results [--slug s] [--json] [--out file]   # totals; after the close
 *   node --experimental-strip-types scripts/ballot-admin.mjs publish [--slug s] [--prod]                # totals appear on the session page
 *   node --experimental-strip-types scripts/ballot-admin.mjs attribution [--json]                       # voters per message tag / referral (DP DB)
 *   node --experimental-strip-types scripts/ballot-admin.mjs attribution --signups [--since 2026-11-22] # accounts per tag / referral (DP DB)
 *
 * Plain Node with the alias hook (no tsx needed; production has no dev dependencies). On box1, from
 * ~/desirable-properties/challenge-site:
 *   node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs --env-file=.env.local scripts/ballot-admin.mjs results --slug listening-2026-11-23
 *
 * status, results and publish go to Gov Hub's /api/pad-votes admin API with the site's admin proxy (the key and admin
 * email from .env.local, never printed); results and publish only after the close. Gov Hub URL: --govhub-url
 * (default http://127.0.0.1:8000, production Gov Hub on box1; staging Gov Hub on box2 is http://127.0.0.1:8001).
 * The production Gov Hub (the default URL) needs --prod to publish. `--store govhub` is still accepted (it is the
 * only store); the old DP-database commands (close, reopen, clear-test-votes) were removed with the DP vote tables.
 *
 * attribution reads the DP database: --db <url> | env (default the box2 staging DB over the local socket,
 * postgresql:///desirable_properties_staging?host=/var/run/postgresql; `env` = DP_DATABASE_URL from the
 * environment, never printed). It prints counts per tag and referral only, never an account next to a tag.
 * No command prints how an account voted: totals only.
 *
 * Ballots come from the session registry (scripts/ops-ballots.mjs), the list the pages use. A ballot that follows the
 * clock has no times in code, so its window is Gov Hub's (opens_at/closes_at). box2's close-out lists ballots with
 * `list --json`.
 */
import { writeFileSync } from 'fs';
import pg from 'pg';
import { registryBallots, withWindow } from './ops-ballots.mjs';
import { applyApproval, checkDefinition, outcomeText, withDraftNumbers } from '../src/lib/ballots/ballot-core.ts';

const DEFAULT_DB = 'postgresql:///desirable_properties_staging?host=/var/run/postgresql';

function args() {
  const [cmd = 'status', ...rest] = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (!a.startsWith('--')) throw new Error(`unexpected argument ${a}`);
    const next = rest[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      opts[a.slice(2)] = next;
      i++;
    } else opts[a.slice(2)] = true;
  }
  return { cmd, opts };
}

function dbName(url) {
  try {
    return decodeURIComponent(new URL(url.replace(/^postgres(ql)?:\/\/\//, 'postgresql://localhost/')).pathname.slice(1));
  } catch {
    return '';
  }
}

async function main() {
  const { cmd, opts } = args();
  const slug = String(opts.slug || 'meta-governance-2026-11-16');
  if (cmd === 'list') return list(opts);
  const def = registryBallots()[slug];
  if (!def) throw new Error(`unknown ballot ${slug}`);
  if (cmd !== 'attribution') return govhub(cmd, opts, def);
  const url = opts.db === 'env' ? process.env.DP_DATABASE_URL || process.env.DATABASE_URL || '' : String(opts.db || DEFAULT_DB);
  if (!url) throw new Error('--db env: DP_DATABASE_URL is not set (run with node --env-file=.env.local)');
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const q = (sql, params = []) => pool.query(sql, params);
  const has = async (t) => Boolean((await q(`SELECT to_regclass($1) IS NOT NULL AS ok`, [`public.${t}`])).rows[0]?.ok);
  try {
    const report = opts.signups === true ? await signupAttribution(q, has, opts) : await voteAttribution(q, has, slug);
    report.database = dbName(url);
    if (opts.json === true) console.log(JSON.stringify(report, null, 2));
    else console.log(attributionText(report).join('\n'));
  } finally {
    await pool.end();
  }
}

/* ---------- Gov Hub as the store (counts only) ---------- */

const GOVHUB_PROD_URL = 'http://127.0.0.1:8000';

function govhubBase(opts) {
  return String(opts['govhub-url'] || GOVHUB_PROD_URL).replace(/\/$/, '');
}

/** Every registry ballot with its window (code's times, else Gov Hub's; null before Gov Hub holds it). Read-only. */
async function list(opts) {
  const base = govhubBase(opts);
  const rows = [];
  for (const b of Object.values(registryBallots())) {
    let view = null;
    if (!(b.opensAt && b.closesAt)) {
      const res = await fetch(`${base}/api/pad-votes/ballots/dp/${encodeURIComponent(b.slug)}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) view = await res.json();
      else if (res.status !== 404) throw new Error(`Gov Hub GET /ballots/dp/${b.slug}: ${res.status}`);
    }
    const w = withWindow(b, view);
    rows.push({ slug: b.slug, title: b.title, opensAt: w.opensAt ?? null, closesAt: w.closesAt ?? null });
  }
  if (opts.json === true) console.log(JSON.stringify(rows));
  else for (const r of rows) console.log(`${r.slug}  closes ${r.closesAt ?? '(not open yet)'}`);
}

async function govhub(cmd, opts, rawDef) {
  const base = govhubBase(opts);
  const isProd = base === GOVHUB_PROD_URL;
  const secret = (process.env.GOVHUB_HERMES_API_KEY || '').trim()
    || (process.env.METAWEB_GOVHUB_INTERNAL_SECRET || process.env.DP_AUTH_HANDOFF_SECRET || process.env.METAWEB_OPS_SECRET || '').trim();
  const email = (process.env.PAD_VOTES_GOVHUB_ADMIN_EMAIL || '').trim().toLowerCase()
    || (process.env.DP_ADMIN_EMAILS || process.env.ONCHAIN_ADMIN_EMAILS || '').split(',')[0].trim().toLowerCase();
  const call = async (path, method = 'GET', admin = false) => {
    const headers = { Accept: 'application/json' };
    if (admin) {
      if (!secret || !email) throw new Error('admin proxy not configured: run with --env-file=.env.local');
      headers.Authorization = `Bearer ${secret}`;
      headers['X-DP-Admin-Email'] = email;
    }
    const res = await fetch(`${base}/api/pad-votes${path}`, { method, headers, signal: AbortSignal.timeout(15_000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Gov Hub ${method} ${path.split('?')[0]}: ${res.status} ${data.code || data.error || ''}`);
    return data;
  };
  const slug = encodeURIComponent(rawDef.slug);
  const view = await call(`/ballots/dp/${slug}`).catch((err) => {
    if (/: 404/.test(err.message)) return null;
    throw err;
  });
  const def = withWindow(rawDef, view);
  if (cmd !== 'status') {
    const problems = checkDefinition(def);
    if (problems.length) throw new Error(`ballot definition: ${problems.join('; ')}`);
  }
  const status = view?.status ?? 'not registered';
  const report = (results) => {
    const r = withDraftNumbers(def, applyApproval(def, results));
    const lines = [`# ${def.title}: results`, '', `From Gov Hub ${isProd ? '(production)' : base}, status ${status}. ${r.voters} accounts voted.`, ''];
    const held = def.questions.filter((q) => !r.questions.some((x) => x.key === q.key));
    for (const q of r.questions) {
      lines.push(`## ${q.n}. ${q.question}`, '');
      for (const o of q.options) lines.push(`- ${o.label}: ${o.votes}`);
      lines.push('', `Outcome: ${outcomeText(q)} (${q.ballots} answered)`, '');
    }
    for (const q of held) lines.push(`## ${q.n}. ${q.question}`, '', 'Held back by the council: not on the ballot.', '');
    return lines.join('\n');
  };
  switch (cmd) {
    case 'status':
      console.log(JSON.stringify({
        slug: def.slug,
        govhub: isProd ? 'production' : base,
        status,
        opens_at: view?.opens_at ?? def.opensAt,
        closes_at: view?.closes_at ?? def.closesAt,
        published_at: view?.published_at ?? null,
        voters: view?.voters ?? 0,
        questions_on_ballot: (view?.questions || []).map((q) => q.key),
        definition_sha256: view?.definition_sha256 ?? null,
      }, null, 2));
      return;
    case 'results': {
      if (!view) throw new Error('Gov Hub does not hold this ballot (it registers on the first page view after it opens)');
      if (!['closed', 'counted', 'published'].includes(status)) throw new Error(`ballot is ${status}: results after the close`);
      const rep = await call(`/admin/dp/ballots/${slug}/report`, 'GET', true);
      if (!rep.results_preview) throw new Error('Gov Hub returned no count');
      const text = opts.json === true ? JSON.stringify({ ...rep.results_preview, status }, null, 2) : report(rep.results_preview);
      if (typeof opts.out === 'string') {
        writeFileSync(opts.out, text + '\n');
        console.log(`written ${opts.out}`);
      } else console.log(text);
      return;
    }
    case 'publish': {
      if (!view) throw new Error('Gov Hub does not hold this ballot');
      if (!['closed', 'counted'].includes(status)) throw new Error(`ballot is ${status}: publish after the close`);
      if (isProd && opts.prod !== true) throw new Error('publish writes to production Gov Hub: add --prod');
      const out = await call(`/admin/dp/ballots/${slug}/publish`, 'POST', true);
      console.log(`${def.slug} published ${out.ballot?.published_at}: totals now show on ${def.pagePath}#vote`);
      return;
    }
    default:
      throw new Error(`unknown command ${cmd} (status, results, publish, attribution)`);
  }
}

/* ---------- attribution (counts only) ---------- */

const groupSql = (table, col, where) =>
  `SELECT ${col} AS key, count(*)::int AS n FROM ${table} WHERE ${where} GROUP BY ${col} ORDER BY n DESC, ${col} NULLS LAST`;
const rowsOut = (rows) => rows.map((r) => ({ key: r.key ?? null, voters: Number(r.n) }));

async function voteAttribution(q, has, slug) {
  // Votes are on Gov Hub; the DP database holds one attribution row per account's first saved vote.
  const report = { kind: 'ballot', slug, recorded: 0, first_ref: [], last_ref: [], referral_code: [] };
  if (!(await has('dp_ballot_vote_attribution'))) return report;
  const where = 'ballot_slug = $1';
  const t = 'dp_ballot_vote_attribution';
  report.recorded = Number((await q(`SELECT count(*)::int AS n FROM ${t} WHERE ${where}`, [slug])).rows[0].n);
  for (const col of ['first_ref', 'last_ref', 'referral_code']) report[col] = rowsOut((await q(groupSql(t, col, where), [slug])).rows);
  return report;
}

async function signupAttribution(q, has, opts) {
  const since = typeof opts.since === 'string' ? opts.since : '1970-01-01';
  if (Number.isNaN(Date.parse(since))) throw new Error('--since: a date, e.g. 2026-11-22');
  const report = { kind: 'signups', since, recorded: 0, first_ref: [], last_ref: [], referral_code: [] };
  if (!(await has('dp_account_attribution'))) return report;
  const where = 'first_signin_at >= $1::timestamptz';
  const t = 'dp_account_attribution';
  report.recorded = Number((await q(`SELECT count(*)::int AS n FROM ${t} WHERE ${where}`, [since])).rows[0].n);
  for (const col of ['first_ref', 'last_ref', 'referral_code']) report[col] = rowsOut((await q(groupSql(t, col, where), [since])).rows);
  return report;
}

// "em-1122-closes: 4 voters". Counts only, never names.
function countLines(title, rows, noun, empty = '(no tag)') {
  const lines = [`${title}:`];
  if (!rows.length) lines.push('  (none yet)');
  for (const r of rows) lines.push(`  ${r.key ?? empty}: ${r.voters} ${r.voters === 1 ? noun.replace(/s$/, '') : noun}`);
  return lines;
}

function attributionText(r) {
  const noun = r.kind === 'ballot' ? 'voters' : 'accounts';
  const lines =
    r.kind === 'ballot'
      ? [
          `# ${r.slug}: how voters arrived (${r.database})`,
          `${r.recorded} voters with an arrival record (turnout itself: ballot-admin status).`,
        ]
      : [`# DP sign-ins with an arrival record since ${r.since} (${r.database})`, `${r.recorded} accounts.`];
  lines.push('');
  lines.push(...countLines('By first message tag', r.first_ref, noun), '');
  lines.push(...countLines('By latest message tag', r.last_ref, noun), '');
  lines.push(...countLines('By Canopi referral', r.referral_code, noun, '(no referral)'));
  return lines;
}

main().catch((err) => {
  console.error(`ballot-admin: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
