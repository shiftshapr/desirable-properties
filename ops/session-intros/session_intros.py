#!/usr/bin/env python3
"""After each Monday DP listening session, add new introductions and "what has changed" updates to /people.

Runs on box2 (no laptop). Reads Zoom's meeting transcript (fetch.py writes ~/repos/dp-meeting-digest/in/<date>/
transcript.vtt), asks `claude -p` for the introductions with the person's own words behind every fact, checks each
quote word for word against that speaker's own turns, and posts what passes to
POST {site}/api/internal/introductions (Bearer METAWEB_OPS_SECRET). Anything that fails a check is dropped and listed in
the run report, never posted. Idempotent: a done marker per date; the site replaces an update from the same session.

  session_intros.py --date 2026-12-14 [--dry-run] [--force] [--vtt PATH] [--model-output FILE]
  session_intros.py --cron      # Mon 12:00 PT to Tue 23:59 PT: the latest Monday, if not done yet

Exit codes: 0 done or nothing to do yet, 1 failure (logged with FAILED), 2 bad arguments.
"""
import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys
import unicodedata
import urllib.error
import urllib.request
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
HOME = os.path.expanduser('~')
SITE = os.environ.get('DP_SITE', 'https://desirableproperties.org')
DIGEST_IN = os.environ.get('DP_DIGEST_IN', os.path.join(HOME, 'repos/dp-meeting-digest/in'))
STATE = os.environ.get('DP_INTROS_STATE', os.path.join(HOME, 'handoff/session-intros'))
HOST = os.environ.get('DP_HOST_NAME', 'Daveed Benjamin')
SKIP_SPEAKERS = {HOST.lower(), 'deepi', 'deepi (the session agent)'}
INTRO_MINUTES = int(os.environ.get('DP_INTRO_MINUTES', '240'))  # whole meeting: late joiners introduce themselves later (LaRahna Hughes, 14 Dec, 01:06)
PT = ZoneInfo('America/Los_Angeles')
EMAIL_RE = re.compile(r'[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}', re.I)
PHONE_RE = re.compile(r'\+?\d[\d ()-]{8,}\d')


# ---------- transcript ----------

def _secs(ts):
    h, m, s = ts.replace(',', '.').split(':')
    return int(h) * 3600 + int(m) * 60 + float(s)


def parse_vtt(text):
    """Zoom VTT cues ("Name: words") merged into turns: consecutive cues of one speaker form one turn."""
    turns = []
    blocks = re.split(r'\n\s*\n', text.replace('\r\n', '\n'))
    for b in blocks:
        lines = [l for l in b.strip().split('\n') if l.strip()]
        tl = next((i for i, l in enumerate(lines) if '-->' in l), None)
        if tl is None:
            continue
        start = _secs(lines[tl].split('-->')[0].strip())
        body = ' '.join(lines[tl + 1:]).strip()
        m = re.match(r'^([^:]{1,80}):\s*(.*)$', body)
        speaker, words = (m.group(1).strip(), m.group(2).strip()) if m else ('', body)
        if not words:
            continue
        if turns and turns[-1]['speaker'] == speaker:
            turns[-1]['text'] += ' ' + words
        else:
            turns.append({'t': int(start), 'speaker': speaker, 'text': words})
    return turns


def load_turns(args):
    if args.transcript_json:
        return json.load(open(args.transcript_json))['turns']
    path = args.vtt or os.path.join(DIGEST_IN, args.date, 'transcript.vtt')
    if not os.path.exists(path):
        return None
    return parse_vtt(open(path, encoding='utf-8').read())


# ---------- checks (same rules as src/lib/introductions-core.ts) ----------

def norm(s):
    s = unicodedata.normalize('NFKC', s)
    s = re.sub('[‘’‛]', "'", s)
    s = re.sub('[“”]', '"', s)
    s = re.sub('[–—…]', ' ', s).lower()
    return re.sub(r"[^a-z0-9']+", ' ', s).strip()


