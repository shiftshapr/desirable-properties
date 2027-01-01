---
name: meta-layer-visuals
description: Every picture for meta-layer, DP, Canopi or RegenWorld material. Article images (Substack posts and essays) are made by ChatGPT through Baton in the luminous-civic style. Concept figures for session pads, decks, the DP book and web pages are drawn in the food-1 style from a talk, meeting, chapter or proposal. Use when an article needs images, or when asked for visuals, diagrams or figures.
---

# Meta-layer visuals

**Writing or illustrating an article? Go to section 7.** ChatGPT makes article images through Baton. Sections 1 to 6 are
for concept figures, which our own code draws.

One skill for every concept figure we make: session pad visuals, Monday deck slides, DP book diagrams, artifact
pages and social cards. It holds the **method** (how to find the idea and pick a form), the **rules** that never
change, the **forms** (a shared vocabulary), and the **styles** (how a figure looks). Styles are swappable: food-1 is
style 1, and more will be added under `styles/`.

Origin: on 2 Dec 2026 Don Tipping's Catalysis 1 talk was translated into the food-1 page
(https://claude.ai/artifact/UWQAaA1yX75jZAmDVWVRez): one fava bean becomes ten thousand, find your ring, the
grower's ladder, the gateway tomato. Daveed made that lexicon the default for session pads (3 Dec) and decks (7 Dec),
and the 53 DP book diagrams were drawn in it (5 Dec, https://claude.ai/artifact/HEcNz8DNSwm3RK3CzCSqYB).

## 1. Find the ideas worth drawing

Read the whole source first (transcript, chapter, proposal). Then list the ideas that are easier to **see** than to
read. Good signs:

- something multiplies or compounds (one seed, a hundred, ten thousand) → `growth`
- something widens from the self outward (you, family, community, city) → `rings`
- a path with an easy start and harder steps → `ladder`
- a chain of steps or a pipeline (right → property → requirement → decision record → code) → `flow`
- a cycle that comes back to its start (propose, vote, publish, propose) → `loop`
- dates that matter (freeze, publish, enter) → `timeline`
- a before/after or today/proposed contrast that is the point → `contrast`
- categories side by side, or stages with what belongs to each → `columns`
- what a thing holds (an object, a record, a bridge) → `spec`
- a chain of dependencies where each link can fail → `chain`

Skip it when the picture would only repeat the sentence, when it is a list of who said what, or when the result is
already shown elsewhere (ballot results have their own component). As a guide: three to six figures for a 90-minute
session, never more than one per summary item; a book chapter gets as many as help, no cap.

The strongest figure is usually the speaker's own image (Don's fava bean next to a USB drive). Look for the moment
they held something up, drew on a whiteboard or said "picture this", and draw that.

## 2. Rules (every style, every medium)

1. **Never invent.** Every label, number, step and person comes from the source (what was said, the chapter text,
   the draft ballot). Approximate numbers keep their "~". A proposal stays labelled as a proposal. If the source has
   four steps, the figure has four. If a figure needs something the source doesn't say, leave it out or ask.
2. **No outside analogies or brainstorms** dressed up as the speaker's idea.
3. **One idea per figure**, with a heading that names it in a few plain words and an eyebrow that says what kind of
   thing it is ("From Don's opening", "Proposed, on the ballot", "DP12, section 4").
4. **Caption says where it came from**: who said it and when (hh:mm:ss for transcripts), or the chapter section.
5. **Alt text carries the whole idea** in words, so the figure could be lost (screen readers, Deepi, search).
6. **Short labels**: one to four words. Plain English. No em dashes (the generators refuse them).
7. **No letter spacing** anywhere a deck or Slides will touch (Slides collapses it). Web pages may track eyebrows.
8. **Check every figure for overlaps** and clipped text before sending. `render_png.js` does this; for decks, look
   at every slide.
9. Book text and figures never refer to Canopi's (or any product's) build state; speak of the field generally.
10. Never draw bridges going straight into the Overweb registry: they enter only through the BRC-222 bridge registry
    (see project memory session-pad-visuals.md for the bridge facts Daveed corrected).

