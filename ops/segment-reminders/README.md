# Segment reminders (box2)

People sign up on the session pages (`/lead`, `/events/<slug>`) to host a Monday session or co-lead one of its parts
(Gov Hub PR 297, DP PRs 596 and 598). This job keeps them and the admins in step, with no laptop (Daveed, 15 Dec 2026).

Every 15 minutes it reads the sign-ups from production Gov Hub (box1 `~/gov-hub-prod`, read-only, through
`segments-remote.py`) and:

1. **Thursday reminder** (9 AM PT, four days before): one email to each confirmed host and co-lead, from Daveed's
   address via Zoho. Co-leads get their part's time, their co-leads, the book club chapter if it has one, what to do
   (outline this week, slide content by Sunday by replying to the email) and the link to their prep kit
   (`/lead?date=<date>`). The host gets the run of the session and the parts that still need a lead.
2. **Sunday reminder** (9 AM PT, the day before): "tomorrow" with the whole run of the session.
   Someone confirmed after Sunday 9 AM gets only this one; nothing goes out in the last 30 minutes before the start.
3. **Admin notices** (to Daveed, through `notify-owner-remote.js` on box1, so a reply reaches Claude):
   - someone leaves a confirmed seat after the step-back day (Thursday, `step_back_days` in the Gov Hub config);
   - a new request to host or to co-lead a gated part (an admin approves or declines on the page);
   - once per session, at the Thursday reminder, the parts that still have no lead.

The book club chapter is the one the co-leads named on the page or, until they do, that week's reading from
`challenge-site/src/data/book-club.ts` (origin/main), marked as such; the site shows it the same way.

Daveed is the sender, so he gets no volunteer reminder: one summary per session and stage ("Tomorrow: you lead ...")
with the parts he leads, the chapter, the run of the session and the gaps, through notify (21 Dec 2026).

Each person gets each reminder once per seat (sent records keyed by a hash of address and segment). A reminder is
about a seat the person took, so mail levels don't apply, but the shared do-not-email lists do (Gov Hub unsubscribe,
DP opt-outs, `suppress/bounced.json`, dead domains). If those lists can't be read the job holds and tells Daveed
after four ticks; it never sends without them.
Admin notices that fail to send stay in `notice-queue.json` and are retried.

Until Gov Hub on production has the segment service (release of PR 297), `segments-remote.py` answers
`{"live": false}` and the job only logs that it is waiting.

## Install on box2 (once)

    mkdir -p ~/handoff/segment-reminders/code
    cp segment-reminders.js segment-reminders-core.js segments-remote.py segment-reminders.sh ~/handoff/segment-reminders/code/
    cp dp-segment-reminders.{service,timer} ~/.config/systemd/user/
    systemctl --user daemon-reload && systemctl --user enable --now dp-segment-reminders.timer

It uses the box2 session jobs' send, notify and suppression code from `~/handoff/session-drafts/lib`
(`council-notice.js`, `council-notice-core.js`, `suppress.js`); override with `SESSION_DRAFTS_LIB`.

After the first install the job keeps itself current: `segment-reminders.sh` copies `ops/segment-reminders` from
`origin/main` before each run, so a released fix needs no reinstall (keep the systemd units unchanged, or copy them again).

## By hand

- Dry run (prints every email and notice, sends nothing, saves nothing):
  `node ~/handoff/segment-reminders/code/segment-reminders.js --dry-run [--date 2026-12-21] [--now 2026-12-17T17:05:00Z]`
- Against staging Gov Hub on box2: `SEGMENTS_GOVHUB=dev` (links then point at the staging site).
- Stop: `systemctl --user disable --now dp-segment-reminders.timer`.
- State and log: `~/handoff/segment-reminders/` (`segment-reminders.log`, `sent/<date>/<stage>.json`, `snapshot.json`).

Tests: `node --test ops/segment-reminders/test/segment-reminders.test.js`.