def quote_found(text, quote):
    q = norm(quote)
    return len(q) >= 8 and q in norm(text)


def slugify(name):
    s = unicodedata.normalize('NFKD', name)
    s = ''.join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:80]


def clean_text(s, limit):
    s = re.sub(r'\s*[—]\s*', ', ', str(s or '')).strip()
    return s[:limit]


def check_items(items, turns, existing, session):
    """Returns (posts, rejected). posts are bodies for /api/internal/introductions."""
    by_speaker = {}
    for t in turns:
        by_speaker.setdefault(t['speaker'], []).append(t)
    existing_by_slug = {e['slug']: e for e in existing}
    existing_by_name = {slugify(e['name']): e for e in existing}
    posts, rejected = [], []
    seen = set()

    def reject(item, why):
        rejected.append({'item': item, 'why': why})

    for it in items:
        speaker = str(it.get('speaker', '')).strip()
        if speaker not in by_speaker:
            reject(it, 'speaker not in transcript'); continue
        if speaker.lower() in SKIP_SPEAKERS:
            reject(it, 'host or agent'); continue
        own = by_speaker[speaker]
        said = '\n'.join(t['text'] for t in own)
        quotes = [str(q).strip() for q in it.get('quotes', []) if str(q).strip()][:8]
        if not quotes:
            reject(it, 'no quotes'); continue
        bad = [q for q in quotes if len(norm(q).split()) < 4 or not quote_found(said, q)]
        if bad:
            reject(it, f'quotes not in their own words: {bad}'); continue
        # Snap t to the speaker's turn that holds the first quote (the page links #t-<seconds>).
        holder = next((t for t in own if quote_found(t['text'], quotes[0])), own[0])
        t0 = holder['t']
        texts = [it.get('intro', ''), it.get('text', ''), it.get('place', ''), *it.get('tags', [])]
        if any(EMAIL_RE.search(str(x)) or PHONE_RE.search(str(x)) for x in texts):
            reject(it, 'contact details'); continue
        name_slug = slugify(speaker)
        known = existing_by_slug.get(str(it.get('slug', ''))) or existing_by_name.get(name_slug)
        if it.get('kind') == 'update' or known:
            if not known:
                reject(it, 'update for someone not on the page'); continue
            text = clean_text(it.get('text') or it.get('intro'), 500)
            if not text:
                reject(it, 'empty update'); continue
            key = ('u', known['slug'])
            if key in seen:
                continue
            seen.add(key)
            posts.append({'action': 'update', 'slug': known['slug'],
                          'update': {'session': session, 't': t0, 'text': text, 'quotes': quotes}})
        else:
            intro = clean_text(it.get('intro'), 900)
            if not intro:
                reject(it, 'empty intro'); continue
            key = ('a', name_slug)
            if key in seen:
                continue
            seen.add(key)
            posts.append({'action': 'add', 'entry': {
                'slug': name_slug, 'name': speaker, 'place': clean_text(it.get('place'), 120),
                'tags': [clean_text(x, 60) for x in it.get('tags', []) if str(x).strip()][:4],
                'intro': intro, 'quotes': quotes, 'session': session, 't': t0}})
    return posts, rejected


# ---------- "For newcomers" notes ----------

NEWCOMER_GROUPS = ('now', 'asked', 'building')


def build_newcomer_prompt(turns, existing_notes):
    lines = [f"[{t['t']}] {t['speaker'] or '(unknown)'}: {t['text']}" for t in turns]
    ex = '\n'.join(f"- ({n.get('session')}) {n.get('speaker')}: {n.get('text')}" for n in existing_notes) or '(nothing yet)'
    tmpl = open(os.path.join(HERE, 'prompt-newcomers.md'), encoding='utf-8').read()
    return tmpl.format(host=HOST, existing=ex, transcript='\n'.join(lines))


