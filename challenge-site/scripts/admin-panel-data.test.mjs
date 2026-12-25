/**
 * Browser code never carries people's contact details: anything a 'use client' module imports ends up in a script
 * that anyone can download, whoever the page is for. Follows the runtime imports of every client module.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { applyBroadcastCohortFilter } from '@/lib/dp-broadcast-cohort-recipients';
import {
  buildOrgHideIndex,
  passesInviteListFilters,
  proposedOrgHideReason,
} from '@/lib/dp-invite-contact-filters';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const ADDRESS = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
/** Our own and placeholder addresses, and things that only look like one (package@version, image@2x). */
const NOT_A_PERSON = /@(?:[a-z0-9-]+\.)*(?:bridgit|themetalayer|desirableproperties|canopi|interfacehub|example|domain)\.|\.(?:png|jpe?g|svg|webp)$/i;
/** A client module may name an organisation's public contact address; it may not carry a list. */
const MAX_PER_FILE = 2;

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(file);
    return /\.(tsx?|mjs|js)$/.test(entry.name) ? [file] : [];
  });
}

function resolveImport(from, specifier) {
  const base = specifier.startsWith('@/')
    ? path.join(SRC, specifier.slice(2))
    : specifier.startsWith('.')
      ? path.resolve(path.dirname(from), specifier)
      : null;
  if (!base) return null;
  return (
    ['', '.ts', '.tsx', '.mjs', '.js', '.json', '/index.ts', '/index.tsx']
      .map((ext) => base + ext)
      .find((file) => existsSync(file) && statSync(file).isFile()) || null
  );
}

/** Specifiers this module loads at runtime: type-only imports and exports are erased by the compiler. */
function runtimeImports(file) {
  if (file.endsWith('.json')) return [];
  const code = readFileSync(file, 'utf8');
  const out = [];
  for (const [, keyword, clause, specifier] of code.matchAll(
    /^\s*(import|export)\s+([^'";]*?)\s*from\s*['"]([^'"]+)['"]/gm,
  )) {
    if (/^type\b/.test(clause)) continue;
    const named = clause.match(/^\{([\s\S]*)\}$/);
    const names = named?.[1].split(',').map((name) => name.trim()).filter(Boolean);
    if (keyword === 'import' && names?.length && names.every((name) => name.startsWith('type '))) continue;
    out.push(specifier);
  }
  for (const [, specifier] of code.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm)) out.push(specifier);
  for (const [, specifier] of code.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) out.push(specifier);
  return out.map((specifier) => resolveImport(file, specifier)).filter(Boolean);
}

function browserModules() {
  const cameFrom = new Map(
    sourceFiles(SRC)
      .filter((file) => /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/.*\n\s*)*['"]use client['"]/.test(readFileSync(file, 'utf8')))
      .map((file) => [file, null]),
  );
  const queue = [...cameFrom.keys()];
  for (let file = queue.shift(); file; file = queue.shift()) {
    for (const next of runtimeImports(file)) {
      if (cameFrom.has(next)) continue;
      cameFrom.set(next, file);
      queue.push(next);
    }
  }
  return cameFrom;
}

test('no browser module carries a list of contact details', () => {
  const cameFrom = browserModules();
  assert.ok(cameFrom.size > 300, `followed only ${cameFrom.size} modules: the walk is broken`);
  const found = [];
  for (const file of cameFrom.keys()) {
    const addresses = new Set(
      (readFileSync(file, 'utf8').match(ADDRESS) || [])
        .map((address) => address.toLowerCase())
        .filter((address) => !NOT_A_PERSON.test(address)),
    );
    if (addresses.size <= MAX_PER_FILE) continue;
    const chain = [];
    for (let at = file; at; at = cameFrom.get(at)) chain.push(path.relative(SRC, at));
    found.push(`${addresses.size} addresses: ${chain.join(' <- ')}`);
  }
  assert.deepEqual(found, []);
});

test('a group is its matching participants plus the members the server sent', () => {
  const audience = [
    { key: 'u1', userId: 'u1', userName: 'Zed', email: 'Zed@example.org', workgroups: ['DP1'], coEditorDps: ['DP1'] },
    { key: 'u2', userId: 'u2', userName: 'Yan', email: 'yan@example.org', workgroups: [] },
  ];
  const members = [
    { name: 'Zed at home', email: 'zed@example.org' },
    { name: 'Ann', email: 'ann@example.org' },
    { name: '', email: 'Bob@example.org' },
  ];
  const rows = applyBroadcastCohortFilter(audience, 'isoc_nevada', members);
  assert.deepEqual(
    rows.map((row) => [row.key, row.userName, row.cohortOnly]),
    [
      ['cohort:ann@example.org', 'Ann', true],
      ['cohort:bob@example.org', 'bob@example.org', true],
      ['u1', 'Zed', false],
    ],
  );
  assert.deepEqual(applyBroadcastCohortFilter(audience, 'isoc_nevada'), []);
  assert.equal(applyBroadcastCohortFilter(audience, 'all').length, 2);
  assert.deepEqual(applyBroadcastCohortFilter(audience, 'co_editors').map((row) => row.key), ['u1']);
});

test('the org filter hides listed addresses once the list has loaded', () => {
  const list = { generatedAt: '2026-01-01', entries: [{ email: 'Info@example.org', reason: 'role address' }] };
  const options = { excludeRecentSends: false, recentSendDays: 30, hideOrgAddresses: true, sendIndex: new Map() };
  const loaded = { ...options, orgHides: buildOrgHideIndex(list) };
  assert.equal(passesInviteListFilters('info@example.org', loaded), false);
  assert.equal(passesInviteListFilters('ann@example.org', loaded), true);
  assert.equal(passesInviteListFilters('info@example.org', { ...loaded, hideOrgAddresses: false }), true);
  assert.equal(passesInviteListFilters('info@example.org', { ...options, orgHides: buildOrgHideIndex(null) }), true);
  assert.equal(proposedOrgHideReason(' INFO@example.org ', loaded.orgHides), 'role address');
  assert.equal(proposedOrgHideReason(null, loaded.orgHides), null);
});
