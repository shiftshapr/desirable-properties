// Ideas from a session: what the job may post, who may change what, and what the page shows.
// Run: node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs --test scripts/session-ideas.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  acceptsResponses, clock, handleIdeasGet, handleIdeasPost, personKey, readIdeas, readPadHref, standing, voiceHref,
} from '../src/lib/session-ideas/core.ts';
import { MAX_TRIES, fresh, padRequest, prototypeDocument, readVersion, waiting } from '../src/lib/session-ideas/versions.ts';

const data = (p) => new URL(`../src/data/${p}`, import.meta.url);
const SEED = JSON.parse(readFileSync(data('session-ideas.json'), 'utf8')).sessions;
const S = 'listening-2026-12-28';
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const idea = (over = {}) => ({ id: 'one', title: 'One idea', group: 'next', said: [{ name: 'Rick Botelho', t: 60, quote: 'we could make one page' }], ...over });
const problems = (over) => {
  const r = readIdeas({ session: S, ideas: [idea(over)] });
  return r.ok ? [] : r.problems;
};

test('the ideas kept in the repo pass the same checks, and every quote is the speaker’s own words at that moment', () => {
  for (const [session, ideas] of Object.entries(SEED)) {
    const r = readIdeas({ session, ideas });
    assert.deepEqual(r.ok ? [] : r.problems, []);
    assert.deepEqual(r.ideas, ideas);
    for (const x of ideas) {
      for (const v of x.said) {
        const file = data(`${v.session ?? session}-transcript.json`);
        assert.ok(existsSync(file), `${x.id}: no transcript for ${v.session ?? session}`);
        const turns = JSON.parse(readFileSync(file, 'utf8')).turns.filter((t) => t.t === v.t);
        assert.ok(turns.length, `${x.id}: no turn at ${v.t}`);
        if (v.quote) {
          assert.ok(turns.some((t) => t.speaker === v.name && norm(t.text).includes(norm(v.quote))), `${x.id}: ${v.quote}`);
        }
      }
    }
  }
});

test('a posted list is refused whole, with the reasons', () => {
  assert.deepEqual(problems({}), []);
  assert.match(problems({ id: 'Not A Slug' })[0], /slug/);
  assert.match(problems({ group: 'build' })[0], /group/);
  assert.match(problems({ said: [] })[0], /one person/);
  assert.match(problems({ text: 'Write to rick@example.org' })[0], /contact/);
  assert.match(problems({ text: 'See https://example.org' })[0], /links/);
  assert.match(problems({ title: 'One \u2014 two' })[0], /em dash/);
  assert.match(problems({ group: 'guide' })[0], /question/);
  assert.match(problems({ text: 'Rick Botelho offered to ask.' })[0], /names/);
  const four = ['a', 'b', 'c', 'd'].map((id) => idea({ id, group: 'make' }));
  assert.match(readIdeas({ session: S, ideas: four }).problems[0], /at most 3/);
  assert.equal(readIdeas({ session: S, ideas: four.slice(1) }).ok, true);
  assert.equal(readIdeas({ session: S, ideas: [idea(), idea()] }).ok, false, 'an id twice');
  assert.equal(readIdeas(null).ok, false);
});

