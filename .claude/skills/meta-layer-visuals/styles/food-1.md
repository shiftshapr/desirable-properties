# Style 1: food-1

From the RegenWorld *Catalysis 1: Food Systems* page (Don Tipping's talk, 1 Dec 2026, mockup 2 Dec,
https://claude.ai/artifact/UWQAaA1yX75jZAmDVWVRez). Earthy and calm, as if a gardener drew it: one simple, labelled
figure per idea on a field-green card. Default style for session pads, decks and the DP book (Daveed, 3 and 7 Dec).

## Tokens

| token | light | dark | use |
|---|---|---|---|
| bg | `#f3f5ee` pale field | `#141a13` | page ground |
| surface | `#ffffff` | `#1c241a` | cards |
| band | `#e6ebdc` sage | `#1a2218` | full-width bands, quiet boxes |
| ink | `#1f2a1c` deep forest | `#e7ecdf` | text |
| muted | `#5b6656` | `#a3ad9b` | captions, arrows, notes |
| line | `#cfd6c3` | `#334030` | borders, rules, timeline track |
| leaf | `#3f7a3a` | `#8cc47f` | main accent, done, "you", start |
| leaf-soft | `#d9e8cf` | `#25371f` | rings, chips |
| seed | `#b8862b` fava ochre | `#ddb25e` | eyebrows on cards, counts, "now", the destination |
| seed-soft | `#f2e4c4` | `#3a2f17` | |
| soil | `#6b4a2e` | `#c79a6f` | series tags, invitation band |
| tomato | `#c0462f` | `#e57a62` | the hard rung, the gateway, what breaks |
| sky | `#3c6f8f` | `#86b6d4` | groups, next, reflection |

Session pads and decks use the dark set; the food-1 page and most stand-alone pages use light. Light and dark both
live in `scripts/figure_svg.py` (`--theme`).

## Type

- Display and UI: **Bricolage Grotesque** 500 / 700 / 800. Headings 800 with slight negative tracking on the web.
- Body: **Literata** (serif) on web pages; Inter in decks.
- Eyebrow: small caps-style uppercase, 700, leaf (pages) or seed (cards). Tracked on the web only; never in Slides.
- Numbers in chips use tabular figures.

## Shapes

- Cards: 12-14 px radius on the web (28 on 1200 px figure cards), 1 px `line` border, `surface` fill.
- Pills (999 px radius) for chips, flow steps, "Start here", series number.
- Circles for timeline dots (32 px, 3 px border), ring figures and the round icons of "ways in".
- Arrows: muted, round caps, small solid triangle heads.
- Dashed borders mark something still open (questions, placeholders); a dashed divider sets a contrast apart.

## Signature moves

1. **The multiplying seed**: one big ochre bean → a 10 × 10 grid → a dense field, labelled `1 seed`, `~100`,
   `~10,000`, with the thing that doesn't multiply (a USB drive: 1) behind a dashed line.
2. **Rings that ripple**: filled leaf centre labelled "You", paler rings outward, short notes per ring.
3. **The ladder**: rungs hardest first, three bars per rung (tomato 3, seed 2, leaf 1), crops as pills, a leaf
   "Start here" pill on the easy rung.
4. **The pill flow**: steps as pills joined by arrows; first step tomato, last step seed, the rest leaf-soft.
5. **Timeline dots**: done is a filled leaf dot with ✓, now is seed, next is an outlined dot; small uppercase date
   above, bold title below, stat chips under that.
6. **Ideas grid**: cards with a soil-coloured kicker, a display heading, a short paragraph and an italic quote.
7. **Ways in**: a round coloured icon (one per colour token) beside a bold verb ("Grow", "Buy direct", "Teach").
8. **Bands**: sections alternate `bg` and `band`; the closing invitation is a soil band with a seed button.

## Don't

- Don't use stock photos, gradients, drop shadows or 3D.
- Don't add colours outside the tokens; pick by meaning (leaf good/start, seed now/destination, tomato hard/break).
- Don't fill a figure with decoration the source didn't give. Empty space is fine.
- Don't flatten figures into images in Slides.
