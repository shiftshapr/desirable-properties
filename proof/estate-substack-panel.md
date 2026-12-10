# Proof: estate Substack panel (2026-12-10)

## Tests

`cd challenge-site && npm run test:estate-substack` → 8 pass, 0 fail
(feed parsing, newest-by-date, site → publication map for every estate host, 10-minute cache, refetch after it,
no rollback to an older stored feed, last good copy when Substack is down, one request for concurrent reads).

`npx tsc --noEmit` clean; `npx eslint` clean on every changed file.

## Browser (Playwright, Chromium)

A page laid out like webfour.foundation's home (`<div data-dp-v1-panel data-site="Web4 Foundation">` + the
`v1-launch-panel.js` tag, nothing else) served with this branch's `public/estate/` and a local
`/api/estate/substack` built on `src/lib/estate-substack.ts`, with a fixture gometa feed (this container cannot
reach *.substack.com).

- `v1-launch-panel.js` loaded `substack-panel.js` by itself; the panel was inserted directly after the promo mount,
  with `data-site="Web4 Foundation"` carried over.
- Kicker "Latest on Substack · Pro Human-Nature-AI", title "Where Are All the Digital Knowledge Builders?".
- Links: post and Subscribe (`https://gometa.substack.com/subscribe`), both tagged
  `utm_source=Web4%20Foundation&utm_medium=estate-substack-panel`.
- `data-substack="off"` on the promo mount → no Substack panel.
- The API server fetched `https://gometa.substack.com/feed` once for two page loads (cache).

Screenshots: `proof/estate-substack-panel/desktop.png`, `proof/estate-substack-panel/mobile.png`.
(The "Â·" in the Version 1.0 panel's kicker and its missing cover are artefacts of the local test server's
missing charset header and the sandbox's blocked image host, not of this change.)

## Not yet proved

Live freshness against real Substack feeds: to check on staging after merge, with
`curl -s 'https://staging.desirableproperties.org/api/estate/substack?pub=gometa' | jq '.post.title, .post.publishedAt, .fetchedAt'`
for each of gometa, layers, livethestory, dia.