const OPENS = '2026-12-29T04:00:00Z';
const ENDED = '2026-12-28T19:31:00Z';
function fake({ viewer = null, admin = false, now = '2026-12-29T05:00:00Z', ideas } = {}) {
  const state = { ideas: ideas ?? structuredClone(SEED[S]), status: {}, choices: [], responses: [], pads: [], govHub: true };
  let n = 0;
  const live = (r) => !r.withdrawn_at;
  return {
    state,
    as(v, a = false) { viewer = v; admin = a; return this; },
    readSession: async () => viewer,
    isAdmin: async () => admin,
    council: () => [{ userId: 'u-leandra', name: 'Leandra Preston' }],
    times: (s) => (s === S ? { opensAt: OPENS, heldTo: ENDED } : null),
    rows: async () => state,
    addResponse: async (_s, r) => {
      if (r.kind === 'help' && state.responses.some((x) => live(x) && x.kind === 'help' && x.idea_id === r.ideaId && x.user_id === r.userId)) return { ok: false, code: 'already' };
      state.responses.push({ id: `r${++n}`, idea_id: r.ideaId, user_id: r.userId, name: r.name, kind: r.kind, body: r.body, created_at: now, withdrawn_at: null, hidden_at: null, hidden_by_name: null, hidden_reason: null });
      return { ok: true };
    },
    withdrawResponse: async (_s, id, userId) => {
      const r = state.responses.find((x) => x.id === id && x.user_id === userId && live(x));
      if (!r) return { ok: false, code: 'not_yours' };
      r.withdrawn_at = now;
      return { ok: true };
    },
    withdrawHelp: async (_s, ideaId, userId) => {
      const r = state.responses.find((x) => x.kind === 'help' && x.idea_id === ideaId && x.user_id === userId && live(x));
      if (!r) return { ok: false, code: 'not_found' };
      r.withdrawn_at = now;
      return { ok: true };
    },
    hideResponse: async (_s, id, by, reason) => {
      Object.assign(state.responses.find((x) => x.id === id), { hidden_at: now, hidden_by_name: by.name, hidden_reason: reason });
      return { ok: true };
    },
    chooseVoice: async (_s, ideaId, person, choice) => {
      state.choices = state.choices.filter((c) => !(c.ideaId === ideaId && c.person === person));
      if (choice) state.choices.push({ ideaId, person, choice });
    },
    setPadOpen: async (slug, open) => { if (state.govHub) state.pads.push(`${open ? 'open' : 'close'} ${slug}`); return state.govHub; },
    saveStatus: async (_s, ideaId, status) => { state.status[ideaId] = status; },
    allowHit: () => true,
    now: () => new Date(now),
  };
}
const RICK = { userId: 'u-rick', displayName: 'Rick Botelho' };
const ANA = { userId: 'u-ana', displayName: 'Ana Ruiz' };
const LEANDRA = { userId: 'u-leandra', displayName: 'leandra' };
const post = async (deps, body, headers = { 'Content-Type': 'application/json' }) => {
  const res = await handleIdeasPost(new Request('https://x.test/', { method: 'POST', headers, body: JSON.stringify(body) }), S, deps);
  return { status: res.status, body: await res.json() };
};
const get = async (deps) => (await handleIdeasGet(S, deps)).json();
const find = (view, id) => view.ideas.find((x) => x.id === id);

test('anyone can read; only signed-in people can write, in JSON, while it is open', async () => {
  const deps = fake();
  const view = await get(deps);
  assert.equal(view.ideas.length, 15);
  assert.equal(view.ideas.filter((x) => x.group === 'make').length, 2);
  assert.equal((await handleIdeasGet('listening-1999-01-01', deps)).status, 404);
  assert.equal((await post(deps, { action: 'help', idea: 'year-in-review-page', name: 'Ana Ruiz' })).status, 401);
  assert.equal((await post(deps.as(ANA), { action: 'help', idea: 'year-in-review-page', name: 'Ana Ruiz' }, { 'Content-Type': 'text/plain' })).status, 415);
  const before = fake({ viewer: ANA, now: '2026-12-29T03:59:00Z' });
  assert.equal((await post(before, { action: 'note', idea: 'consent-tools', name: 'Ana Ruiz', body: 'Ours' })).body.code, 'closed');
  assert.equal(acceptsResponses({ opensAt: OPENS, heldTo: ENDED }, new Date('2027-01-12T00:00:00Z')), false);
  assert.equal(acceptsResponses({ opensAt: null, heldTo: ENDED }, new Date(OPENS)), false);
});