def check_newcomer_notes(notes, turns, existing_notes, session):
    """Bodies for {action: newcomer}. The quote must be word for word in one of that speaker's own turns; t is
    snapped to that turn. Deepi, unknown speakers, contact details and repeats of a stored note are dropped."""
    by_speaker = {}
    for t in turns:
        by_speaker.setdefault(t['speaker'], []).append(t)
    taken = {(n.get('session'), int(n.get('t', -1))) for n in existing_notes}
    posts, rejected = [], []
    for n in notes[:12]:
        speaker = str(n.get('speaker', '')).strip()
        quote = str(n.get('quote', '')).strip()
        text = clean_text(n.get('text'), 500)
        group = str(n.get('group', ''))
        if speaker not in by_speaker or speaker.lower().startswith('deepi'):
            rejected.append({'note': n, 'why': 'speaker'}); continue
        if group not in NEWCOMER_GROUPS or not text:
            rejected.append({'note': n, 'why': 'group or text'}); continue
        turn = next((t for t in by_speaker[speaker] if len(norm(quote).split()) >= 4 and quote_found(t['text'], quote)), None)
        if not turn:
            rejected.append({'note': n, 'why': 'quote not in their own words'}); continue
        if EMAIL_RE.search(text) or EMAIL_RE.search(quote) or PHONE_RE.search(text):
            rejected.append({'note': n, 'why': 'contact details'}); continue
        if (session, turn['t']) in taken:
            continue
        taken.add((session, turn['t']))
        posts.append({'action': 'newcomer', 'note': {'group': group, 'session': session, 't': turn['t'],
                                                     'speaker': speaker, 'text': text, 'quote': quote}})
    return posts, rejected


# ---------- confirm addresses ----------

# ---------- Who comes: who spoke in this session ----------

NOT_A_PERSON = re.compile(r'^(deepi\b|speaker unclear|\(unknown\)|unknown\b)', re.I)


def attendance_post(turns, session):
    """Body for {action: attendance}: everyone who spoke, by name (Zoom's attendee list is not available to us).
    Deepi, unnamed speakers and anything that looks like an address are left out."""
    names = sorted({(t.get('speaker') or '').strip() for t in turns})
    names = [n for n in names if n and len(n) <= 120 and '@' not in n and not NOT_A_PERSON.match(n)]
    return {'action': 'attendance', 'session': session, 'names': names, 'source': 'transcript speakers'} if names else None


def zoom_participants(date):
    """[{name, email}] for the session on `date` from Zoom's past-meeting participants (S2S app creds in env:
    ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET; meeting DP_ZOOM_MEETING, default Daveed's room)."""
    import base64
    import urllib.parse
    acct, cid, sec = (os.environ.get(k, '') for k in ('ZOOM_ACCOUNT_ID', 'ZOOM_CLIENT_ID', 'ZOOM_CLIENT_SECRET'))
    if not (acct and cid and sec):
        return []
    auth = base64.b64encode(f'{cid}:{sec}'.encode()).decode()
    req = urllib.request.Request(f'https://zoom.us/oauth/token?grant_type=account_credentials&account_id={acct}',
                                 method='POST', headers={'Authorization': f'Basic {auth}'})
    token = json.loads(urllib.request.urlopen(req, timeout=30).read())['access_token']

    def get(path):
        r = urllib.request.Request(f'https://api.zoom.us/v2{path}', headers={'Authorization': f'Bearer {token}'})
        return json.loads(urllib.request.urlopen(r, timeout=30).read())

    meeting = os.environ.get('DP_ZOOM_MEETING', '9904489285')
    out = []
    for inst in get(f'/past_meetings/{meeting}/instances').get('meetings', []):
        start = dt.datetime.fromisoformat(inst['start_time'].replace('Z', '+00:00')).astimezone(PT).date().isoformat()
        if start != date:
            continue
        uuid = urllib.parse.quote(urllib.parse.quote(inst['uuid'], safe=''), safe='')
        for p in get(f'/past_meetings/{uuid}/participants?page_size=300').get('participants', []):
            if p.get('user_email'):
                out.append({'name': p.get('name', ''), 'email': p['user_email']})
    return out


