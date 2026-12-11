#!/usr/bin/env python3
"""Post each Monday DP session's recording on YouTube and put it at the top of the session page. Runs on box2.

Daveed, 7 Dec 2026: after each meeting, get, clean and post the video on YouTube; it sits at the top of the session
page from the end of the meeting until community verification closes, then the ballot goes to the top. The page side
is POST /api/internal/session-video (PR 523); this job does the rest.

Run it from a timer every 15 minutes (dp-session-video.timer). Each run, for the latest session (today's Monday once
the meeting is over, otherwise last Monday):
  1. Exits if state/<date>.json says the video is already posted.
  2. Runs --fetch-cmd (optional; e.g. an rsync from the machine that holds the Zoom recording), then looks for the
     largest .mp4 in --source-dir/<date>/. None yet: waits; still none 24 hours after the meeting: notifies once.
  3. Cleans it: trims the silent stretch before the meeting starts and after it ends (ffmpeg silencedetect, at most
     --max-trim seconds at each end) and evens the loudness (EBU R128 loudnorm). Video is copied, not re-encoded.
  4. Uploads it to box2's YouTube channel (token from ~/handoff/dp-google/auth.py --scope youtube) with a resumable
     upload, public. Until YouTube's API audit passes, YouTube itself keeps API uploads private.
  5. If YouTube kept it private (unaudited project), waits and re-checks each run, so the page never embeds an
     unavailable video; notifies once. Once it is public, POSTs {slug, youtube, title} to the site with METAWEB_OPS_SECRET, writes the state file, notifies.
Each step is idempotent: an uploaded video id is saved before the site call, so a failed site call never uploads twice.

Usage: session_video.py [--home ~/handoff/session-video] [--source-dir DIR] [--fetch-cmd CMD] [--notify-cmd CMD]
                        [--date YYYY-MM-DD] [--file VIDEO.mp4] [--privacy public|unlisted|private] [--dry-run]
"""
from __future__ import annotations

import argparse
import datetime as dt
import glob
import json
import os
import re
import subprocess
import sys
import urllib.request
from zoneinfo import ZoneInfo

PT = ZoneInfo('America/Los_Angeles')
SITE = 'https://desirableproperties.org'
MEETING_END = dt.time(11, 30)  # sessions run 10:00 to about 11:30 a.m. Pacific
TOKEN_URI = 'https://oauth2.googleapis.com/token'
UPLOAD = 'https://www.googleapis.com/upload/youtube/v3/videos'
CHUNK = 16 * 1024 * 1024


# ---------- pure helpers (tested) ----------

def latest_session(now):
    """The Monday whose meeting has ended most recently, in Pacific time."""
    local = now.astimezone(PT)
    back = local.weekday() % 7
    d = (local - dt.timedelta(days=back)).date()
    if back == 0 and local.time() < MEETING_END:
        d -= dt.timedelta(days=7)
    return d


def slug_for(date):
    return f'listening-{date.isoformat()}'


def day_label(date):
    return f"{date.day} {date.strftime('%B %Y')}"


def subject_for(plan, date):
    for r in plan.get('rows') or plan.get('sessions') or []:
        if r.get('date') == date.isoformat() and r.get('status') == 'confirmed':
            return r.get('subject')
    return None


def video_meta(date, subject, site=SITE):
    title = f'DP Listening Session, {day_label(date)}' + (f': {subject}' if subject else '')
    page = f'{site}/events/{slug_for(date)}'
    desc = (f'Recording of the Desirable Properties listening session on {day_label(date)}'
            + (f', on {subject}' if subject else '') + '.\n\n'
            f'The written record, the draft decisions and the community vote are on the session page:\n{page}\n\n'
            'Desirable Properties is a volunteer community project of the Meta-Layer Initiative that writes an open, '
            'public book on how the next layer of the internet should work. Sessions are free and open: '
            f'{site}')
    return {'title': fit_title(title), 'description': desc}


def fit_title(title, limit=100):
    """YouTube titles max 100 characters: cut at a word and end with an ellipsis."""
    if len(title) <= limit:
        return title
    cut = title[:limit - 1].rsplit(' ', 1)[0].rstrip(',;:')
    return cut + '\u2026'


SIL_START = re.compile(r'silence_start: (-?[\d.]+)')
SIL_END = re.compile(r'silence_end: ([\d.]+)')


def silences(log):
    """[(start, end)] from ffmpeg silencedetect output; an open silence at the end has end None."""
    out, cur = [], None
    for line in log.splitlines():
        m = SIL_START.search(line)
        if m:
            cur = max(0.0, float(m.group(1)))
            continue
        m = SIL_END.search(line)
        if m and cur is not None:
            out.append((cur, float(m.group(1))))
            cur = None
    if cur is not None:
        out.append((cur, None))
    return out


