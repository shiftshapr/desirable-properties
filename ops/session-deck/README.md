# Weekly session deck (box2)

Builds the Monday DP listening-session deck as an editable Google Slides deck, with no laptop (Daveed, 7 Dec 2026).

1. `build_spec.py` reads public site data (session plan, previous ballot results) and an optional topic file, and
   writes a deck spec. It waits (exit 3) until the session's subject is confirmed.
2. `render_deck.py` turns the spec into a .pptx made only of native shapes, text boxes and connectors, in the food-1
   lexicon of the session pads, with speaker notes on every slide. It refuses a spec with a slide without notes, an
   em dash, placeholder text or a malformed figure.
3. `upload_deck.py` uploads it with the dp-tracker service account into the shared drive "DP decks", converted to
   Google Slides. It never overwrites; a rebuild gets its own name.

Tests: `python3 -m unittest discover -s ops/session-deck/tests` (needs python-pptx).