test('notes and offers carry a real name, can be taken back by their writer only, and hidden by the council with a reason', async () => {
  const deps = fake({ viewer: ANA });
  assert.equal((await post(deps, { action: 'note', idea: 'consent-tools', name: 'ana@x.org', body: 'Our co-op' })).status, 400);
  const added = await post(deps, { action: 'note', idea: 'consent-tools', name: 'Ana Ruiz', body: '  Our co-op\n\n\n\nwould try it ' });
  const note = find(added.body, 'consent-tools').notes[0];
  assert.equal(note.body, 'Our co-op\n\nwould try it');
  assert.equal(note.mine, true);
  assert.equal(find((await post(deps, { action: 'help', idea: 'consent-tools', name: 'Ana Ruiz' })).body, 'consent-tools').helpers.length, 1);
  assert.equal((await post(deps, { action: 'help', idea: 'consent-tools', name: 'Ana Ruiz' })).status, 409);
  assert.equal(find((await post(deps, { action: 'unhelp', idea: 'consent-tools' })).body, 'consent-tools').helpers.length, 0);
  assert.equal((await post(deps.as(RICK), { action: 'remove', idea: 'consent-tools', id: note.id })).status, 403);
  assert.equal((await post(deps, { action: 'hide', idea: 'consent-tools', id: note.id, reason: 'Off topic, please' })).status, 403);
  assert.equal((await post(deps.as(LEANDRA), { action: 'hide', idea: 'consent-tools', id: note.id, reason: 'no' })).status, 400);
  const hidden = find((await post(deps, { action: 'hide', idea: 'consent-tools', id: note.id, reason: 'Posted by mistake' })).body, 'consent-tools').notes[0];
  assert.deepEqual([hidden.body, hidden.hidden.by], ['', 'Leandra Preston']);
});

test('only the person credited takes their name off or their idea back', async () => {
  const deps = fake({ viewer: ANA });
  assert.equal((await post(deps, { action: 'takeback', idea: 'year-in-review-page' })).status, 403);
  assert.equal((await post(deps, { action: 'takeback', idea: 'year-in-review-page', person: 'Rick Botelho' })).status, 403, 'a name in the body is for admins only');
  deps.as(RICK);
  assert.equal(find(await get(deps), 'year-in-review-page').yours, true);
  let x = find((await post(deps, { action: 'unname', idea: 'year-in-review-page' })).body, 'year-in-review-page');
  assert.equal(x.voices[0].name, 'A participant');
  assert.equal(x.quote, null, 'the quote goes with the name');
  assert.equal(x.yourNameOff, true);
  assert.equal(JSON.stringify(await get(deps.as(null))).includes('high-level and benefit-focused'), false);
  x = find((await post(deps.as(RICK), { action: 'restore', idea: 'year-in-review-page' })).body, 'year-in-review-page');
  assert.equal(x.voices[0].name, 'Rick Botelho');
  assert.equal(find((await post(deps, { action: 'takeback', idea: 'year-in-review-page' })).body, 'year-in-review-page'), undefined, 'only the host is left');
  const help = find((await post(deps, { action: 'takeback', idea: 'yes-and-i-will-help' })).body, 'yes-and-i-will-help');
  assert.deepEqual(help.voices.map((v) => v.name), ['Stefan Berres', 'Daveed Benjamin'], 'somebody else still stands behind it');
  assert.ok(standing(SEED[S].find((i) => i.id === 'newcomer-orientation'), []).stays, 'the host’s own idea stays');
  const byAdmin = await post(deps.as(ANA, true), { action: 'restore', idea: 'year-in-review-page', person: 'rick botelho' });
  assert.ok(find(byAdmin.body, 'year-in-review-page'));
});

test('the council holds an idea with a public reason; a held idea takes no notes', async () => {
  const deps = fake({ viewer: LEANDRA });
  const held = await post(deps, { action: 'hold', idea: 'examples-and-case-studies', reason: 'Ask the people in them first' });
  assert.equal(find(held.body, 'examples-and-case-studies'), undefined);
  assert.equal(held.body.held[0].reason, 'Ask the people in them first');
  assert.equal((await post(deps.as(ANA), { action: 'note', idea: 'examples-and-case-studies', name: 'Ana Ruiz', body: 'Hello there' })).status, 409);
  assert.equal((await post(deps, { action: 'release', idea: 'examples-and-case-studies' })).status, 403);
  assert.ok(find((await post(deps.as(LEANDRA), { action: 'release', idea: 'examples-and-case-studies' })).body, 'examples-and-case-studies'));
});

