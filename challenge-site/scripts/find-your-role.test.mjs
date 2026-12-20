// /find-your-role: the six roles keep COPE Scotland's order and words, the credit links stay, and every next step
// points at a page this site really has (or an external address). Run: npm run test:find-your-role
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ROLES, ROLE_SOURCE } from '../src/lib/find-your-role.ts';

const APP = path.join(import.meta.dirname, '..', 'src', 'app');

test('six roles, centre out, as in the original', () => {
  assert.deepEqual(
    ROLES.map((r) => r.label),
    ['Stewardship', 'Co-creator', 'Beneficiary', 'Promoter', 'Curious', 'Uncertain'],
  );
  assert.deepEqual(
    ROLES.map((r) => r.says),
    [
      'I will take responsibility.',
      'I will help if you ask me to do something.',
      'I will use it.',
      'I will share it so others benefit.',
      'I may be interested to know more.',
      'I need to reflect on why I am doing this.',
    ],
  );
  assert.equal(new Set(ROLES.map((r) => r.side)).size, 6, 'each callout has its own place');
});

test('credit points at the original and its makers', () => {
  assert.match(ROLE_SOURCE.pdf, /^https:\/\/static1\.squarespace\.com\/.+\.pdf$/);
  assert.equal(ROLE_SOURCE.producer, 'COPE Scotland');
  assert.equal(ROLE_SOURCE.inspiredBy, 'June Holley');
});

/** True when an app route (page or route handler, static or [dynamic] segments) serves this path. */
function served(href) {
  let dir = APP;
  for (const seg of href.split(/[?#]/)[0].split('/').filter(Boolean)) {
    if (existsSync(path.join(dir, seg))) dir = path.join(dir, seg);
    else {
      const dyn = readdirSync(dir).find((d) => /^\[[^.].*\]$/.test(d));
      if (!dyn) return false;
      dir = path.join(dir, dyn);
    }
  }
  return existsSync(path.join(dir, 'page.tsx')) || existsSync(path.join(dir, 'route.ts'));
}

test('every next step goes to a real page', () => {
  for (const role of ROLES) {
    assert.ok(role.steps.length >= 3, `${role.key} has next steps`);
    for (const s of role.steps) {
      if (/^https:\/\//.test(s.href)) {
        assert.equal(s.external, true, `${s.href} is marked external`);
        continue;
      }
      assert.ok(served(s.href), `${role.key}: ${s.href} is served by the app`);
    }
  }
});
