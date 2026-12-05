# Concept visuals on the session pad

Every listening-session pad (`/events/<slug>`, also reached from `/roundups/<date>`) is generated from one record,
`challenge-site/src/data/sessions/<date>-record.json`, by `scripts/generate-session-record.mjs`. When you write the
record notes after a meeting, **add a concept visual wherever a picture helps people understand an important concept
or idea from the meeting.** This is the default, not an extra.

The default visual style is the visual lexicon of the RegenWorld *Catalysis 1: Food Systems* page (the food-1 mockup
of Don Tipping's session, Draft 1, 2 Dec 2026): one simple, labelled figure per idea, on a field-green card, in leaf,
seed (ochre), soil, tomato and sky, with heavy rounded display labels (Bricolage Grotesque). The renderer
(`challenge-site/src/components/sessions/ConceptVisual.tsx`) owns the look; the record only says which form and what
it holds, so every pad stays in the same lexicon.

## When to add one

Add a visual when an item in the summary carries an idea that is easier to see than to read:

- something that multiplies or compounds (one seed becomes a hundred, then ten thousand),
- something that widens from the self outward (you, family, community, city),
- a path with an easy start and harder steps (the grower's ladder),
- a chain of steps or a pipeline (right → property → requirement → decision record → code),
- dates that matter (freeze, publish, enter),
- a before / after or today / proposed contrast that is the point of the item.

Skip it when the item is a list of who said what, a result already shown elsewhere on the pad (ballot results have
their own component), or the picture would only repeat the sentence. As a guide, a 90-minute session has three to
six visuals; never more than one per summary item.

## The forms

| `figure.form` | Use for | Food-1 original |
|---|---|---|
| `growth` | something that multiplies; optional `contrast` that does not | 1 fava bean → ~100 → ~10,000, next to one USB drive |
| `rings` | concentric circles, innermost first (2–5 rings, each with an optional short `note`; keep labels and notes under about 30 characters so they stay inside their ring) | "Find your ring, then let it ripple" |
| `ladder` | rungs from hardest (top) to easiest (bottom), `bars` 1–3, one rung `start: true` | The grower's ladder |
| `flow` | 2–9 steps joined by arrows; first and last highlighted | The gateway tomato |
| `timeline` | 2–6 dated steps; `state` done / now / next / later | The series timeline |
| `contrast` | two panels (today vs proposed), 1–5 items each | (two cards side by side) |

## Writing a visual

Each visual is one entry in the record's `visuals` list:

```json
{
  "id": "rights-chain",
  "afterSummary": 11,
  "eyebrow": "A Rights chapter",
  "heading": "From a right to running code",
  "caption": "The host's proposal (01:06:49 to 01:11:12): map rights to the Desirable Properties, then on to requirements, decision records and code.",
  "alt": "A chain of five steps: a right; the Desirable Properties that serve it; requirements; architectural decision records; code.",
  "figure": { "form": "flow", "steps": ["A right", "Desirable Properties", "Requirements", "Decision records (ADRs)", "Code"] }
}
```

- `afterSummary` is the 1-based number of the summary item the visual illustrates; it is shown right after it.
- `heading` names the idea in a few plain words. `eyebrow` says what kind of thing it is ("Proposed, on the ballot",
  "The major inquiry", "To explore").
- `caption` says where the idea came from, with who said it and the hh:mm:ss timestamp (it links into the transcript).
- `alt` carries the whole idea in words for screen readers and for Deepi. Write it so the figure could be lost.
- Labels are short (one to four words). Use only what was said in the meeting or is on the draft ballot: do not
  invent numbers, steps or people. A proposal stays labelled as a proposal.
- Plain English, no em dashes (the generator refuses them). Name a participant only as the rest of the record does.

In Markdown notes, put the list under its own section as one fenced JSON array:

````markdown
## Visuals
```json
[ { "id": "rights-chain", "afterSummary": 11, ... } ]
```
````

Then run `npm run generate:session-record -- --date <date> --notes notes.md`. The generator checks every visual
(slug id, position, form, sizes, no em dash, caption timestamps) and refuses the record if one is wrong; the
`test:session-record` suite runs the same checks on every record in the repo.

## Adding a form

If an idea needs a form the lexicon lacks, add it to `ConceptFigure` and `conceptVisualProblems` in
`src/lib/sessions/session-record.ts` and draw it in `ConceptVisual.tsx` with the same tokens, so it stays in the
lexicon. Keep forms general (a form is reused across sessions), not one-off pictures.