test('only a site admin links a pad, on our own sites, never by its private test link', async () => {
  const deps = fake({ viewer: LEANDRA });
  const good = 'https://interfacehub.net/pads/year-in-review';
  assert.equal((await post(deps, { action: 'pad', idea: 'year-in-review-page', href: good })).status, 403);
  deps.as(ANA, true);
  assert.equal((await post(deps, { action: 'pad', idea: 'year-in-review-page', href: 'https://evil.example/pads/x' })).status, 400);
  assert.equal(find((await post(deps, { action: 'pad', idea: 'year-in-review-page', href: good })).body, 'year-in-review-page').padHref, good);
  assert.equal(find((await post(deps, { action: 'outcome', idea: 'year-in-review-page', text: 'It goes on.' })).body, 'year-in-review-page').padHref, good, 'kept');
  assert.equal(find((await post(deps, { action: 'pad', idea: 'year-in-review-page', href: '' })).body, 'year-in-review-page').padHref, null);
  for (const bad of ['http://interfacehub.net/pads/x', 'https://interfacehub.net/pads/x?token=1', 'https://interfacehub.net.evil.example/pads/x', 'https://interfacehub.net/login', 'javascript:alert(1)']) {
    assert.equal(readPadHref(bad), null, bad);
  }
});

test('a site admin starts any idea, and only an admin', async () => {
  const deps = fake({ viewer: LEANDRA });
  const id = 'consent-tools';
  const queue = () => waiting(deps.state, new Set()).map((x) => x.id);
  assert.deepEqual(queue(), ['yes-and-i-will-help', 'examples-and-case-studies'], 'the week’s picks wait by themselves');
  assert.equal(find(await get(deps), 'yes-and-i-will-help').version, 'coming');
  assert.equal(find(await get(deps), id).admin, null, 'the buttons are for site admins');
  assert.equal((await post(deps, { action: 'start', idea: id })).status, 403);
  const x = find((await post(deps.as(ANA, true), { action: 'start', idea: id })).body, id);
  assert.equal(x.version, 'coming');
  assert.ok(queue().includes(id));
  Object.assign(deps.state.status[id], { tries: MAX_TRIES, problem: 'no' });
  assert.equal(queue().includes(id), false, 'left alone after a few failed tries');
  assert.equal(find(await get(deps), id).admin.failed, true);
  await post(deps, { action: 'start', idea: id });
  assert.ok(queue().includes(id), 'and tried again when an admin says so');
  assert.equal(waiting(deps.state, new Set([id])).some((i) => i.id === id), false, 'made once');
});

test('an idea with its own page links there, and no first version is made', async () => {
  const ideas = [idea({ group: 'make', page: '/year-in-review/2026' })];
  const r = readIdeas({ session: S, ideas });
  assert.equal(r.ideas[0].page, '/year-in-review/2026');
  for (const bad of ['https://x.test/', '//x.test', '/a?b=1', 'javascript:alert(1)', '/../x']) assert.match(problems({ page: bad })[0], /page/, bad);
  const deps = fake({ viewer: ANA, admin: true, ideas });
  assert.deepEqual(waiting(deps.state, new Set()), []);
  assert.equal((await get(deps)).ideas[0].version, null);
  assert.equal((await post(deps, { action: 'start', idea: 'one' })).status, 409);
});