def trim_points(spans, duration, max_trim):
    """Cut a silence touching the start and one running to the end, each at most max_trim seconds, 2 s kept."""
    start, end = 0.0, duration
    for s, e in spans:
        if s <= 1.0 and e is not None:
            start = min(max(0.0, e - 2.0), max_trim)
        tail_end = duration if e is None else e
        if s is not None and tail_end >= duration - 1.0 and s > start:
            end = max(min(duration, s + 2.0), duration - max_trim)
    if end - start < 60:  # never cut a recording down to almost nothing
        return 0.0, duration
    return round(start, 2), round(end, 2)


# ---------- media ----------

def duration_of(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                       capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def clean(src, dst, max_trim):
    dur = duration_of(src)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', src, '-vn', '-af',
                        'silencedetect=noise=-45dB:d=20', '-f', 'null', '-'], capture_output=True, text=True)
    start, end = trim_points(silences(r.stderr), dur, max_trim)
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-ss', str(start), '-to', str(end), '-i', src,
                    '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '160k',
                    '-movflags', '+faststart', dst], check=True)
    return {'source_seconds': dur, 'start': start, 'end': end}


# ---------- Google ----------

def youtube_session(token_path, client_path):
    from google.auth.transport.requests import AuthorizedSession, Request
    from google.oauth2.credentials import Credentials
    token = json.load(open(token_path))
    client = json.load(open(client_path)) if client_path and os.path.exists(client_path) else {}
    c = client.get('installed') or client.get('web') or client
    info = {'client_id': token.get('client_id') or c.get('client_id'),
            'client_secret': token.get('client_secret') or c.get('client_secret'),
            'token_uri': token.get('token_uri') or c.get('token_uri') or TOKEN_URI,
            'refresh_token': token.get('refresh_token')}
    if not info['refresh_token']:
        raise SystemExit('YouTube token has no refresh_token; run auth.py --scope youtube again')
    creds = Credentials.from_authorized_user_info(info)
    creds.refresh(Request())
    return AuthorizedSession(creds)


def upload(s, path, meta, privacy):
    body = {'snippet': {'title': meta['title'], 'description': meta['description'], 'categoryId': '27'},
            'status': {'privacyStatus': privacy, 'selfDeclaredMadeForKids': False}}
    size = os.path.getsize(path)
    r = s.post(UPLOAD, params={'uploadType': 'resumable', 'part': 'snippet,status'}, json=body,
               headers={'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': str(size)})
    r.raise_for_status()
    url, sent = r.headers['Location'], 0
    with open(path, 'rb') as fh:
        while True:
            fh.seek(sent)
            chunk = fh.read(CHUNK)
            end = sent + len(chunk) - 1
            r = s.put(url, data=chunk, headers={'Content-Range': f'bytes {sent}-{end}/{size}'})
            if r.status_code in (200, 201):
                return r.json()
            if r.status_code != 308:
                r.raise_for_status()
            rng = r.headers.get('Range')
            sent = int(rng.split('-')[1]) + 1 if rng else 0


def privacy_of(s, video_id):
    r = s.get('https://www.googleapis.com/youtube/v3/videos', params={'part': 'status', 'id': video_id})
    r.raise_for_status()
    items = r.json().get('items', [])
    return items[0]['status'].get('privacyStatus') if items else None


