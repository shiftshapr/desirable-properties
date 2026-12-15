#!/bin/bash
# Segment reminders (box2): Thursday and Sunday reminders to the people leading Monday's session, and admin notices
# for late step-backs and new requests. Runs from dp-segment-reminders.timer every 15 minutes. See README.md.
set -uo pipefail
exec 8>/tmp/dp-segment-reminders.lock; flock -n 8 || exit 0
[ -f ~/.config/dp-session-jobs.env ] && set -a && . ~/.config/dp-session-jobs.env && set +a
exec node ~/handoff/segment-reminders/code/segment-reminders.js "$@"