def contact_posts(participants, entries):
    """A confirm address for an entry only when exactly one participant's name matches it and gives one address."""
    by_slug = {}
    for p in participants:
        email = str(p.get('email', '')).strip().lower()
        if not EMAIL_RE.fullmatch(email):
            continue
        by_slug.setdefault(slugify(str(p.get('name', ''))), set()).add(email)
    posts = []
    for e in entries:
        emails = by_slug.get(e['slug'], set())
        if len(emails) == 1:
            posts.append({'action': 'contact', 'slug': e['slug'], 'email': emails.pop(), 'source': 'zoom participants'})
    return posts


# ---------- model ----------

def build_prompt(turns, existing):
    cutoff = INTRO_MINUTES * 60
    lines = [f"[{t['t']}] {t['speaker'] or '(unknown)'}: {t['text']}" for t in turns if t['t'] <= cutoff]
    ex = '\n'.join(f"- {e['slug']}: {e['name']}. {e['intro']}" + ''.join(f" Since then: {u['text']}" for u in e.get('updates', []))
                   for e in existing) or '(nobody yet)'
    tmpl = open(os.path.join(HERE, 'prompt.md'), encoding='utf-8').read()
    return tmpl.format(host=HOST, existing=ex, minutes=INTRO_MINUTES, transcript='\n'.join(lines))


def ask_model(prompt):
    r = subprocess.run(['claude', '-p', '--output-format', 'text'], input=prompt, capture_output=True, text=True, timeout=900)
    if r.returncode != 0:
        raise RuntimeError(f'claude -p failed ({r.returncode}): {r.stderr.strip()[:400]}')
    return r.stdout


def parse_model(out):
    m = re.search(r'\{.*\}', out, re.S)
    if not m:
        raise ValueError('model answer has no JSON')
    return json.loads(m.group(0)).get('items', [])


# ---------- site ----------

def http(method, url, body=None, secret=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={'Content-Type': 'application/json',
                                                                         'User-Agent': 'dp-session-intros'})
    if secret:
        req.add_header('Authorization', f'Bearer {secret}')
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read().decode() or '{}')
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or '{}')
        except ValueError:
            return e.code, {}


def latest_monday(now_pt):
    """The Monday whose job window (Mon 12:00 PT to Tue 23:59 PT) contains now, else None."""
    d = now_pt.date()
    if now_pt.weekday() == 0 and now_pt.hour >= 12:
        return d
    if now_pt.weekday() == 1:
        return d - dt.timedelta(days=1)
    return None