## 3. The figure spec (one format for every medium)

Every renderer takes the same JSON, so a figure can move from a session pad to a deck to a book card unchanged:

```json
{
  "id": "gateway-tomato",
  "eyebrow": "Don's theory",
  "heading": "The gateway tomato",
  "caption": "How a six-dollar-a-pound heirloom at the farmers market turns into a whole new life, in Don's words.",
  "alt": "A chain: heirloom tomato, then basil, cabbage, strawberries, raspberries, chickens, a bigger backyard, and mini goats.",
  "figure": { "form": "flow", "steps": ["Heirloom tomato", "Basil", "Cabbage", "Strawberries", "Raspberries", "Chickens", "A bigger backyard", "Mini goats"] }
}
```

Form shapes (the first six are `ConceptFigure` in `challenge-site/src/lib/sessions/session-record.ts`):

| form | fields | limits | pad | deck | card |
|---|---|---|---|---|---|
| `growth` | `stages: [{count, label}]`, optional `contrast: {count, label}` | 2-4 stages | ✓ | ✓ | ✓ |
| `rings` | `rings: [{label, note?}]`, innermost first | 2-5, label ≤ 30 chars | ✓ | ✓ | ✓ |
| `ladder` | `rungs: [{level, bars 1-3, items[], note?, start?}]`, hardest first | 2-5, one `start` | ✓ | ✓ | ✓ |
| `flow` | `steps: [string or {label, sub}]` | 2-9 | ✓ | ✓ | ✓ |
| `timeline` | `steps: [{when, title, text?, state}]`, state done/now/next/later | 2-6 | ✓ | ✓ | ✓ |
| `contrast` | `left`, `right`: `{title, sub?, items[]}` | 1-5 items | ✓ | ✓ | ✓ |
| `loop` | `steps`, optional `center` | 3-6 | | | ✓ |
| `columns` | `columns: [{title, color?, items[]}]`, `arrows?` | 2-4 cols, ≤ 8 items | | | ✓ |
| `spec` | `title`, `fields: [{name, desc?}]`, `color?` | 2-10 fields | | | ✓ |
| `chain` | `rows: [{name, desc?, failure}]`, `head?` | 2-7 | | | ✓ |

If an idea needs a form the lexicon lacks, add it as a **general** form (reused across sources, not a one-off
picture): first to `scripts/figure_svg.py`, then to the pad and deck renderers when they need it.

## 4. Pick the medium

| Where | How | Notes |
|---|---|---|
| **Session pad** (`/events/<slug>`) | Add the spec to the record notes' `## Visuals` JSON, with `afterSummary`. The pad's `ConceptVisual.tsx` draws it. | Full how-to: `docs/SESSION-PAD-VISUALS.md`. Generator refuses bad specs. |
| **Gov Hub pad sections** (feature, idea, learning, proposer pads) | Add the spec to a text section's `content.visuals` with `afterParagraph` (0 = before the text, missing = after it). Gov Hub draws it with `services/pad_figures.py` (a copy of `scripts/figure_svg.py`'s forms, food-1 dark) and the pad shows it after that paragraph. | Draft the figures from the section's own text, one or two per section where it helps. For a pad kept as a file (`scripts/feature_pads/<name>.json`), add them there and run `seed_feature_pad.py <name> --update-visuals`; other pads take them through the pad builder's definition. Changing a form here means copying it to `pad_figures.py`. |
| **Monday deck / any Slides** | A `visual` slide in the deck spec; `ops/session-deck/render_deck.py` draws native shapes. | Always native, editable shapes, text boxes and connectors, never images (Daveed, 7 Dec). Every slide gets speaker notes. Upload converted to Google Slides. |
| **Articles** (Substack posts, essays) | `scripts/article_images.py`: ChatGPT through Baton, style 2. | Section 7. Never another image maker. |
| **DP book, artifacts, email** | `python3 scripts/figure_svg.py specs.json OUT [--theme light]` (`body_svg()` gives the figure alone, for hosts that set heading and caption as HTML), then `node scripts/render_png.js OUT` (PNG at 2x + overlap check). | Book figures enter as Gov Hub patches (see project memory dp-book-diagrams.md). |
| **A whole web page** (like food-1 itself) | Write the page with the style's CSS tokens and components (`styles/<style>.md`), and publish it as an artifact. | Lay figures in full-width bands between reading sections. |

