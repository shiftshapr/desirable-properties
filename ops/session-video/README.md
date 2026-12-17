# Session video (box2)

Posts each Monday session's recording on YouTube and puts it at the top of the session page (Daveed, 7 Dec 2026).
The page keeps it on top until community verification closes, then the ballot goes to the top (PR 523).

`session_video.py` (run by `dp-session-video.timer`, every 15 minutes) finds the latest session's recording in
`~/dp-video/sessions/<date>/` (or runs `$DP_FETCH_CMD` first to copy it there), trims the silence before and after the
meeting, evens the loudness, uploads it to the channel box2 signed in to (`~/handoff/dp-google/auth.py --scope
youtube`, channel "Go Meta"), and POSTs it to `/api/internal/session-video` with `METAWEB_OPS_SECRET`. It saves the
video id before the site call, so a retry never uploads twice. With no recording a day after the meeting it notifies
once (`$DP_NOTIFY_CMD`, message on stdin). If YouTube keeps the upload private (until the API audit passes), the
page waits: the job re-checks each run and posts the video once it is public, so the page never embeds an unavailable
video.

Until YouTube's API audit passes, YouTube keeps API uploads private whatever privacy the job asks for.

Install (box2): copy this folder to `~/handoff/session-video/code/`, the units to `~/.config/systemd/user/`, set
`METAWEB_OPS_SECRET`, `DP_NOTIFY_CMD` and `DP_FETCH_CMD` in `~/.config/dp-session-jobs.env` (chmod 600), then
`systemctl --user enable --now dp-session-video.timer`. Test without side effects: `session_video.py --date
2026-12-07 --dry-run`. One upload without touching the page: `--privacy private --no-site`.

Tests: `python3 -m unittest discover -s ops/session-video/tests` (needs ffmpeg).
