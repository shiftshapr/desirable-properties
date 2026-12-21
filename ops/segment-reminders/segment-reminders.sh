#!/bin/bash
# Segment reminders (box2): Thursday and Sunday reminders to the people leading Monday's session, and admin notices
# for late step-backs and new requests. Runs from dp-segment-reminders.timer every 15 minutes. See README.md.
# The code follows production: each run takes ops/segment-reminders from origin/main of ~/repos/desirable-properties
# (released, reviewed code), and keeps the last copy if git can't be read.
set -uo pipefail
exec 8>/tmp/dp-segment-reminders.lock; flock -n 8 || exit 0
[ -f ~/.config/dp-session-jobs.env ] && set -a && . ~/.config/dp-session-jobs.env && set +a
R=~/repos/desirable-properties; C=~/handoff/segment-reminders/code
git -C "$R" -c gc.auto=0 fetch -q origin main 2>/dev/null || echo "$(date -u +%FT%TZ) git fetch failed; using the last fetched origin/main" >> ~/handoff/segment-reminders/segment-reminders.log
T=$(mktemp -d)
if git -C "$R" archive origin/main ops/segment-reminders 2>/dev/null | tar -x -C "$T" 2>/dev/null && [ -f "$T/ops/segment-reminders/segment-reminders.js" ]; then
  cp "$T"/ops/segment-reminders/{segment-reminders.js,segment-reminders-core.js,segments-remote.py,segment-reminders.sh} "$C"/
fi
rm -rf "$T"
exec node "$C/segment-reminders.js" "$@"