test('the pad closes with its idea, and nothing changes here while Gov Hub does not answer', async () => {
  const id = 'year-in-review-page';
  const deps = fake({ viewer: LEANDRA });
  const pad = { padSlug: 'idea-2026-12-28-year', padHref: 'https://interfacehub.net/pads/the-overweb/idea-2026-12-28-year/' };
  deps.state.status[id] = { ...pad };
  await post(deps, { action: 'hold', idea: id, reason: 'Ask Rick first' });
  await post(deps, { action: 'release', idea: id });
  await post(deps.as(RICK), { action: 'takeback', idea: id });
  await post(deps, { action: 'restore', idea: id });
  assert.deepEqual(deps.state.pads, ['close', 'open', 'close', 'open'].map((x) => `${x} ${pad.padSlug}`));
  assert.equal((await post(deps.as(LEANDRA), { action: 'closepad', idea: id })).status, 403);
  let x = find((await post(deps.as(ANA, true), { action: 'closepad', idea: id })).body, id);
  assert.deepEqual([x.padHref, x.version], [null, 'closed']);
  await post(deps.as(LEANDRA), { action: 'hold', idea: id, reason: 'Ask Rick first' });
  deps.state.pads.length = 0;
  await post(deps, { action: 'release', idea: id });
  assert.deepEqual(deps.state.pads, [], 'a pad an admin closed stays closed when the idea comes back');
  x = find((await post(deps.as(ANA, true), { action: 'openpad', idea: id })).body, id);
  assert.equal(x.padHref, pad.padHref);
  assert.equal((await post(deps, { action: 'pad', idea: id, href: '' })).status, 409, 'its own pad is closed, not unlinked');
  deps.state.govHub = false;
  assert.equal((await post(deps, { action: 'hold', idea: id, reason: 'Ask Rick first' })).status, 502);
  assert.ok(find(await get(deps), id), 'still there, with its pad');
  assert.equal((await post(deps.as(RICK), { action: 'takeback', idea: id })).status, 502);
});

test('a first version is checked, and its clickable page can reach nothing', () => {
  const text = { type: 'text', title: 'It', content: { markdown: 'Hello' } };
  const bad = (over) => { const r = readVersion({ title: 'One', sections: [text], ...over }); return r.ok ? '' : r.problems.join(' '); };
  assert.equal(bad({}), '');
  assert.match(bad({ title: '' }), /title/);
  assert.match(bad({ sections: [] }), /nothing to show/);
  assert.match(bad({ sections: [{ type: 'embed', content: {} }] }), /not a section/);
  for (const p of ['<img src="https://x.test/a.png">', '<script src="//x.test/a.js"></script>', '<iframe></iframe>', '<form action="/x"></form>', "<script>fetch('/api/me')</script>",
    "<script>location.href='/x'</script>", '<script>window.top.location="/x"</script>', '<input type="password">', '<meta http-equiv="refresh" content="0">', 'x'.repeat(60_001)]) {
    assert.match(bad({ prototype: p }), /prototype/, p.slice(0, 60));
  }
  const page = '<style>p{color:#111}</style><p>Sample</p><button onclick="this.textContent=1">Go</button>';
  assert.equal(bad({ prototype: page, sections: [] }), '');
  const doc = prototypeDocument(page);
  assert.ok(doc.indexOf("default-src 'none'") < doc.indexOf('<style>'), 'the policy comes before anything of the model’s');
  const frame = readFileSync(new URL('../src/app/events/[slug]/ideas/[idea]/page.tsx', import.meta.url), 'utf8');
  assert.match(frame, /sandbox="allow-scripts"/);
  assert.match(frame, /made by Claude/);
});

test('what Gov Hub is asked to open names nobody', () => {
  const x = SEED[S].find((i) => i.id === 'yes-and-i-will-help');
  const { version } = readVersion({ title: 'One', guesses: ['A'], sections: [], prototype: '<p>Sample</p>' });
  const body = padRequest('https://desirableproperties.org', S, x, version);
  assert.match(body.slug, /^idea-2026-12-28-[a-z0-9-]{1,59}$/);
  assert.equal(body.sessionLabel, 'the December 28 listening session');
  assert.equal(body.tryUrl, `https://desirableproperties.org/events/${S}/ideas/${x.id}`);
  for (const v of x.said) assert.equal(JSON.stringify(body).includes(v.name), false);
  assert.equal(fresh(S, new Date('2027-01-05T00:00:00Z')), true);
  assert.equal(fresh(S, new Date('2027-03-01T00:00:00Z')), false);
});

test('times and names', () => {
  assert.equal(clock(5272), '01:27:52');
  assert.equal(personKey('José  ÁLVAREZ '), 'jose alvarez');
  assert.equal(voiceHref({ session: null, t: 70 }, [10, 60, 90]), '#t-60', 'the turn the moment falls in');
  assert.equal(voiceHref({ session: 'listening-2026-12-21', t: 70 }, [10]), '/events/listening-2026-12-21#t-70');
});
