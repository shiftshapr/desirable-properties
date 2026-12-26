// Review on the owner's Claude plan (src/lib/claude-plan-core.ts, src/lib/review-claude.server.ts, ops/claude-plan):
// who goes where, what reaches Baton, and what happens when the plan cannot answer. A stand-in plays Baton.
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  askPlan, askPlanJson, isPlanOwner, PLAN_MODEL, PlanUnavailable, readJsonObject, resetPlanPause, reviewRoute, schemaProblem,
} from '../src/lib/claude-plan-core.ts';

const OWNER = 'owner@example.org';

/** A stand-in for baton: logs what it was given and replies with the next of `replies` (the last one repeats). */
function fakeBaton(replies) {
  const dir = mkdtempSync(join(tmpdir(), 'fake-baton-'));
  writeFileSync(join(dir, 'replies.json'), JSON.stringify(replies));
  const bin = join(dir, 'baton');
  writeFileSync(bin, `#!${process.execPath}
const fs = require('node:fs');
const log = ${JSON.stringify(join(dir, 'log.jsonl'))};
const args = process.argv.slice(2);
const files = args.flatMap((a, i) => (a === '--file' ? [args[i + 1]] : []));
const n = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\\n').length : 0;
fs.appendFileSync(log, JSON.stringify({ args, out: args[args.indexOf('--out') + 1], home: process.env.BATON_HOME,
  effort: process.env.DP_PLAN_EFFORT, keys: Object.keys(process.env).filter((k) => /ANTHROPIC/.test(k)),
  mode: (fs.statSync(files[1]).mode & 0o777).toString(8),
  system: fs.readFileSync(files[0], 'utf8'), user: fs.readFileSync(files[1], 'utf8') }) + '\\n');
const replies = JSON.parse(fs.readFileSync(${JSON.stringify(join(dir, 'replies.json'))}, 'utf8'));
const r = replies[Math.min(n, replies.length - 1)];
if (typeof r === 'string') console.log(JSON.stringify({ status: 'ok', output: r, reason: '' }));
else if (r.raw !== undefined) { process.stderr.write(r.raw); process.exit(1); }
else { console.log(JSON.stringify(r)); process.exit(1); }
`);
  chmodSync(bin, 0o755);
  return {
    env: {
      PATH: process.env.PATH, REVIEW_PLAN_BATON: bin, REVIEW_PLAN_BATON_HOME: join(dir, 'home'), REVIEW_PLAN_OWNER_EMAIL: OWNER,
      REVIEW_PLAN_AUTOMATIC: 'on', REVIEW_ANTHROPIC_API_KEY: 'paid', ANTHROPIC_API_KEY: 'paid', ANTHROPIC_BASE_URL: 'http://gateway',
    },
    home: join(dir, 'home'),
    calls: () => (existsSync(join(dir, 'log.jsonl')) ? readFileSync(join(dir, 'log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []),
  };
}

test('only the owner and the switched-on automatic checks use the plan; everyone else the key', () => {
  const env = { REVIEW_PLAN_BATON: '/x/baton', REVIEW_PLAN_OWNER_EMAIL: 'Owner@Example.org', REVIEW_ANTHROPIC_API_KEY: 'k' };
  assert.equal(reviewRoute({ email: ' owner@example.ORG' }, env), 'plan');
  for (const email of ['member@example.org', 'owner@example.org.evil.com', '', null, undefined]) {
    assert.equal(reviewRoute({ email }, env), 'key');
  }
  assert.equal(reviewRoute('automatic', env), 'key');
  assert.equal(reviewRoute('automatic', { ...env, REVIEW_PLAN_AUTOMATIC: 'on' }), 'plan');
  assert.equal(isPlanOwner('', { REVIEW_PLAN_OWNER_EMAIL: '' }), false);
});

test('without the key others get nothing and the owner still gets answers; without Baton nothing changes', () => {
  const env = { REVIEW_PLAN_BATON: '/x/baton', REVIEW_PLAN_OWNER_EMAIL: OWNER };
  assert.equal(reviewRoute({ email: 'member@example.org' }, env), null);
  assert.equal(reviewRoute({ email: OWNER }, env), 'plan');
  assert.equal(reviewRoute({ email: OWNER }, { REVIEW_PLAN_OWNER_EMAIL: OWNER, REVIEW_ANTHROPIC_API_KEY: 'k' }), 'key');
  assert.equal(reviewRoute('automatic', { REVIEW_PLAN_AUTOMATIC: 'on', REVIEW_ANTHROPIC_API_KEY: 'k' }), 'key');
});

test('the prompt goes in private files, any length, with no paid key, and the files are gone afterwards', async () => {
  const b = fakeBaton(['  An answer.  ']);
  const long = 'x'.repeat(300_000);
  assert.equal(await askPlan({ system: 'Rules', user: long, automatic: false, effort: 'high', env: b.env }), 'An answer.');
  const [c] = b.calls();
  assert.equal(c.system, 'Rules');
  assert.equal(c.user, long);
  assert.equal(c.mode, '600');
  assert.deepEqual(c.keys, []);
  assert.equal(c.effort, 'high');
  assert.equal(c.home, b.home);
  assert.ok(c.args.join(' ').length < 1000);
  assert.equal(existsSync(c.out), false);
});

test('the automatic checks have their own Baton home, and rest after the plan could not answer', async () => {
  resetPlanPause();
  const b = fakeBaton([{ status: 'blocked', reason: 'daily budget for claude used up' }]);
  const ask = (automatic) => askPlan({ system: 's', user: 'u', automatic, env: b.env });
  await assert.rejects(ask(true), PlanUnavailable);
  await assert.rejects(ask(true), PlanUnavailable);
  assert.equal(b.calls().length, 1);
  assert.equal(b.calls()[0].home, `${b.home}-auto`);
  await assert.rejects(ask(false), /used up/); // the owner is not held back by the pause
  assert.equal(b.calls().length, 2);
  resetPlanPause();
});

test('a limit, a lapsed sign-in or no Baton is "unavailable"; a rule that stops one text is about that text', async () => {
  const ask = (env) => askPlan({ system: 's', user: 'u', automatic: false, env });
  await assert.rejects(ask(fakeBaton([{ status: 'error', reason: 'Not logged in' }]).env), (e) => e instanceof PlanUnavailable && /Not logged in/.test(e.message));
  await assert.rejects(ask(fakeBaton([{ raw: 'Traceback' }]).env), PlanUnavailable);
  await assert.rejects(ask({ ...fakeBaton(['x']).env, REVIEW_PLAN_BATON: '/nowhere/baton' }), PlanUnavailable);
  await assert.rejects(ask(fakeBaton([{ status: 'blocked', reason: 'a rule blocked the input' }]).env), (e) => !(e instanceof PlanUnavailable) && /rules/.test(e.message));
});

const SCHEMA = {
  type: 'object',
  properties: { verdict: { type: 'string', enum: ['best', 'other'] }, block: { type: 'integer' }, edits: { type: 'array', items: { type: 'object', properties: { t: { type: 'string' } }, required: ['t'] } } },
  required: ['verdict', 'block'],
};

test('JSON answers are checked against the schema and asked for once more', async () => {
  const good = { verdict: 'best', block: 3, edits: [{ t: 'a' }] };
  const b = fakeBaton(['Sorry, here it is.', `\`\`\`json\n${JSON.stringify(good)}\n\`\`\``]);
  assert.deepEqual(JSON.parse(await askPlanJson({ system: 's', user: 'u', automatic: false, env: b.env, schema: SCHEMA })), good);
  assert.equal(b.calls().length, 2);
  assert.match(b.calls()[0].system, /JSON schema/);
  const bad = fakeBaton([JSON.stringify({ verdict: 'maybe', block: 3 })]);
  await assert.rejects(askPlanJson({ system: 's', user: 'u', automatic: false, env: bad.env, schema: SCHEMA }), /could not be read/);
  assert.equal(bad.calls().length, 2);
});

test('schema problems are named', () => {
  assert.equal(schemaProblem({ verdict: 'best', block: 1 }, SCHEMA), null);
  assert.match(schemaProblem({ verdict: 'best' }, SCHEMA), /lacks "block"/);
  assert.match(schemaProblem({ verdict: 'best', block: 1.5 }, SCHEMA), /whole number/);
  assert.match(schemaProblem({ verdict: 'best', block: 1, edits: [{}] }, SCHEMA), /lacks "t"/);
  assert.match(schemaProblem({ verdict: 'best', block: 1, edits: 'x' }, SCHEMA), /not a list/);
  assert.equal(readJsonObject('no json'), null);
});

test('through review-claude: the owner is answered on the plan, with the conversation and lookups in the prompt', async () => {
  const { callReviewClaude, callReviewClaudeWithTools, reviewClaudeConfigured } = await import('../src/lib/review-claude.server.ts');
  const b = fakeBaton([
    'Plain answer {with braces}.',
    '{"lookups": [{"name": "search_book", "input": {"query": "kill switch"}}, {"name": "delete_all", "input": {}}]}',
    'Found it in DP6.',
  ]);
  const before = { ...process.env };
  Object.assign(process.env, b.env);
  try {
    const caller = { email: OWNER };
    assert.equal(reviewClaudeConfigured(caller), true);
    const r = await callReviewClaude({
      caller, system: ['A', 'B'],
      messages: [{ role: 'user', content: 'First?' }, { role: 'assistant', content: 'Yes.' }, { role: 'user', content: 'Why?' }],
    });
    assert.equal(r.text, 'Plain answer {with braces}.');
    assert.equal(r.model, PLAN_MODEL);
    assert.equal(r.inputTokens, null);
    const user = b.calls()[0].user;
    assert.ok(user.indexOf('First?') < user.indexOf('Yes.') && user.indexOf('Yes.') < user.indexOf('Why?'));

    const ran = [];
    const t = await callReviewClaudeWithTools({
      caller, system: ['A'], messages: [{ role: 'user', content: 'Where?' }],
      tools: [{ name: 'search_book', description: 'Search', input_schema: { type: 'object' } }],
      runTool: async (name, input) => { ran.push([name, input]); return 'block 12'; },
    });
    assert.equal(t.text, 'Found it in DP6.');
    assert.equal(t.toolCalls, 2);
    assert.deepEqual(ran, [['search_book', { query: 'kill switch' }]]); // a name that is not offered never runs
    assert.match(b.calls()[2].user, /block 12/);
    assert.match(b.calls()[2].user, /no lookup called "delete_all"/);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in before)) delete process.env[k];
    Object.assign(process.env, before);
  }
});

test('claude on the plan has no tools, settings or connectors, a pinned model, and drops a paid key', () => {
  const sh = readFileSync(new URL('../ops/claude-plan/claude-text', import.meta.url), 'utf8');
  for (const part of ['--tools ""', '--setting-sources ""', '--strict-mcp-config', '--no-session-persistence', '--model claude-opus-5-5']) {
    assert.ok(sh.includes(part), part);
  }
  assert.match(sh, /unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL/);
  assert.equal(PLAN_MODEL, 'baton:claude-opus-5-5');
});
