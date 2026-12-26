# Canopi on pad pages

Each pad on desirableproperties.org can have Canopi beside it, on or off (owner, 24 Dec 2026). It starts closed and
nobody needs it to use a pad. Code: `challenge-site/src/lib/pads/pad-canopi.ts`, `src/components/pads/PadCanopi.tsx`.

| Pad | Where the switch is |
|---|---|
| Learning pads, feature pads, the book club | Gov Hub's pad builder: Basics, "People can talk about this pad in Canopi". The site follows it within about a minute |
| Proposal pads, meeting pads | `SITE_PAD_CANOPI` in `pad-canopi.ts`, by page address (`/pads/proposals/<id>`, or `/pads/proposals/*` for all) |
| Idea pads, proposer pads | None: these pads are private and a Canopi comment is not |

## The setting in Canopi

The site's embed (`7f3e9a2b-1c4d-5e6f-8a9b-0d1e2f3a4b5c`) shows only on the pages listed in Canopi's own settings
([CANOPI-EMBED-PERSPECTIVE.md](CANOPI-EMBED-PERSPECTIVE.md), step 3). Add the exception rule `/pads/*` there, for
staging Canopi and for production. Until then a pad that is switched on loads the script and shows nothing.

On 24 December 2026 `/papers/communities` was in that state on production: the page loads Canopi and its text sends
people to the discussion, but no Canopi button showed. `/papers/*` is probably missing from the same list.

## Two addresses, two discussions

Canopi keeps a discussion for each web address. A learning pad open on both Gov Hub and this site has one on each.
