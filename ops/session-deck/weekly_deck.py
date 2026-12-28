#!/usr/bin/env python3
"""Weekly Monday deck job for box2: put last week's results into the next session's deck, once, with no laptop.

One deck per Monday (Daveed, 27 Dec 2026): a deck that already exists for the date, or the one Daveed chose, gets the
result and turnout lines filled and nothing else changed (deck_results.py). A new deck is made only when there is none.

Run it from a timer every 15 minutes on Sundays and Mondays (dp-session-deck.timer). Each run:
  1. Finds the next session: the coming Monday (today, if it is Monday before 10:00 a.m. Pacific).
  2. Exits quietly if that session's deck is already done (state/<date>.json).
  3. Waits until the previous ballot's results are published on the site, so they open the deck. At the deadline
     (Monday 7:00 a.m. Pacific) it builds anyway, without results, rather than leave the room without a deck.
  4. Waits for a confirmed subject (Daveed, 7 Dec). At the deadline it builds with the subject marked unconfirmed.
  5. Looks for a deck for that date. One: fills its waiting result and turnout lines, or, if the results aren't out,
     leaves it as it is and looks again next run. Two or more, or one it can't open: changes nothing, makes nothing,
     and tells Daveed once. The same when it can't see the whole folder, because a deck may be there.
  6. None: build_spec.py -> render_deck.py -> upload_deck.py (box2's own Drive folder "DP decks").
Either way it then writes the state file with the deck's link and sends Daveed one line.
Any failure exits non-zero with the reason on stderr, and the next run tries again.

Usage: weekly_deck.py --home ~/handoff/session-deck --token ~/.config/dp-google/token-drive.json
                      --client ~/.config/dp-google/oauth-client.json [--service-key ~/.config/dp-google/deck-service.json]
                      [--notify-cmd CMD] [--now ISO] [--dry-run]
       weekly_deck.py --choose LINK --date 2027-01-04   use this deck for that Monday, whatever else exists
       weekly_deck.py --check                           read only: what this job can see for the next Monday
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import subprocess
import sys
from zoneinfo import ZoneInfo

import deck_results
import upload_deck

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


OWNER_MAIL = os.path.expanduser('~/owner-replies/owner-mail.js')
OWNER_MAIL_JS = """
const { sendOwnerMail } = require(process.argv[1]);
let s = ''; process.stdin.on('data', (c) => (s += c)).on('end', async () => {
  const r = await sendOwnerMail(JSON.parse(s)); process.exit(r.ok ? 0 : 4);
});"""


def tell(msg, notify_cmd=None, subject='DP Monday deck'):
    """Send Daveed one message: by mail from Claude, else through --notify-cmd. True when one of them took it."""
    print(msg)
    if os.path.exists(OWNER_MAIL):
        try:
            if subprocess.run(['node', '-e', OWNER_MAIL_JS, OWNER_MAIL], input=json.dumps({'subject': subject, 'text': msg}),
                              text=True, capture_output=True, timeout=90).returncode == 0:
                return True
        except Exception as err:  # reported, then the other way is tried
            print(f'owner-mail failed: {type(err).__name__}', file=sys.stderr)
    return bool(notify_cmd) and subprocess.run(notify_cmd, shell=True, input=msg, text=True, check=False).returncode == 0


def tell_once(path, msg, notify_cmd=None):
    """tell(), once per message: the timer runs every 15 minutes. One that wasn't delivered is tried again."""
    told = json.load(open(path)) if os.path.exists(path) else []
    if msg in told:
        print(msg)
    elif tell(msg, notify_cmd):
        write_json(path, told + [msg])


def write_json(path, value):
    with open(path + '.tmp', 'w') as fh:
        json.dump(value, fh, indent=1)
    os.replace(path + '.tmp', path)


def open_sessions(token, client, service_key):
    """The Google sign-ins that can look for decks. The service account sees everything in the shared folder; box2's
    own sign-in only sees files box2 made."""
    out = []
    if service_key and os.path.exists(service_key):
        out.append({'name': 'service account', 'http': upload_deck.session(service_key), 'full': True})
    out.append({'name': 'box2 sign-in', 'http': upload_deck.oauth_session(token, client), 'full': False})
    return out


def link(f):
    return f.get('webViewLink') or f"https://docs.google.com/presentation/d/{f['id']}/edit"


def problem_text(verdict, files, date, service_key):
    """What Daveed reads when the job stops instead of guessing."""
    day = date.isoformat()
    if verdict == 'many':
        return (f"There are {len(files)} decks for {day}, so I changed none of them and made no new one: "
                + ' and '.join(link(f) for f in files)
                + f'. Pick one with weekly_deck.py --date {day} --choose LINK, or rename the other with "(old)" at the end.')
    if verdict == 'locked':
        return (f"I can't edit the deck for {day} ({link(files[0])}), so I changed nothing and made no new one. "
                'Move it into the "DP decks" folder, or share it as Editor with the deck service account.')
    return (f"I can't see everything in the \"DP decks\" folder, so a deck for {day} may already be there. I made no "
            f"new one. Share the folder as Editor with the deck service account (key: {service_key}).")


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