def post_site(site, secret, slug, video_id, title):
    req = urllib.request.Request(f'{site}/api/internal/session-video', method='POST',
                                 data=json.dumps({'slug': slug, 'youtube': video_id, 'title': title}).encode(),
                                 headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {secret}',
                                          'User-Agent': 'dp-session-video/1'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'dp-session-video/1'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def read_secret(env_file):
    if os.environ.get('METAWEB_OPS_SECRET'):
        return os.environ['METAWEB_OPS_SECRET'].strip()
    if env_file and os.path.exists(env_file):
        for line in open(env_file):
            if line.startswith('METAWEB_OPS_SECRET='):
                return line.split('=', 1)[1].strip().strip('"\'')
    raise SystemExit('METAWEB_OPS_SECRET not set (env or --env-file)')


# ---------- runner ----------

def notify(cmd, msg):
    print(msg)
    if cmd:
        subprocess.run(cmd, shell=True, input=msg, text=True, check=False)


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--home', default=os.path.expanduser('~/handoff/session-video'))
    ap.add_argument('--source-dir', default=os.path.expanduser('~/dp-video/sessions'))
    ap.add_argument('--fetch-cmd', help='run first, with DP_DATE set; e.g. an rsync of the recording')
    ap.add_argument('--token', default=os.path.expanduser('~/.config/dp-google/token-youtube.json'))
    ap.add_argument('--client', default=os.path.expanduser('~/.config/dp-google/oauth-client.json'))
    ap.add_argument('--env-file', help='file with METAWEB_OPS_SECRET=...')
    ap.add_argument('--site', default=SITE)
    ap.add_argument('--privacy', default='public', choices=['public', 'unlisted', 'private'])
    ap.add_argument('--max-trim', type=float, default=900)
    ap.add_argument('--notify-cmd')
    ap.add_argument('--date')
    ap.add_argument('--file', help='use this recording instead of looking in --source-dir')
    ap.add_argument('--no-site', action='store_true', help='upload only; do not put it on the session page')
    ap.add_argument('--now')
    ap.add_argument('--dry-run', action='store_true', help='clean only; no upload, no site call')
    a = ap.parse_args(argv)

    now = dt.datetime.fromisoformat(a.now) if a.now else dt.datetime.now(dt.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=dt.timezone.utc)
    date = dt.date.fromisoformat(a.date) if a.date else latest_session(now)
    slug = slug_for(date)
    os.makedirs(os.path.join(a.home, 'state'), exist_ok=True)
    work = os.path.join(a.home, 'work', date.isoformat())
    os.makedirs(work, exist_ok=True)
    state_f = os.path.join(a.home, 'state', f'{date.isoformat()}.json')
    state = json.load(open(state_f)) if os.path.exists(state_f) else {}
    if state.get('posted') and not a.dry_run:
        return 0

    src = a.file
    if not src:
        if a.fetch_cmd:
            subprocess.run(a.fetch_cmd, shell=True, check=False, env={**os.environ, 'DP_DATE': date.isoformat()})
        found = sorted(glob.glob(os.path.join(a.source_dir, date.isoformat(), '**', '*.mp4'), recursive=True),
                       key=os.path.getsize)
        src = found[-1] if found else None
    if not src:
        late = now >= dt.datetime.combine(date, MEETING_END, PT) + dt.timedelta(hours=24)
        if late and not state.get('missing_alerted'):
            notify(a.notify_cmd, f'No recording found for the {date.isoformat()} DP session in '
                                 f'{a.source_dir}/{date.isoformat()}/ a day after the meeting; the video is not posted.')
            state['missing_alerted'] = now.isoformat()
            json.dump(state, open(state_f, 'w'), indent=1)
        print(f'{date}: waiting for the recording')
        return 0

    try:
        plan = fetch(f'{a.site}/api/session-plan')
    except Exception:
        plan = {}
    meta = video_meta(date, subject_for(plan, date), a.site)

    if not state.get('video_id'):
        cleaned = os.path.join(work, 'clean.mp4')
        if not os.path.exists(cleaned):
            state['clean'] = clean(src, cleaned + '.part.mp4', a.max_trim)
            os.replace(cleaned + '.part.mp4', cleaned)
        if a.dry_run:
            print(json.dumps({'dry_run': True, 'source': src, 'cleaned': cleaned, 'meta': meta, **state}))
            return 0
        v = upload(youtube_session(a.token, a.client), cleaned, meta, a.privacy)
        state.update({'video_id': v['id'], 'privacy': v.get('status', {}).get('privacyStatus'),
                      'uploaded_at': now.isoformat(), 'title': meta['title'], 'source': src})
        json.dump(state, open(state_f, 'w'), indent=1)
        os.remove(cleaned)  # it is on YouTube now; box2's disk is small (about 1 GB a week)

    if state.get('privacy') == 'private' and a.privacy != 'private':
        # Unaudited API project: YouTube locked it private. A private video embeds as "unavailable", so the page
        # waits until it is public (after the audit, or once someone makes it public in YouTube Studio).
        state['privacy'] = privacy_of(youtube_session(a.token, a.client), state['video_id']) or 'private'
        json.dump(state, open(state_f, 'w'), indent=1)
        if state['privacy'] == 'private':
            if not state.get('private_alerted'):
                notify(a.notify_cmd, f"The {date.isoformat()} session video is uploaded (https://youtu.be/{state['video_id']}) "
                                     'but YouTube keeps it private until the API audit passes. It goes on the session '
                                     'page as soon as it is public; make it public in YouTube Studio to post it now.')
                state['private_alerted'] = now.isoformat()
                json.dump(state, open(state_f, 'w'), indent=1)
            return 0
    if a.no_site:
        notify(a.notify_cmd, f"Uploaded {meta['title']}: https://youtu.be/{state['video_id']} (not put on the page).")
        return 0
    res = post_site(a.site, read_secret(a.env_file), slug, state['video_id'], meta['title'])
    if not res.get('ok'):
        raise RuntimeError(f'site refused the video: {res}')
    state.update({'posted': now.isoformat(), 'page': f"{a.site}{res.get('pageHref', '/events/' + slug)}"})
    json.dump(state, open(state_f, 'w'), indent=1)
    notify(a.notify_cmd, f"The {date.isoformat()} session video is on YouTube (https://youtu.be/{state['video_id']}, "
                         f"{state.get('privacy')}) and at the top of {state['page']}.")
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except Exception as err:
        print(f'session_video failed: {err}', file=sys.stderr)
        sys.exit(1)
