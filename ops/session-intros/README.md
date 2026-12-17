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
3. A second pass (`prompt-newcomers.md`) finds what people said that newcomers should know (how to take part, what
   newcomers asked for, what is being built for them), one verbatim quote per note, checked against that speaker's
   own turn, and posts each as `{action: "newcomer"}`. It shows in /people#newcomers at once.
4. What passes goes to `POST /api/internal/introductions` (Bearer `METAWEB_OPS_SECRET`): `add` for someone new,
   `update` ("Since then") for someone already on the page. The page shows it at once; no PR or release.
5. The job also records each speaker's Zoom sign-in address (from `in/<date>/participants.json` if present, else
   Zoom's past-meeting participants with the S2S creds) as a private confirm address, only when the name matches
   one person with one address. It is never shown.
6. People ask to correct or remove their own entry from the page. Anyone can open that form, so nothing changes
   until the person clicks the confirm link mailed to that address (then it applies itself). Without an address the
   request waits in /admin → Community → Introductions, where an admin can also add an address.

Install on box2 (once):

    mkdir -p ~/handoff/session-intros/code && cp session_intros.py prompt.md prompt-newcomers.md ~/handoff/session-intros/code/
    cp dp-session-intros.{service,timer} ~/.config/systemd/user/
    systemctl --user daemon-reload && systemctl --user enable --now dp-session-intros.timer

Needs in `~/.config/dp-session-jobs.env`: `METAWEB_OPS_SECRET` (same value as box1's site), optional `DP_SITE`
(`https://staging.desirableproperties.org` for a staging run), and the Zoom S2S creds (`ZOOM_ACCOUNT_ID`,
`ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET`, as in `~/.config/zoom-s2s.env`) for confirm addresses. `claude` must be logged in on box2.

Check by hand: `session_intros.py --date 2026-12-07 --transcript-json <repo>/challenge-site/src/data/listening-2026-12-07-transcript.json --dry-run`.
For the 7 Dec seed people, run once `--date 2026-12-07 --force` to record their confirm addresses (their intros are
already on the page, so the adds are skipped). Zoom's participants call is untested; it needs the S2S app to have the
past-meeting participants scope.

Log: `~/handoff/session-intros/run.log` (`FAILED <date>` lines). Re-run a date: `--date <d> --force`.

Tests: `python3 -m unittest discover -s ops/session-intros/tests`.

## Who comes (attendance)

Each run also posts `{action: "attendance", session, names}`: everyone who spoke in that session's transcript
(Deepi and unnamed speakers left out). /people counts meetings attended and the current streak from these.
`zoom_attendance.py --since YYYY-01-01 [--dry-run]` backfills from Zoom's attendee lists (Monday ~10 AM PT
instances of DP_ZOOM_MEETING, 30+ minutes). It needs the S2S app scope `meeting:read:list_past_participants:admin`.