def check(a, date, chosen, done):
    """Read only. Exit 0 when the job can see the whole folder and read a deck in it, else 1 with what is missing."""
    sessions = open_sessions(a.token, a.client, a.service_key)
    if sessions[0]['full']:
        print('service account:', json.load(open(a.service_key)).get('client_email'))
    else:
        print(f'no service account key at {a.service_key}')
    folder = upload_deck.find_folder(sessions[-1]['http'], a.folder_name)
    verdict, files = deck_results.find_deck(sessions, date, folder, chosen)
    print(f'{date}: {verdict}' + (' (already done)' if done else '') + (' (chosen by Daveed)' if chosen else ''))
    for f in files:
        print(f"  {f.get('name')}: {link(f)}")
    if verdict == 'one':
        deck_results.read_deck(files[0]['_session']['http'], files[0]['id'])
        print('  can be read and edited')
    ok = verdict in ('one', 'none')
    print('ready' if ok else problem_text(verdict, files, date, a.service_key))
    return 0 if ok else 1


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--home', default=os.path.expanduser('~/handoff/session-deck'))
    ap.add_argument('--token', default=os.path.expanduser('~/.config/dp-google/token-drive.json'))
    ap.add_argument('--client', default=os.path.expanduser('~/.config/dp-google/oauth-client.json'))
    ap.add_argument('--service-key', default=os.path.expanduser('~/.config/dp-google/deck-service.json'))
    ap.add_argument('--folder-name', default='DP decks')
    ap.add_argument('--site', default=SITE)
    ap.add_argument('--notify-cmd')
    ap.add_argument('--now', help='ISO time, for testing')
    ap.add_argument('--date', help='force a session date (YYYY-MM-DD)')
    ap.add_argument('--dry-run', action='store_true', help='build and render, do not upload or write state')
    ap.add_argument('--choose', metavar='LINK', help='with --date: the deck to use for that Monday')
    ap.add_argument('--check', action='store_true', help='read only: list what the job sees, change nothing')
    a = ap.parse_args(argv)

    now = dt.datetime.fromisoformat(a.now) if a.now else dt.datetime.now(dt.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=dt.timezone.utc)
    date = dt.date.fromisoformat(a.date) if a.date else next_session(now)
    state_dir, work = os.path.join(a.home, 'state'), os.path.join(a.home, 'work', date.isoformat())
    os.makedirs(state_dir, exist_ok=True)
    os.makedirs(work, exist_ok=True)
    state = os.path.join(state_dir, f'{date.isoformat()}.json')
    chosen_f = os.path.join(a.home, 'chosen', f'{date.isoformat()}.json')
    if a.choose:
        if not a.date or date.weekday() != 0:
            ap.error('--choose needs --date with a Monday')
        os.makedirs(os.path.dirname(chosen_f), exist_ok=True)
        write_json(chosen_f, {'id': deck_results.deck_id(a.choose)})
        print(f'{date}: this deck is the one to fill')
        return 0
    chosen = json.load(open(chosen_f))['id'] if os.path.exists(chosen_f) else None
    if a.check:
        return check(a, date, chosen, os.path.exists(state))
    if os.path.exists(state) and not a.dry_run:
        return 0

    prev = previous_slug(date)
    plan = fetch(f'{a.site}/api/session-plan')
    try:
        ballot = fetch(f'{a.site}/api/ballots/{prev}')
    except Exception:
        ballot = None
    published = results_published(ballot)
    verdict, why = decide(now, date, published, subject_confirmed(plan, date))
    print(f'{date}: {verdict} ({why})')
    if verdict == 'wait' and not published:
        return 0

    # One deck per Monday: use the one that exists before thinking of making one.
    told = os.path.join(state_dir, f'{date.isoformat()}.told.json')
    sessions = open_sessions(a.token, a.client, a.service_key)
    own = sessions[-1]['http']
    folder = upload_deck.ensure_folder(own, a.folder_name)
    found, files = deck_results.find_deck(sessions, date, folder, chosen)
    if found in ('many', 'locked', 'blind'):
        msg = problem_text(found, files, date, a.service_key)
        print(msg) if a.dry_run else tell_once(told, msg, a.notify_cmd)
        return 0
    if found == 'one':
        deck = files[0]
        if not published:
            msg = f"Last week's results aren't published yet, so the {date.isoformat()} deck still has blank result lines: {link(deck)}"
            print(msg) if a.dry_run else tell_once(told, msg, a.notify_cmd)
            return 0
        try:
            done = deck_results.fill(deck['_session']['http'], deck['id'], ballot['results'],
                                     date - dt.timedelta(days=7), a.dry_run)
        except deck_results.ReadBackError as err:
            tell_once(told, f'{link(deck)}: {err}', a.notify_cmd)
            raise
        if a.dry_run:
            print(json.dumps({'dry_run': True, 'deck': link(deck), **done}, indent=1))
            return 0
        write_json(state, {'date': date.isoformat(), 'id': deck['id'], 'name': deck.get('name'), 'url': link(deck),
                           'built_at': now.isoformat(), 'why': 'used the deck that was already there', **done})
        if done['filled']:
            msg = f"Results are in your {date.isoformat()} deck: {link(deck)}. "
            msg += '. '.join(x for x in done['filled'] if ' question: ' not in x) + '.'
            asked = sum(' question: ' in x for x in done['filled'])
            if asked:
                msg += f" I filled in {asked} ballot question{'' if asked == 1 else 's'} too."
        else:
            msg = f"Your {date.isoformat()} deck had no blank result lines left to fill, so I changed nothing: {link(deck)}."
        if done['left']:
            msg += " Still blank, because I couldn't match them to the ballot: " + '; '.join(done['left']) + '.'
        if done['missing']:
            msg += ' The slide has no line for these: ' + '; '.join(done['missing']) + '.'
        tell(msg, a.notify_cmd)
        return 0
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
    write_json(state, rec)
    msg = f"Deck for the {date.isoformat()} DP session is ready: {rec['url']} ({why})."
    tell(msg, a.notify_cmd)
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except Exception as err:
        print(f'weekly_deck failed: {err}', file=sys.stderr)
        sys.exit(1)