Run the card generator's tests with `python3 -m unittest discover -s .claude/skills/meta-layer-visuals/tests`.

## 5. Styles

| # | Style | Feel | File |
|---|---|---|---|
| 1 | **food-1** | Earthy, hand-of-the-gardener: field green ground, leaf / seed / soil / tomato / sky, heavy rounded display type | `styles/food-1.md` |
| 2 | **luminous-civic** | Article images: photoreal people and places in warm light, with a thin layer of light above them | `styles/luminous-civic.md` |

food-1 is the default for concept figures and luminous-civic for article images, unless the owner names another. To add
a figure style: write `styles/<name>.md` in the same
shape as food-1 (origin, tokens for light and dark, type, shapes, signature moves, don'ts), add its tokens to
`STYLES` in `scripts/figure_svg.py`, render `examples/food-1-talk.json` in it to compare, and add a row above.
Forms and rules do not change per style; only the look does.

## 6. Before you send

- Every figure passes the generator's checks and `render_png.js` reports no overlaps.
- Look at each PNG or slide yourself, at the size the reader will see it.
- Reread each label against the source. Remove anything you can't point to.
- Give the alt text and caption with the figure wherever it goes.

## 7. Article images (ChatGPT through Baton)

For every article, always (Daveed, 1 Jan 2027). ChatGPT makes the pictures, and Baton carries the request on Daveed's
ChatGPT plan. Don't use ElevenLabs, Canva, an API key or a picture drawn in code in its place.

1. **Read the finished text and choose the pictures.** As many as the piece needs, with no quota and no cap. Each one
   helps the reader understand something or makes the piece more of a pleasure to read. Always one header, since it is
   also the preview people see when the post is shared. Real photos and screenshots the author has chosen stay.
2. **Write a brief for each** in a JSON file shaped like `assets/article-images.json`: what the picture shows, where it
   goes, its caption and its alt text. `kind` is `scene` (the meta-layer, AI, communities), `personal` (an essay about a
   life), `diagram` (one to four words per label, taken from the text) or `existing` (placed, not made). The rules in
   section 2 hold here too: a picture never claims something the article doesn't.
3. **Check the briefs** anywhere, a cloud session included:
   `python3 scripts/article_images.py briefs.json OUT --check`. It writes the full prompts to OUT and makes nothing.
4. **Make them** on a computer that has Baton with ChatGPT signed in:
   `python3 scripts/article_images.py briefs.json OUT`. Without the script, it is one call per picture:
   `baton ask chatgpt - --out OUT/ID --channel article-images < ID.prompt.txt`. First run `baton doctor`: its chatgpt
   line must say "ready: signed in with a ChatGPT plan". An API key there is billed separately, so stop. Each prompt asks
   ChatGPT to use its built-in image generation tool for one landscape 16:9 picture saved as `ID.png`, never code. Then
   it gives the picture, the light and camera, what to leave out (words, logos, real people), and the style lock for its
   kind, word for word. A diagram's prompt lists its labels as the only words allowed.
5. **Look at every picture** at full size and at thumbnail size. Reject it for letters in a scene, a misspelled or extra
   label, wrong hands or faces, a likeness of a real person, clutter, or a meaning the text doesn't have. Try again once
   with `--only ID --retry "what was wrong"`. If the second try fails too, leave it out and say so.
6. **Place it** with its caption and alt text, and read the alt text back after saving.

**When Baton or ChatGPT can't be reached**, as from a cloud session or with the computer asleep, the pictures wait. The
script stops with code 3 and prints a line for the draft, `[IMAGE WAITING FOR CHATGPT THROUGH BATON, date: id. Caption:
...]`. Put it where the picture belongs, keep the briefs with the draft, and say in the report which pictures are waiting.
Never switch to another image maker, and never report the article as finished while one of those lines is in it.
