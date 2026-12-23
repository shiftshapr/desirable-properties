# Ballot close-out (box #2)

`closeout.py` publishes a DP session ballot's results once its vote has closed, emails the results, and applies any
process-setting decisions. It runs on box #2. Until 14 Dec 2026 it lived only there, in
`~/handoff/dp-ballot-closeout/closeout.py`.

## Rules (owner, 14 Dec 2026)

- **The close never moves.** The job pins each ballot's close the first time it sees the ballot open. If Gov Hub or
  the definition later shows another close, the owner gets "DP ballot close moved" at once, and the pinned close
  still decides when to publish. Gov Hub no longer extends closes either (Bridgit-DAO/interface-gov-hub, "Pad votes:
  a ballot's close never moves").
- **A failed publish reaches the owner by email within 15 minutes of the close.**

| Minutes after the close | What happens |
| --- | --- |
| 5 (`GRACE_MIN`) | First publish attempt. A failed attempt is alerted on the same run. |
| 10 (`ALERT_MIN`) | Still unpublished for any reason (store or site down, publish refused, totals not showing): alert. |
| at most 15 | The job runs every 5 minutes, so the run that sends the 10-minute alert starts by minute 15. |

The job's own crash is alerted on the run where it happens. `--watchdog` runs from its own cron line, takes no lock
and writes only `watchdog-state.json`. It alerts if the job has not finished a run in 15 minutes, or if a closed
ballot has no results email 10 minutes after its close.

Mail comes from Claude (owner, 23 Dec 2026), so replies reach Claude: first box #2's `~/owner-replies/owner-mail.js`,
then the box #1 notify relay, and only if both fail the Zoho Mail API, sent as `DP_ALERT_FROM`. An alert that no path delivered is not recorded, so the next run tries again. Each problem is alerted once.

## Install on box #2

1. Config, mode 600, kept out of this repo: `~/.config/dp-ballot-closeout.env`

   ```
   DP_ALERT_TO=<owner address>
   DP_ALERT_FROM=<a sender address the Zoho account may send as>
   # optional, this is the default:
   DP_ZOHO_ENV=/home/ubuntu/.config/dp-batch/zoho.env
   ```

2. Install the script (the job keeps state in `~/handoff/dp-ballot-closeout`, `CLOSEOUT_HOME`):

   ```
   cd ~/repos/desirable-properties && git fetch origin staging
   git show origin/staging:challenge-site/scripts/ballot-closeout/closeout.py > ~/handoff/dp-ballot-closeout/closeout.py
   ```

3. Crontab, replacing the old `7,22,37,52` line:

   ```
   */5 * * * * flock -n /tmp/dp-ballot-closeout.lock python3 /home/ubuntu/handoff/dp-ballot-closeout/closeout.py >> /home/ubuntu/handoff/dp-ballot-closeout/job.log 2>&1
   */5 * * * * python3 /home/ubuntu/handoff/dp-ballot-closeout/closeout.py --watchdog >> /home/ubuntu/handoff/dp-ballot-closeout/watchdog.log 2>&1
   ```

4. Check that alerts can be delivered: `DP_ALERT_TO=... python3 closeout.py --dry-run` runs everything except
   publishing and mail. To send one real test alert, run `python3 -c` and call `notify()` from the module.

## Tests

```
python3 -m unittest discover -s challenge-site/scripts/ballot-closeout -p 'test_*.py'
```

Nothing in the tests reaches box #1, Zoho or the site.
