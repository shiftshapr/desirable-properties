# Proof: estate panel with events, latest article and socials (2026-12-19)

## Tests

`cd challenge-site && npm run test:estate-substack` → 16 pass, 0 fail (the 8 existing Substack tests, plus
`scripts/estate-events.test.mjs`: Pacific offsets, subject split, next Monday from the plan when the last
dp-roundups entry has passed, a Luma entry winning over the plan, a Monday staying on until it ends, proposed
subjects never shown, featured events' lead time, end, URL checks and site limits, carousel order, socials order
and the per-site Substack link).

`npx tsc --noEmit` clean; `npx eslint` clean on every changed file.

## Browser (Playwright, Chromium, America/Los_Angeles)

A bare page with `<div data-estate-substack data-site="Meta-Layer Initiative">` and this branch's
`public/estate/substack-panel.js`, against a local `/api/estate/panel` built on `src/lib/estate-events.ts`,
`src/lib/estate-social.ts` and the real `src/data/session-plan.json`, with the clock at Sat 19 Dec 2026 8 AM PT and a
fixture gometa post (this container cannot reach *.substack.com).

- Left: "Meta-Layer Monday · Retrospective on the experiment · Mon, Dec 21 · 10:00–11:30 AM PST", "See the calendar"
  (no Luma link exists for 21 Dec yet, so it links to /calendar#planned-2026-12-21).
- Right: "Latest on Substack · Pro Human-Nature-AI · Where Are All the Digital Knowledge Builders?".
- Bottom: "Follow us at" Substack (utm-tagged), YouTube, X, TikTok.
- With a fixture Coordination Summit in estate-events.json: two slides, dots and arrows; Next shows the summit.
- 390px wide: halves stack, events first.

Screenshots: `proof/estate-panel/desktop.png`, `desktop-carousel.png`, `desktop-carousel-next.png`,
`mobile-carousel.png`.

## Not yet proved

Live on staging after merge: `curl -s 'https://staging.desirableproperties.org/api/estate/panel?site=themetalayer.org' | jq '.substack.post.title, .events[].title, [.socials[].name]'`.

## Follow strip from the social canon (2026-12-19, second PR)

Socials now come from Bridgit-DAO/meta-console `estate-canon/socials.yaml` (staging, 29548d7), copied by
`challenge-site/scripts/sync-estate-socials.mjs` into `src/data/estate-socials.json` (public fields only).
`npm run test:estate-substack` → 17 pass, 0 fail. For themetalayer.org the strip shows, in order: Substack (gometa),
YouTube @meta-layer, LinkedIn The Meta-Layer, X @bridgitdao, Instagram @daveedbenjamin, TikTok @bridgitdao,
Facebook daveedbenjamin333 (`proof/estate-panel/desktop.png`). Bluesky stays out until the canon marks it active.

## Coordination Summit save-the-date (2026-12-19, third PR)

`src/data/estate-events.json`: Coordination Summit, Thursday 18 March 2027, all day, tentative (owner, 19 Dec 2026),
shown from 120 days before. Events gain `allDay` (date only, no hours) and `tentative` ("· Tentative").
`npm run test:estate-substack` → 18 pass, 0 fail. Carousel: Monday 21 Dec first, Next → "Save the date · Coordination
Summit · Thursday, March 18, 2027 · Tentative" (`proof/estate-panel/desktop-carousel-next.png`).