def log(msg):
    os.makedirs(STATE, exist_ok=True)
    line = f"{dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')} {msg}"
    print(line)
    with open(os.path.join(STATE, 'run.log'), 'a') as f:
        f.write(line + '\n')


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--date')
    ap.add_argument('--cron', action='store_true')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--vtt')
    ap.add_argument('--transcript-json')
    ap.add_argument('--model-output', help='use this saved model answer instead of calling claude')
    ap.add_argument('--newcomer-output', help='saved model answer for the newcomer notes')
    ap.add_argument('--site', default=SITE)
    a = ap.parse_args(argv)
    if a.cron:
        now = dt.datetime.now(PT)
        day = latest_monday(now)
        if not day:
            return 0
        a.date = day.isoformat()
    if not a.date or not re.match(r'^\d{4}-\d{2}-\d{2}$', a.date):
        print('need --date YYYY-MM-DD or --cron', file=sys.stderr)
        return 2
    session = f'listening-{a.date}'
    done = os.path.join(STATE, 'done', a.date)
    if os.path.exists(done) and not a.force and not a.dry_run:
        return 0
    turns = load_turns(a)
    if turns is None:
        if a.cron and dt.datetime.now(PT).weekday() == 1 and dt.datetime.now(PT).hour >= 20:
            log(f'FAILED {a.date}: no transcript by Tuesday evening')
            return 1
        log(f'{a.date}: no transcript yet')
        return 0
    try:
        status, body = http('GET', f'{a.site}/api/introductions')
        if status != 200:
            raise RuntimeError(f'GET /api/introductions -> {status}')
        existing = body.get('entries', [])
        out = open(a.model_output).read() if a.model_output else ask_model(build_prompt(turns, existing))
        items = parse_model(out)
        existing_notes = body.get('newcomerNotes', [])
        if a.newcomer_output:
            nout = open(a.newcomer_output).read()
        elif a.model_output:
            nout = '{"notes": []}'
        else:
            nout = ask_model(build_newcomer_prompt(turns, existing_notes))
        m = re.search(r'\{.*\}', nout, re.S)
        newcomer_items = json.loads(m.group(0)).get('notes', []) if m else []
    except Exception as err:  # noqa: BLE001 (any failure is logged and retried next run)
        log(f'FAILED {a.date}: {err}')
        return 1
    posts, rejected = check_items(items, turns, existing, session)
    nposts, nrejected = check_newcomer_notes(newcomer_items, turns, existing_notes, session)
    posts += nposts
    rejected += nrejected
    att = attendance_post(turns, session)
    if att:
        posts.insert(0, att)
    report = {'date': a.date, 'posts': posts, 'rejected': rejected, 'model_items': len(items) + len(newcomer_items)}
    os.makedirs(os.path.join(STATE, 'out'), exist_ok=True)
    json.dump(report, open(os.path.join(STATE, 'out', f'{a.date}{"-dry" if a.dry_run else ""}.json'), 'w'), indent=1)
    if a.dry_run:
        print(json.dumps(report, indent=1, ensure_ascii=False))
        return 0
    secret = os.environ.get('METAWEB_OPS_SECRET', '').strip()
    if not secret:
        log(f'FAILED {a.date}: METAWEB_OPS_SECRET not set')
        return 1
    failures = 0
    for p in posts:
        status, body = http('POST', f'{a.site}/api/internal/introductions', p, secret)
        who = p.get('slug') or (p['entry']['slug'] if 'entry' in p else f"{p['note']['speaker']} {p['note']['t']}" if 'note' in p else f"{len(p.get('names', []))} names")
        if status == 200 or (status == 400 and any('already on the page' in x for x in body.get('problems', []))):
            log(f"{a.date}: {p['action']} {who} ok")
        else:
            failures += 1
            log(f"{a.date}: {p['action']} {who} -> {status} {body}")
    # Confirm addresses (private) so people can confirm their own corrections and removals from /people.
    try:
        parts_file = os.path.join(DIGEST_IN, a.date, 'participants.json')
        participants = json.load(open(parts_file)) if os.path.exists(parts_file) else zoom_participants(a.date)
        status, body = http('GET', f'{a.site}/api/introductions')
        for c in contact_posts(participants, body.get('entries', []) if status == 200 else []):
            st, _ = http('POST', f'{a.site}/api/internal/introductions', c, secret)
            log(f"{a.date}: contact {c['slug']} -> {st}")
    except Exception as err:  # noqa: BLE001 (addresses are a convenience; the page update stands)
        log(f'{a.date}: confirm addresses skipped: {err}')
    if failures:
        log(f'FAILED {a.date}: {failures} of {len(posts)} posts failed')
        return 1
    os.makedirs(os.path.dirname(done), exist_ok=True)
    open(done, 'w').write(json.dumps({'posted': len(posts), 'rejected': len(rejected)}))
    log(f'{a.date}: done, {len(posts)} posted, {len(rejected)} rejected (see out/{a.date}.json)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
