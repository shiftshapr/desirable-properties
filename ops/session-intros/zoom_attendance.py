#!/usr/bin/env python3
"""Backfill "Who comes" on /people from Zoom's attendee lists: one {action: attendance} post per Monday DP session.

Reads the past instances of Daveed's room (DP_ZOOM_MEETING), keeps the Monday sessions that started around 10 AM PT
and lasted 30+ minutes, and posts each one's attendee names (source "zoom participants"). Names that only differ in
case or punctuation are one person; device names ("iPhone", "Zoom user") and Deepi are dropped. Who spoke in the
transcript is added too, so a person who joined by phone is still counted.

Needs the Zoom S2S app scope meeting:read:list_past_participants:admin. Without it this stops with Zoom's message.
  python3 zoom_attendance.py --since 2026-01-01 --dry-run     # list sessions and names, post nothing
  python3 zoom_attendance.py --since 2026-01-01               # post (METAWEB_OPS_SECRET in env)
"""
import argparse, base64, datetime as dt, json, os, re, sys, urllib.error, urllib.parse, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import session_intros as si  # noqa: E402

BOT = re.compile(r"(notetaker|note taker|read\.ai|fireflies|scribe by|otter\.ai|loom|calendly|fathom|tl;dv|^dp notes\b|^deepi\b)", re.I)
DEVICE = re.compile(r"^(iphone|ipad|android|galaxy|samsung|zoom user|guest|unknown|.*'s (iphone|ipad|phone)|\+?[\d\s()-]{6,})$", re.I)


def clean_names(raw):
    out = {}
    for n in raw:
        n = re.sub(r'\s+', ' ', (n or '').strip())
        n = re.sub(r'\s*\((he|she|they)[^)]*\)\s*$', '', n, flags=re.I)  # "(she/her)"
        n = re.sub(r'\s*\(?co-?host\)?\s*$', '', n, flags=re.I)  # "Michelle Thuo (Co-host)", "Salwa Co-Host"
        if not n or '@' in n or len(n) > 120 or BOT.search(n) or DEVICE.match(n) or si.NOT_A_PERSON.match(n):
            continue
        key = si.slugify(n)
        # Prefer the fuller spelling when the same name comes in different cases ("salwa" / "Salwa").
        if key not in out or (out[key].islower() and not n.islower()):
            out[key] = n
    # A first name alone ("Salwa") is the same person as the one full name in this session that starts with it.
    for key, n in list(out.items()):
        if ' ' in n:
            continue
        fuller = [k for k, m in out.items() if ' ' in m and si.slugify(m.split(' ')[0]) == key]
        if len(fuller) == 1:
            del out[key]
    return sorted(out.values())


def is_dp_session(start_utc, minutes):
    local = start_utc.astimezone(si.PT)
    return local.weekday() == 0 and 9 <= local.hour <= 10 and minutes >= 30


def zoom_token():
    acct, cid, sec = (os.environ.get(k, '') for k in ('ZOOM_ACCOUNT_ID', 'ZOOM_CLIENT_ID', 'ZOOM_CLIENT_SECRET'))
    if not (acct and cid and sec):
        sys.exit('ZOOM_ACCOUNT_ID / ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET not set')
    auth = base64.b64encode(f'{cid}:{sec}'.encode()).decode()
    req = urllib.request.Request(f'https://zoom.us/oauth/token?grant_type=account_credentials&account_id={acct}',
                                 method='POST', headers={'Authorization': f'Basic {auth}'})
    return json.loads(urllib.request.urlopen(req, timeout=30).read())['access_token']


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--since', default=f'{dt.date.today().year}-01-01')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--site', default=si.SITE)
    a = ap.parse_args(argv)
    token = zoom_token()

    def get(path):
        r = urllib.request.Request(f'https://api.zoom.us/v2{path}', headers={'Authorization': f'Bearer {token}'})
        try:
            return json.loads(urllib.request.urlopen(r, timeout=30).read())
        except urllib.error.HTTPError as e:
            sys.exit(f'Zoom {path.split("?")[0]} -> {e.code} {e.read().decode()[:300]}')

    meeting = os.environ.get('DP_ZOOM_MEETING', '9904489285')
    since = dt.date.fromisoformat(a.since)
    posts = []
    for inst in sorted(get(f'/past_meetings/{meeting}/instances').get('meetings', []), key=lambda m: m['start_time']):
        start = dt.datetime.fromisoformat(inst['start_time'].replace('Z', '+00:00'))
        date = start.astimezone(si.PT).date()
        if date < since:
            continue
        uuid = urllib.parse.quote(urllib.parse.quote(inst['uuid'], safe=''), safe='')
        info = get(f'/past_meetings/{uuid}')
        if not is_dp_session(start, int(info.get('duration') or 0)):
            continue
        names, token_next = [], ''
        while True:
            page = get(f'/past_meetings/{uuid}/participants?page_size=300' + (f'&next_page_token={token_next}' if token_next else ''))
            names += [p.get('name', '') for p in page.get('participants', [])]
            token_next = page.get('next_page_token') or ''
            if not token_next:
                break
        tj = os.path.join(si.DIGEST_IN, date.isoformat(), 'transcript.vtt')
        if os.path.exists(tj):
            names += [t['speaker'] for t in si.parse_vtt(open(tj, encoding='utf-8').read())]
        names = clean_names(names)
        if names:
            posts.append({'action': 'attendance', 'session': f'listening-{date.isoformat()}', 'names': names,
                          'source': 'zoom participants'})
    if a.dry_run:
        for p in posts:
            print(p['session'], len(p['names']), ', '.join(p['names']))
        return 0
    secret = os.environ.get('METAWEB_OPS_SECRET', '').strip()
    if not secret:
        sys.exit('METAWEB_OPS_SECRET not set')
    bad = 0
    for p in posts:
        status, body = si.http('POST', f'{a.site}/api/internal/introductions', p, secret)
        print(p['session'], status, '' if status == 200 else body)
        bad += status != 200
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
