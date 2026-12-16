/**
 * Passed ballot questions change the process settings (owner, 7 Dec 2026). See src/lib/process-settings-core.ts.
 *
 *   node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs scripts/apply-process-settings.mjs apply --slug listening-2026-11-30 [--write]
 *   node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs scripts/apply-process-settings.mjs check
 *
 * apply: reads the ballot's PUBLISHED results (default: the public API, https://desirableproperties.org/api/ballots/<slug>;
 *   --results <file> takes a results JSON instead: ballot-admin `results --json` output or a <date>-results.json
 *   snapshot), applies the ballot's own rules (two-tier, quorum), and for each question with `governs` that decided a
 *   value adds a history entry to src/data/process-settings.json from --at (default: the publish time, else now).
 *   Without --write it only prints what would change. Prints one JSON line: { slug, changes, wrote }.
 *   Refuses a ballot that is not published. Safe to run again: a question already applied is skipped.
 * check: every `governs` link is valid, and no ballot question that mentions a setting is left unlinked (exit 1).
 *
 * Ballots come from the session registry (scripts/ops-ballots.mjs).
 *
 * Box2's close-out runs scripts/process-settings-pr.sh after publishing, which calls `apply --write` and opens and
 * merges the PR into staging.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { registryBallots } from './ops-ballots.mjs';
import { applyApproval } from '@/lib/ballots/ballot-core';
import { applyBallot, checkGoverns, describeValue, unlinkedSettingQuestions } from '@/lib/process-settings-core';

const SETTINGS_PATH = new URL('../src/data/process-settings.json', import.meta.url);

function args() {
  const [cmd = 'check', ...rest] = process.argv.slice(2);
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

async function loadResults(slug, opts) {
  if (opts.results) {
    const raw = JSON.parse(readFileSync(String(opts.results), 'utf8'));
    const results = raw.results ?? raw;
    return { results, published: true, publishedAt: raw.publishedAt ?? raw.published_at ?? null };
  }
  const base = String(opts.url || 'https://desirableproperties.org').replace(/\/$/, '');
  const res = await fetch(`${base}/api/ballots/${encodeURIComponent(slug)}`, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`GET ${base}/api/ballots/${slug}: HTTP ${res.status}`);
  const body = await res.json();
  return { results: body.results ?? null, published: body.ballot?.status === 'published', publishedAt: body.ballot?.publishedAt ?? null };
}

export function describeChange(c) {
  const from = describeValue(c.setting, c.before);
  const to = describeValue(c.setting, c.after);
  if (c.needsBuild) return `${c.label}: "${to}" won (${c.ballot} ${c.question}) but needs building first; still ${from}.`;
  if (c.unchanged) return `${c.label}: stays ${to} (${c.ballot} ${c.question}).`;
  return `${c.label}: ${from} -> ${to} (${c.ballot} ${c.question}).`;
}

async function main() {
  const { cmd, opts } = args();
  const doc = JSON.parse(readFileSync(SETTINGS_PATH, 'utf8'));
  if (cmd === 'check') {
    const defs = Object.values(registryBallots());
    const problems = checkGoverns(doc, defs);
    for (const def of defs)
      for (const u of unlinkedSettingQuestions(def))
        problems.push(`${def.slug} ${u.key}: mentions ${u.setting} but has no governs (add governs, or governsNone with a reason)`);
    if (problems.length) {
      console.error(problems.join('\n'));
      process.exit(1);
    }
    console.log(`process settings: ${defs.length} ballots checked, links valid`);
    return;
  }
  if (cmd !== 'apply') throw new Error(`unknown command ${cmd}`);
  const slug = String(opts.slug || '');
  const def = registryBallots()[slug];
  if (!def) throw new Error(`no ballot ${slug} in the session registry (src/data/sessions/registry.ts)`);
  const { results, published, publishedAt } = await loadResults(slug, opts);
  if (!published || !results) throw new Error(`${slug} is not published yet: nothing applied`);
  const at = String(opts.at || publishedAt || new Date().toISOString());
  const { doc: next, changes } = applyBallot(doc, def, applyApproval(def, results), at);
  const real = changes.filter((c) => !c.needsBuild);
  const write = opts.write === true && real.length > 0;
  if (write) writeFileSync(SETTINGS_PATH, `${JSON.stringify(next, null, 2)}\n`);
  console.log(JSON.stringify({ slug, at, changes: changes.map((c) => ({ ...c, text: describeChange(c) })), wrote: write }));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
