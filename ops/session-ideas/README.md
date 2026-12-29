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

That job only sorts. The second one makes the first versions (Daveed, 28 Dec 2026: "I want the pads ... to be opened
automatically as well", and a way to start others):

1. `first_versions.py --cron` (timer every 5 min, any day) asks the site what waits: the ideas picked for a first version
   while the session is under two weeks old, and any other idea a site admin started with "Have Claude make a first
   version" on the session page. Usually nothing waits, and it stops there.
2. Claude, on the owner's plan and with no tools, writes the first version (`first-version.md`): sections for a pad and,
   where trying it says more than words, a small clickable page. It reads the idea, the notes under it, the transcript
   with speakers as "Person 1", and what the site already says in public.
3. The answer is checked here (no names of anybody who spoke, no contact details, no links) and again on the site
   (`challenge-site/src/lib/session-ideas/versions.ts`), then posted to `POST /api/internal/session-ideas/versions`.
4. The site opens the pad on Gov Hub, **public at once, with nobody looking first**, and links it under the idea. The pad
   says so itself. If Gov Hub does not answer, or the session page is not live yet, the pad opens on a later look.
5. The clickable page runs at `/events/<session>/ideas/<idea>` in a sandboxed frame with no network.

A site admin can close and reopen a pad from the idea. Putting an idea on hold or taking it back closes its pad too.
After three refused tries an idea waits until an admin starts it again. When Claude itself does not answer (signed out,
out of usage), the job waits two hours and the idea keeps its tries. Neither job writes to anybody.

Install on box2 (once), from this folder:

    mkdir -p ~/handoff/session-ideas/code && cp session_ideas.py first_versions.py prompt.md first-version.md ../session-intros/session_intros.py ~/handoff/session-ideas/code/
    cp dp-session-ideas.{service,timer} dp-first-versions.{service,timer} ~/.config/systemd/user/
    systemctl --user daemon-reload && systemctl --user enable --now dp-session-ideas.timer dp-first-versions.timer

`session_intros.py` is copied along because the transcript reader and the quote check are shared with that job.
Needs `METAWEB_OPS_SECRET` in `~/.config/dp-session-jobs.env`, optional `DP_SITE` for a staging run, and `claude`
signed in on box2 (`~/.local/bin/claude`, or `DP_PLAN_CLAUDE`). The first versions also need Gov Hub's
`/api/pads/session-ideas/` live (its docs/PADS-FROM-SESSION-IDEAS.md); until then they are made and kept, and the pads
open later. On the site, `PAD_VOTES_GOVHUB_ADMIN_EMAIL` (or the first of `DP_ADMIN_EMAILS`) is the admin who owns the pads.

A session that already has ideas is left alone. `--date <d> --force` sorts it again and replaces the list; an idea that
comes back as the same one keeps its notes. Look first, posting nothing:

    session_ideas.py --date 2026-12-28 --transcript-json <repo>/challenge-site/src/data/listening-2026-12-28-transcript.json --dry-run

See one first version without sending it: `first_versions.py --session listening-2026-12-28 --idea <id> --dry-run`.

Log: `~/handoff/session-ideas/run.log` (`FAILED` lines). When sorting fails, after four failed tries a date is left until `--force`, so it
doesn't keep using the plan.
Tests: `python3 -m unittest discover -s ops/session-ideas/tests`.
