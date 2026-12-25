import assert from 'node:assert/strict';
import test from 'node:test';

// Keep in sync with src/lib/dp-invite-contact-filters.ts (pure helpers only).

function normalizeInviteEmail(email) {
  return (email || '').trim().toLowerCase();
}

function buildOrgHideIndex(list) {
  return new Map((list?.entries || []).map((row) => [normalizeInviteEmail(row.email), row.reason]));
}

function proposedOrgHideReason(email, orgHides) {
  return orgHides.get(normalizeInviteEmail(email)) ?? null;
}

function passesInviteListFilters(email, opts) {
  if (opts.hideOrgAddresses && opts.orgHides.has(normalizeInviteEmail(email))) {
    return false;
  }
  return true;
}

test('buildOrgHideIndex normalizes emails', () => {
  const index = buildOrgHideIndex({
    generatedAt: '2026-01-01',
    entries: [{ email: ' Info@Example.ORG ', reason: 'org' }],
  });
  assert.equal(proposedOrgHideReason('info@example.org', index), 'org');
});

test('passesInviteListFilters respects org hide toggle', () => {
  const orgHides = buildOrgHideIndex({
    generatedAt: '',
    entries: [{ email: 'hidden@example.org', reason: 'x' }],
  });
  const base = {
    hideOrgAddresses: true,
    orgHides,
  };
  assert.equal(passesInviteListFilters('hidden@example.org', base), false);
  assert.equal(
    passesInviteListFilters('hidden@example.org', { ...base, hideOrgAddresses: false }),
    true,
  );
  assert.equal(passesInviteListFilters('other@example.org', base), true);
});