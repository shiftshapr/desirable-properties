# Weekly session deck (box2)

Builds the Monday DP listening-session deck as an editable Google Slides deck, with no laptop (Daveed, 7 Dec 2026).

1. `build_spec.py` reads public site data (session plan, previous ballot results) and an optional topic file, and
   writes a deck spec. It waits (exit 3) until the session's subject is confirmed.
2. `render_deck.py` turns the spec into a .pptx made only of native shapes, text boxes and connectors, in the food-1
   lexicon of the session pads (style 1 of the meta-layer visuals skill, `.claude/skills/meta-layer-visuals/`), with
   speaker notes on every slide. It refuses a spec with a slide without notes, an
   em dash, placeholder text or a malformed figure.
3. `upload_deck.py` uploads it, converted to Google Slides, with box2's own Drive sign-in
   (`~/handoff/dp-google/auth.py --scope drive`, scope drive.file) into a folder box2 creates, "DP decks". That scope
   only reaches files box2 made, so it can't use an existing folder; Daveed can share or move "DP decks". It never
   overwrites; a rebuild gets its own name. (`--key` keeps the older service account route for a shared drive.)
4. `weekly_deck.py` runs 1 to 3 once per session from `dp-session-deck.timer` (every 15 minutes on Sundays and
   Mondays). It waits for the previous ballot's published results and a confirmed subject; at the deadline (Monday
   7:00 a.m. Pacific) it builds anyway and says what is missing. The deck's link goes to `$DP_NOTIFY_CMD`.
   An optional `~/handoff/session-deck/topics/<date>.json` adds the subject's own slides.

Install (box2): copy this folder to `~/handoff/session-deck/code/`, the units in `systemd/` to
`~/.config/systemd/user/`, set `DP_NOTIFY_CMD` in `~/.config/dp-session-jobs.env`, then
`systemctl --user enable --now dp-session-deck.timer`. Dry run: `weekly_deck.py --date 2026-12-14 --dry-run`.

Tests: `python3 -m unittest discover -s ops/session-deck/tests` (needs python-pptx).
