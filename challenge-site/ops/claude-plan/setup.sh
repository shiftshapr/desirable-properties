#!/usr/bin/env bash
# Put the owner's own Review requests, and on the live site the automatic checks, on the owner's Claude plan (Baton).
#
#   bash ~/desirable-properties/challenge-site/ops/claude-plan/setup.sh         set up, or check and repair
#   bash ~/desirable-properties/challenge-site/ops/claude-plan/setup.sh --off   back to the paid key for everything
#
# Run by the owner, on box #2 (staging) or box #1 (live). Safe to run again. It prints no secret and opens no port.
# On staging the automatic checks stay as they are, so they use none of the plan.
set -Eeuo pipefail
trap 'echo; echo "STOPPED at line $LINENO: that step failed (see the lines above). Run it again after fixing it."' ERR
stop() { echo; echo "STOPPED: $*"; exit 1; }
say() { echo; echo "== $*"; }

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; APP="$(cd "$HERE/../.." && pwd)"; ENV_FILE="$APP/.env.local"
BIN="$HOME/.local/bin"; BATON="$BIN/baton"; HOME_OWN="$HOME/.baton-dp-review"
BATON_COMMIT=97b428a9d104333c2f8cd60bbb47aa57a580aee8
OWN_CALLS=60    # a day, the owner's own requests
AUTO_CALLS=40   # a day, the automatic checks
[ -f "$ENV_FILE" ] || stop "there is no .env.local in $APP"

running() { local pid; pid="$(pm2 pid "$1" 2>/dev/null | tail -1)"; [ "${pid:-0}" -gt 0 ] 2>/dev/null; }
if running desirableproperties; then SITE=live; ECO=ecosystem.config.js; AUTO=on
elif running desirableproperties-staging; then SITE=staging; ECO=ecosystem.staging.config.js; AUTO=off
else stop "the DP site is not running here under pm2"; fi

# set_env NAME VALUE: replace or add one line of .env.local, leaving every other line as it is
set_env() {
  local new
  new="$(V="$2" awk -v n="$1" 'index($0, n "=") == 1 { if (!d) print n "=" ENVIRON["V"]; d = 1; next } { print } END { if (!d) print n "=" ENVIRON["V"] }' "$ENV_FILE")"
  printf '%s\n' "$new" > "$ENV_FILE"
}
restart_site() {
  echo "Restarting the site. This can take up to a minute; wait for the line that starts with Done or Off."
  (cd "$APP" && pm2 restart "$ECO" --update-env > /dev/null)
  local save="$HOME/meta-console/bin/pm2-safe-save"
  [ ! -x "$save" ] || "$save" --wait 60 || echo "Not saved for a reboot (reason above)."
}

if [ "${1:-}" = "--off" ]; then
  set_env REVIEW_PLAN_BATON ""
  restart_site
  echo "Off. Review on the $SITE site uses the paid key again, for everyone. Baton and the Claude sign-in stay."
  exit 0
fi

say "1 of 4: Baton"
if [ ! -x "$BATON" ]; then
  PY=""; for p in python3.14 python3.13 python3.12 python3.11 python3; do
    if command -v "$p" > /dev/null && "$p" -c 'import sys, tomllib' 2> /dev/null; then PY="$(command -v "$p")"; break; fi
  done
  [ -n "$PY" ] || stop "Baton needs Python 3.11 or newer, and this box has none"
  SRC="$HOME/.local/share/baton-${BATON_COMMIT:0:7}"
  if [ ! -f "$SRC/src/baton/cli.py" ]; then
    TOKEN="$(/opt/pull-deploy/repo-token shiftshapr/baton)" || stop "this box may not read the Baton repository"
    mkdir -p "$SRC" && git -C "$SRC" init -q
    GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.extraHeader \
      GIT_CONFIG_VALUE_0="Authorization: Basic $(printf 'x-access-token:%s' "$TOKEN" | base64 -w0)" \
      git -C "$SRC" fetch -q --depth 1 https://github.com/shiftshapr/baton.git "$BATON_COMMIT"
    git -C "$SRC" checkout -q "$BATON_COMMIT"
  fi
  mkdir -p "$BIN"
  printf '#!/bin/sh\nPYTHONPATH="%s/src" exec "%s" -m baton "$@"\n' "$SRC" "$PY" > "$BATON"
  chmod 755 "$BATON"
fi
"$BATON" --help > /dev/null || stop "Baton does not run ($BATON)"
for spec in "$HOME_OWN $OWN_CALLS" "$HOME_OWN-auto $AUTO_CALLS"; do
  set -- $spec
  mkdir -p "$1" && chmod 700 "$1"
  sed -e "s#@HERE@#$HERE#g" -e "s#@BUDGET@#$2#g" "$HERE/config.toml" > "$1/config.toml"
  chmod 600 "$1/config.toml"
done
echo "Baton is ready: $OWN_CALLS calls a day for you, $AUTO_CALLS for the automatic checks."

say "2 of 4: Claude"
unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL
if [ ! -x "$BIN/claude" ]; then
  echo "Installing Claude Code from claude.ai."
  curl -fsSL https://claude.ai/install.sh | bash
  [ -x "$BIN/claude" ] || stop "Claude Code did not install at $BIN/claude"
fi
TRY="$HOME_OWN/try"; mkdir -p "$TRY"
echo "You check a connection." > "$TRY/system.txt"; echo "Reply with the single word ok." > "$TRY/user.txt"
works() { BATON_HOME="$HOME_OWN" "$BATON" ask claude "Connection check" --channel dp-review --out "$TRY" --file "$TRY/system.txt" --file "$TRY/user.txt"; }
if ! works; then
  echo; echo "Claude is not signed in here yet. Sign in with the account that has your Claude plan:"
  echo "open the address below on your computer, then paste the code it gives you."
  "$BIN/claude" auth login --claudeai
  works || stop "Claude still does not answer (see the line above)"
fi
echo "Claude answers on your plan."

say "3 of 4: who you are on this site"
EMAIL="$(sed -n 's/^REVIEW_PLAN_OWNER_EMAIL=//p' "$ENV_FILE" | tail -1)"
read -rp "The email you sign in to the DP site with${EMAIL:+ [$EMAIL]}: " TYPED || true
EMAIL="${TYPED:-$EMAIL}"
[[ "$EMAIL" == *@*.* ]] || stop "that is not an email address, so nothing was switched on"

say "4 of 4: switch it on"
set_env REVIEW_PLAN_BATON "$BATON"
set_env REVIEW_PLAN_BATON_HOME "$HOME_OWN"
set_env REVIEW_PLAN_OWNER_EMAIL "$EMAIL"
set_env REVIEW_PLAN_AUTOMATIC "$AUTO"
restart_site
echo "Done on the $SITE site. Your own Review requests use your Claude plan. Automatic checks on the plan: $AUTO."
