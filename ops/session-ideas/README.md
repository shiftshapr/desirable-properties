# Session ideas (box2)

Puts "Ideas from this session, and what happens next" on each Monday session's page, with no laptop (Daveed, 28 Dec
2026: "This needs to be part of the pipeline").

1. `fetch.py` (box2 `~/repos/dp-meeting-digest`) saves Zoom's transcript to `in/<date>/transcript.vtt`.
2. `session_ideas.py --cron` (timer every 30 min; acts from Mon 12:00 PT to Tue night PT) asks Claude, on the owner's
   plan and **with no tools**, for the ideas people raised (`prompt.md`), and sorts each into: Claude makes a first
   version (three at most), next in line, needs an answer or a vote, for people to do, already under way.
3. **Every person credited needs their own words behind it**, checked word for word against their own turns. An idea
   with nobody's words, a link or contact details is left out and listed in `~/handoff/session-ideas/out/<date>.json`.
4. The list goes to `POST /api/internal/session-ideas` (Bearer `METAWEB_OPS_SECRET`) and shows when the community
   review opens. What people write, a hold, a name taken off or an idea taken back is stored apart and stays.
5. The run is reported to `/admin/cycle/<date>` as the step `ideas-sorted`.

The job sorts, and that is all: it builds nothing, opens no pad and writes to nobody. The first versions are made
separately and privately; a pad opens when Daveed opens it, and an admin then adds its address under the idea.

Install on box2 (once), from this folder:

    mkdir -p ~/handoff/session-ideas/code && cp session_ideas.py prompt.md ../session-intros/session_intros.py ~/handoff/session-ideas/code/
    cp dp-session-ideas.{service,timer} ~/.config/systemd/user/
    systemctl --user daemon-reload && systemctl --user enable --now dp-session-ideas.timer

`session_intros.py` is copied along because the transcript reader and the quote check are shared with that job.
Needs `METAWEB_OPS_SECRET` in `~/.config/dp-session-jobs.env`, optional `DP_SITE` for a staging run, and `claude`
signed in on box2 (`~/.local/bin/claude`, or `DP_PLAN_CLAUDE`).

A session that already has ideas is left alone. `--date <d> --force` sorts it again and replaces the list; an idea that
comes back as the same one keeps its notes. Look first, posting nothing:

    session_ideas.py --date 2026-12-28 --transcript-json <repo>/challenge-site/src/data/listening-2026-12-28-transcript.json --dry-run

Log: `~/handoff/session-ideas/run.log` (`FAILED <date>` lines). After four failed tries a date is left until `--force`, so it
doesn't keep using the plan.
Tests: `python3 -m unittest discover -s ops/session-ideas/tests`.
