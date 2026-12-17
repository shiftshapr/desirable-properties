#!/usr/bin/env python3
"""Weekly Monday deck job for box2: build, render and upload the next session's deck once, with no laptop.

Run it from a timer every 15 minutes on Sundays and Mondays (dp-session-deck.timer). Each run:
  1. Finds the next session: the coming Monday (today, if it is Monday before 10:00 a.m. Pacific).
  2. Exits quietly if that session's deck is already uploaded (state/<date>.json).
  3. Waits until the previous ballot's results are published on the site, so they open the deck. At the deadline
     (Monday 7:00 a.m. Pacific) it builds anyway, without results, rather than leave the room without a deck.
  4. Waits for a confirmed subject (Daveed, 7 Dec). At the deadline it builds with the subject marked unconfirmed.
  5. build_spec.py -> render_deck.py -> upload_deck.py (box2's own Drive folder "DP decks"), then writes the state
     file with the deck's link and runs --notify-cmd with a one-line message on stdin.
Any failure exits non-zero with the reason on stderr, so the timer's OnFailure alert fires.

Usage: weekly_deck.py --home ~/handoff/session-deck --token ~/.config/dp-google/token-drive.json
                      --client ~/.config/dp-google/oauth-client.json [--notify-cmd CMD] [--now ISO] [--dry-run]
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import subprocess
import sys
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
PT = ZoneInfo('America/Los_Angeles')
SITE = 'https://desirableproperties.org'
SESSION_HOUR = 10
DEADLINE_HOUR = 7


def next_session(now):
    """The coming Monday in Pacific time; today if it is Monday before the 10 a.m. session."""
    local = now.astimezone(PT)
    days = (0 - local.weekday()) % 7
    if days == 0 and local.hour >= SESSION_HOUR:
        days = 7
    return (local + dt.timedelta(days=days)).date()


def deadline(date):
    return dt.datetime.combine(date, dt.time(DEADLINE_HOUR), PT)


def previous_slug(date):
    return f"listening-{(date - dt.timedelta(days=7)).isoformat()}"


def results_published(ballot):
    return bool(ballot and ballot.get('results') and (ballot.get('ballot') or {}).get('status') == 'published')


def subject_confirmed(plan, date):
    for r in plan.get('rows') or plan.get('sessions') or []:
        if r.get('date') == date.isoformat():
            return r.get('status') == 'confirmed'
    return False


def decide(now, date, published, confirmed):
    """'wait', or 'build' with the reason. Pure, for tests."""
    late = now >= deadline(date)
    if not published and not late:
        return 'wait', 'previous results not published yet'
    if not confirmed and not late:
        return 'wait', 'subject not confirmed yet'
    if not published or not confirmed:
        return 'build', 'deadline reached: ' + ', '.join(
            w for w, ok in (('no published results', published), ('subject unconfirmed', confirmed)) if not ok)
    return 'build', 'results published and subject confirmed'


def fetch(url):
    import urllib.request
    req = urllib.request.Request(url, headers={'User-Agent': 'dp-session-deck/1'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def run(cmd, out=None):
    with open(out, 'w') if out else open(os.devnull, 'w') as fh:
        p = subprocess.run(cmd, stdout=fh if out else subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if p.returncode != 0:
        raise RuntimeError(f"{os.path.basename(cmd[1])} exited {p.returncode}: {p.stderr.strip()[-800:]}")
    return p.stdout if not out else None


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--home', default=os.path.expanduser('~/handoff/session-deck'))
    ap.add_argument('--token', default=os.path.expanduser('~/.config/dp-google/token-drive.json'))
    ap.add_argument('--client', default=os.path.expanduser('~/.config/dp-google/oauth-client.json'))
    ap.add_argument('--folder-name', default='DP decks')
    ap.add_argument('--site', default=SITE)
    ap.add_argument('--notify-cmd')
    ap.add_argument('--now', help='ISO time, for testing')
    ap.add_argument('--date', help='force a session date (YYYY-MM-DD)')
    ap.add_argument('--dry-run', action='store_true', help='build and render, do not upload or write state')
    a = ap.parse_args(argv)

    now = dt.datetime.fromisoformat(a.now) if a.now else dt.datetime.now(dt.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=dt.timezone.utc)
    date = dt.date.fromisoformat(a.date) if a.date else next_session(now)
    state_dir, work = os.path.join(a.home, 'state'), os.path.join(a.home, 'work', date.isoformat())
    os.makedirs(state_dir, exist_ok=True)
    os.makedirs(work, exist_ok=True)
    state = os.path.join(state_dir, f'{date.isoformat()}.json')
    if os.path.exists(state) and not a.dry_run:
        return 0

    prev = previous_slug(date)
    plan = fetch(f'{a.site}/api/session-plan')
    try:
        ballot = fetch(f'{a.site}/api/ballots/{prev}')
    except Exception:
        ballot = None
    verdict, why = decide(now, date, results_published(ballot), subject_confirmed(plan, date))
    print(f'{date}: {verdict} ({why})')
    if verdict == 'wait':
        return 0

    plan_f, spec_f, pptx = (os.path.join(work, n) for n in ('plan.json', 'spec.json', 'deck.pptx'))
    json.dump(plan, open(plan_f, 'w'))
    cmd = [sys.executable, os.path.join(HERE, 'build_spec.py'), '--date', date.isoformat(),
           '--previous-ballot', prev, '--site', a.site, '--plan-file', plan_f, '--allow-unconfirmed']
    if ballot:
        ballot_f = os.path.join(work, 'ballot.json')
        json.dump(ballot, open(ballot_f, 'w'))
        cmd += ['--ballot-file', ballot_f]
    topic = os.path.join(a.home, 'topics', f'{date.isoformat()}.json')
    if os.path.exists(topic):
        cmd += ['--topic', topic]
    run(cmd, out=spec_f)
    run([sys.executable, os.path.join(HERE, 'render_deck.py'), spec_f, pptx])
    name = json.load(open(spec_f))['title']
    if a.dry_run:
        print(json.dumps({'dry_run': True, 'pptx': pptx, 'name': name}))
        return 0
    up = run([sys.executable, os.path.join(HERE, 'upload_deck.py'), '--token', a.token, '--client', a.client,
              '--folder-name', a.folder_name, '--name', name, pptx])
    f = json.loads(up.strip().splitlines()[-1])
    rec = {'date': date.isoformat(), 'id': f['id'], 'name': f.get('name'), 'url': f.get('webViewLink'),
           'built_at': now.isoformat(), 'why': why}
    json.dump(rec, open(state, 'w'), indent=1)
    msg = f"Deck for the {date.isoformat()} DP session is ready: {rec['url']} ({why})."
    print(msg)
    if a.notify_cmd:
        subprocess.run(a.notify_cmd, shell=True, input=msg, text=True, check=False)
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except Exception as err:
        print(f'weekly_deck failed: {err}', file=sys.stderr)
        sys.exit(1)
