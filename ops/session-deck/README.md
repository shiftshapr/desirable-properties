# Weekly session deck (box2)

Puts last week's ballot results into the Monday DP listening-session deck, an editable Google Slides deck, with no
laptop (Daveed, 7 Dec 2026). One deck per Monday (Daveed, 27 Dec 2026): it uses the deck that is already there, and
makes one only when there is none.

| Decks for that Monday | What the job does once the results are published |
| --- | --- |
| One | Fills its blank result and turnout lines. Nothing else on any slide changes. |
| None | Builds a deck (steps 1 to 3 below) and uploads it. |
| Two or more | Changes none, makes none, and tells Daveed once, with the links. |
| One it can't edit, or a folder it can't see in full | Changes nothing, makes nothing, and tells Daveed once. |

Blank ballot questions, "[PLACEHOLDER: question]", are filled in too, on a slide that names the ballot's date. If the
ballot has a question the slide has no line for, the message says so with its result.

A blank line is one that still holds `[PLACEHOLDER]` after "Q1 result:", "Result:", "Winner:" or "Turnout:". A line whose
question isn't on the published ballot stays blank and is named in the message. A second run changes nothing.

To pick a deck: `weekly_deck.py --date 2027-01-04 --choose LINK`. A title ending in "(old)" is ignored.

How it works:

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
4. `deck_results.py` finds the deck for a Monday and fills its blank lines through the Google Slides API. The write is
   tied to the version it read, so an edit made at the same moment stops it and the next run tries again.
5. `weekly_deck.py` runs all of this once per session from `dp-session-deck.timer` (every 15 minutes on Sundays and
   Mondays). It waits for the previous ballot's published results and a confirmed subject; at the deadline (Monday
   7:00 a.m. Pacific), if there is no deck, it builds one anyway and says what is missing. The message goes by mail
   from Claude (`~/owner-replies/owner-mail.js`), or through `$DP_NOTIFY_CMD` if that fails.
   An optional `~/handoff/session-deck/topics/<date>.json` adds the subject's own slides.

Google access (once): box2's own sign-in only sees files box2 made, so it can't see a deck made by Claude or Daveed.
A service account does the looking and filling. In the Google Cloud project box2 already uses, turn on the Google Slides
API, make a service account with no roles, and save its JSON key on box2 as `~/.config/dp-google/deck-service.json`
(chmod 600). Then share the "DP decks" folder with the account's address as Editor. It sees that folder and nothing else
in the Drive, so decks for a Monday belong in "DP decks". Until this is done the job makes no deck and says so.
`weekly_deck.py --check` changes nothing and ends in "ready" when all of it works.

Install (box2): copy this folder to `~/handoff/session-deck/code/`, the units in `systemd/` to
`~/.config/systemd/user/`, set `DP_NOTIFY_CMD` in `~/.config/dp-session-jobs.env`, then
`systemctl --user enable --now dp-session-deck.timer`. Dry run: `weekly_deck.py --date 2026-12-14 --dry-run`.

Tests: `python3 -m unittest discover -s ops/session-deck/tests` (needs python-pptx).
