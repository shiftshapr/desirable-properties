---
name: simplify-site-navigation
description: Review and simplify a site's navigation for newcomers (fewer header items, hub pages of option cards, a grouped footer, a phase-aware home page), then ship it to staging with tests. Use when asked to make a site less daunting, easier to find your way around, or more engaging for first-time visitors.
---

# Simplify site navigation for newcomers

Worked example: desirableproperties.org, December 2026 (DP PRs 649, 650, 651). The header went from about a dozen
dropdown entries to five, the home page from 10,167 px to 4,182 px tall on desktop (21,334 to 8,347 px on a phone),
and everything that left the header moved to hub pages and the footer, so no page lost its way in.

## 1. Evaluate first, as a newcomer

1. List every header item, dropdown entry, footer link and home-page section. Note where each one lands.
2. Read the home page top to bottom on a desktop and a phone (Playwright screenshots at 1440 px and 390 px). Measure
   the page height. Write down what a first-time visitor cannot answer in ten seconds: what is this, what is happening
   now, what can I do today.
3. Find the internal jargon (product names, process names, version numbers) that a stranger meets before any
   explanation.
4. Check every claim on the page with the owner before calling anything "coming soon" or "open". (On DP, passage-level
   patching had worked for months; Version 1.1 had frozen and new proposals went to 1.2.)
5. Write the review and a proposal (a Claude Doc or artifact), with a mockup, and get the owner's OK before building.

## 2. The pattern

- **Header: about five items, each a goal, not a department.** DP: Start here, This week, The book, Community, About,
  plus Sign in. Each opens a short menu (at most four options plus "See all: X") and its label links to a hub page.
- **A live status badge on the item that changes week to week** (DP: "This week" shows the current phase with a
  coloured dot, such as "Vote open · 31 hours"). Read the state with a short timeout so it never holds a page up.
- **Hub pages:** one page per header item, a short header and option cards (title, one line, a call to action). The
  same data feeds the menu, the hub page and the home tiles, so they can't drift apart.
- **Footer: grouped columns hold everything else** (DP: Take part; Records and process; Learn; Help and settings),
  plus one engagement line such as "Get reminders before each session".
- **Home page:** hero with one main button; a "This week" card that says what is happening now and the one thing to do;
  "Choose your way in" tiles (one per hub, two options each); social proof (people who come back: only people with
  two or more visits, never one-time visitors); the book or product; then a short preview with "See all" folded away.
- **Phone menu:** cards with a one-line description each, the live badge, and a pointer to the footer for the rest.
- Keep every section on the home page at the same content width (DP: `mx-auto max-w-6xl px-4 sm:px-6`), including
  panels injected by shared scripts.

## 3. Where it lives on DP (challenge-site/)

- `src/lib/hubs.ts`: hubs, their options (`inMenu`, `onHome`) and hrefs. The single source for menus, hub pages and
  home tiles.
- `src/lib/siteNav.ts`: `buildSiteNavLinks()` builds the header from the hubs.
- `src/lib/footer-links.ts`: the footer columns.
- `src/lib/this-week.ts` (+ `this-week.server.ts`, `this-week-tones.ts`): the phase-aware status and badge.
- `src/components/hubs/*`: HubCards, HubHeader, ThisWeekCard, WhoComes.
- `src/components/SiteHeaderNav.tsx`, `SiteFooter.tsx`, `src/app/page.tsx`, `src/app/this-week`, `src/app/community`.

## 4. Build and prove

1. Branch from `origin/staging`; open the PR into `staging` (never `main`, never `staging` as the head).
2. Tests: `npm run test:site-nav` (menu sizes, See all links, hub hrefs exist), `npm run test:current-session`,
   `npm run test:introductions`; `npx tsc --noEmit`; `npx next build`.
3. Browser checks on a local `next dev`: `scripts/nav-dropdown-push.test.mjs` (dropdowns with the Canopi sidebar both
   closed and open) and `scripts/current-session-click.test.mjs` (desktop, sidebar open, phone). Screenshot desktop
   and phone; compare page heights with the start.
4. A local build can't reach Gov Hub or the book host, so counts like "0 active workgroups" or a missing cover are
   local artefacts, not production facts. Say so in the review.
5. Merge into staging only with the `agree` check green; wait for the `staging/desirableproperties-staging` status;
   then release to production through a release PR into `main` that the owner merges. Add a `changelog.json` entry
   for any change under `challenge-site/src/` (the release check requires it).

## 5. Rules learned

- Never drop a page; move it to a hub page or the footer.
- Wording must match the real state of the project (versions, what is open, what already works).
- Social proof shows only people who came back (two or more sessions).
- Panels from shared scripts get the same width as the rest of the page.
