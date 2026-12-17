import assert from 'node:assert/strict';
import test from 'node:test';

// Keep in sync with src/lib/dp-invite-contact-filters.ts (pure helpers only).

function normalizeInviteEmail(email) {
  return (email || '').trim().toLowerCase();
}

function proposedOrgHideCatalogFromEntries(generatedAt, entries) {
  const emails = new Set();
  const reasonsByEmail = new Map();
  for (const row of entries) {
    const email = normalizeInviteEmail(row.email);
    if (!email.includes('@')) continue;
    emails.add(email);
    const reason = (row.reason || '').trim();
    if (reason) reasonsByEmail.set(email, reason);
  }
  return {
    generatedAt: generatedAt?.trim() || null,
    count: emails.size,
    emails,
    reasonsByEmail,
  };
}

function proposedOrgHideReason(email, catalog) {
  const normalized = normalizeInviteEmail(email);
  if (!normalized) return null;
  return catalog.reasonsByEmail.get(normalized) ?? null;
}

function passesInviteListFilters(email, opts) {
  const normalized = normalizeInviteEmail(email);
  if (opts.hideOrgAddresses && normalized && opts.proposedOrgHides.emails.has(normalized)) {
    return false;
  }
  return true;
}

test('proposedOrgHideCatalogFromEntries normalizes emails', () => {
  const catalog = proposedOrgHideCatalogFromEntries('2026-01-01', [
    { email: ' Info@Example.ORG ', reason: 'org' },
    { email: 'bad', reason: 'skip' },
  ]);
  assert.equal(catalog.count, 1);
  assert.equal(proposedOrgHideReason('info@example.org', catalog), 'org');
});

test('passesInviteListFilters respects org hide toggle', () => {
  const proposedOrgHides = proposedOrgHideCatalogFromEntries(null, [
    { email: 'hidden@example.org' },
  ]);
  const base = {
    hideOrgAddresses: true,
    proposedOrgHides,
  };
  assert.equal(passesInviteListFilters('hidden@example.org', base), false);
  assert.equal(
    passesInviteListFilters('hidden@example.org', { ...base, hideOrgAddresses: false }),
    true,
  );
  assert.equal(passesInviteListFilters('other@example.org', base), true);
});