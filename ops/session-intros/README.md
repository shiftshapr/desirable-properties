# Session introductions (box2)

Keeps <https://desirableproperties.org/people> up to date after every Monday listening session, with no laptop
(Daveed, 14 Dec 2026). Each session opens with introductions: new people say who they are in 30 seconds, and people
who have been before can share what has changed for them (the deck's standing "Who's here" slide, built by
`ops/session-deck/build_spec.py`).

1. `fetch.py` (box2 `~/repos/dp-meeting-digest`) saves Zoom's meeting transcript to `in/<date>/transcript.vtt`.
2. `session_intros.py --cron` (timer every 30 min; acts from Mon 12:00 PT to Tue night PT) reads it, asks
   `claude -p` (prompt in `prompt.md`) for introductions and updates, and **checks every quote word for word against
   that speaker's own turns**. Items with invented or borrowed words, contact details, the host or Deepi are dropped
   and listed in `~/handoff/session-intros/out/<date>.json`; they are never posted.
3. What passes goes to `POST /api/internal/introductions` (Bearer `METAWEB_OPS_SECRET`): `add` for someone new,
   `update` ("Since then") for someone already on the page. The page shows it at once; no PR or release.
4. People ask to correct or remove their own entry from the page. Anyone can open that form, so nothing changes
   until the request is checked in /admin → Community → Introductions (next: confirm by email to the address the
   person registered with).

Install on box2 (once):

    mkdir -p ~/handoff/session-intros/code && cp session_intros.py prompt.md ~/handoff/session-intros/code/
    cp dp-session-intros.{service,timer} ~/.config/systemd/user/
    systemctl --user daemon-reload && systemctl --user enable --now dp-session-intros.timer

Needs in `~/.config/dp-session-jobs.env`: `METAWEB_OPS_SECRET` (same value as box1's site), optional `DP_SITE`
(`https://staging.desirableproperties.org` for a staging run). `claude` must be logged in on box2.

Check by hand: `session_intros.py --date 2026-12-07 --transcript-json <repo>/challenge-site/src/data/listening-2026-12-07-transcript.json --dry-run`.
Log: `~/handoff/session-intros/run.log` (`FAILED <date>` lines). Re-run a date: `--date <d> --force`.

Tests: `python3 -m unittest discover -s ops/session-intros/tests`.
