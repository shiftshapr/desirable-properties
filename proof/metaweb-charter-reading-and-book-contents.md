# Metaweb Charter in the 7 Dec reading + book Contents page (2026-12-06)

## Tests
- `node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs --test scripts/book-club.test.mjs` → 6 pass, 0 fail (new test: the 7 Dec meeting reads ML-Draft-058 and ML-Draft-029; the pad defaults to it before 7 Dec).
- Same runner: current-session 37/37, session-record 10/10, meeting-pads 9/9 pass.
- `npx tsc --noEmit -p challenge-site` → 0 errors.

## Browser (Playwright, local static server with /viewer/* → viewer.htm, external hosts blocked)
- /viewer/contents: 29 entries, groups "Front matter" and "The Desirable Properties"; header "Contents · page 3 of 31"; sidebar lists Contents after "Edition and license".
- Click DP5 on the Contents page → /viewer/dp05, "DP5 – Decentralized Namespace".
- /viewer/edition Next → contents. /viewer/toc → Contents page. Cover page has the "Table of contents" link.
- No page errors.
- Screenshots: project files book-toc/contents-desktop.png, book-toc/contents-mobile.png.

## Not checked
- The Gov Hub URL https://interfacehub.net/doc/draft/ML-Draft-029/read/ could not be opened from the cloud (Gov Hub is blocked); it follows the same pattern as the working ML-Draft-058 link, and the Gov Hub API confirms ML-Draft-029 is "The Metaweb Charter" (approved).
