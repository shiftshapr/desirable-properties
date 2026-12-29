#!/usr/bin/env python3
"""After each Monday DP listening session, sort the ideas people raised and put them on the session page.

Runs on box2 (no laptop). Reads Zoom's transcript (~/repos/dp-meeting-digest/in/<date>/transcript.vtt), asks Claude, on
the owner's plan and with no tools, which ideas were raised and what can happen next with each, checks every quote word
for word against that speaker's own turns, and posts what passes to POST {site}/api/internal/session-ideas. At most
three are picked for a first version, which first_versions.py then makes. This job only sorts, and writes to nobody.

  session_ideas.py --date 2027-01-04 [--dry-run] [--force] [--vtt PATH | --transcript-json PATH] [--model-output FILE]
  session_ideas.py --cron      # Mon 12:00 PT to Tue 23:59 PT: the latest Monday, if not done yet

Exit codes: 0 done or nothing to do yet, 1 failure (logged with FAILED), 2 bad arguments.
"""
import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
# The transcript reader and the quote check are the introductions job's. Installed, both files sit side by side.
sys.path[:0] = [HERE, os.path.join(HERE, '..', 'session-intros')]
from session_intros import (  # noqa: E402
    EMAIL_RE, HOST, PHONE_RE, PT, SITE, clean_text, http, latest_monday, load_turns, norm, quote_found, slugify)

HOME = os.path.expanduser('~')
STATE = os.environ.get('DP_IDEAS_STATE', os.path.join(HOME, 'handoff/session-ideas'))
CLAUDE = os.environ.get('DP_PLAN_CLAUDE', os.path.join(HOME, '.local/bin/claude'))
STEP = 'ideas-sorted'
SOURCE = 'box2 session-ideas'
GROUPS = ('make', 'next', 'guide', 'people', 'under')
MAX_MAKE = 3
MAX_IDEAS = 30
MAX_TRIES = 4  # a run that keeps failing must not keep using the owner's plan; --force tries again
LINK_RE = re.compile(r'https?:|www\.', re.I)


def build_input(turns, earlier):
    ex = '\n'.join(f"- {e['session']}/{e['id']}: {e['title']}" + (' (taken back or on hold: leave it out)' if e.get('gone') else '')
                   for e in earlier) or '(none yet)'
    lines = '\n'.join(f"[{t['t']}] {t['speaker'] or '(unknown)'}: {t['text']}" for t in turns)
    return f'EARLIER IDEAS\n{ex}\n\nTRANSCRIPT\n{lines}\n'


def ask_model(text, prompt='prompt.md'):
    """Claude with no tools, no settings and no connectors, on the plan: a paid key in the environment is dropped."""
    env = {k: v for k, v in os.environ.items() if not k.startswith('ANTHROPIC_') and k != 'METAWEB_OPS_SECRET'}
    with tempfile.TemporaryDirectory() as empty:
        r = subprocess.run(
            [CLAUDE, '-p', '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--no-session-persistence',
             '--output-format', 'text', '--system-prompt-file', os.path.join(HERE, prompt)],
            input=text, capture_output=True, text=True, timeout=1500, env=env, cwd=empty)
    if r.returncode != 0:
        raise RuntimeError(f'claude -p failed ({r.returncode}): {r.stderr.strip()[:300]}')
    return r.stdout


def parse_model(out):
    m = re.search(r'\{.*\}', out, re.S)
    if not m:
        raise ValueError('model answer has no JSON')
    ideas = json.loads(m.group(0)).get('ideas')
    if not isinstance(ideas, list):
        raise ValueError('model answer has no list of ideas')
    return ideas


def check_voices(said, turns):
    """Everybody credited needs their own words behind it, word for word, in one of their own turns."""
    voices, seen = [], set()
    for v in said if isinstance(said, list) else []:
        name = str(v.get('name', '')).strip()
        quote = re.sub(r'\s+', ' ', str(v.get('quote', ''))).strip()
        if not name or name in seen or name.lower().startswith('deepi') or len(quote) > 400 or len(norm(quote).split()) < 4:
            continue
        if EMAIL_RE.search(quote) or PHONE_RE.search(quote) or LINK_RE.search(quote):
            continue
        turn = next((t for t in turns if t['speaker'] == name and quote_found(t['text'], quote)), None)
        if turn:
            seen.add(name)
            voices.append({'name': name, 't': turn['t'], 'quote': quote})
    return voices[:8]


def check_ideas(items, turns, earlier, session):
    """Returns (ideas, rejected). Same rules as readIdeas in challenge-site/src/lib/session-ideas/core.ts."""
    known = {f"{e['session']}/{e['id']}": e for e in earlier}
    ideas, rejected, ids, made = [], [], set(), 0
    for it in items:
        def reject(why, item=it):
            rejected.append({'item': item, 'why': why})
        if not isinstance(it, dict):
            reject('not an idea'); continue
        if len(ideas) >= MAX_IDEAS:
            reject('too many'); continue
        group = it.get('group')
        if group not in GROUPS:
            reject('group'); continue
        voices = check_voices(it.get('said'), turns)
        if not voices:
            reject('nobody\'s own words behind it'); continue
        before = known.get(str(it.get('earlier') or ''))
        if before and before.get('gone'):
            reject('taken back or on hold before'); continue
        words = {k: clean_text(it.get(k), n) for k, n in
                 (('title', 140), ('text', 400), ('pad', 140), ('question', 300), ('waitsFor', 140))}
        prose = ' '.join(words.values())
        if not words['title']:
            reject('no title'); continue
        if EMAIL_RE.search(prose) or PHONE_RE.search(prose) or LINK_RE.search(prose):
            reject('contact details or a link'); continue
        if any(v['name'] != HOST and f" {norm(v['name'])} " in f' {norm(prose)} ' for v in voices):
            reject('a credited name in the text'); continue
        if group == 'guide' and not words['question'] and not words['waitsFor']:
            reject('needs guidance, but no question'); continue
        # A second run for the same session keeps the id, so what people wrote under an idea stays with it.
        iid = before['id'] if before and before['session'] == session else slugify(words['title'])[:50].strip('-')
        if not iid or iid in ids:
            reject('no id, or twice'); continue
        ids.add(iid)
        if group == 'make':
            made += 1
            if made > MAX_MAKE:
                group = 'next'
        idea = {'id': iid, 'group': group, 'said': voices, **{k: v for k, v in words.items() if v}}
        if before and before['session'] != session:
            idea['firstRaised'] = before['session']
        ideas.append(idea)
    return ideas, rejected


def log(msg):
    os.makedirs(STATE, exist_ok=True)
    line = f"{dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')} {msg}"
    print(line)
    with open(os.path.join(STATE, 'run.log'), 'a', encoding='utf-8') as f:
        f.write(line + '\n')


def report(site, secret, date, status, detail):
    """Tells the weekly cycle page (/admin/cycle/<date>) what happened, and that this job watches its own step."""
    events = [{'workflow': 'dp-weekly-cycle', 'cycle': date, 'step': step, 'status': st, 'detail': text}
              for step, st, text in (('_coverage', 'ok', STEP), (STEP, status, detail))]
    code, body = http('POST', f'{site}/api/internal/workflow-event', {'source': SOURCE, 'events': events}, secret)
    if code != 200:
        log(f'{date}: the cycle page did not take the report ({code} {body})')


def run(a, secret):
    session = f'listening-{a.date}'
    turns = load_turns(a)
    if not turns:
        now = dt.datetime.now(PT)
        if a.cron and now.weekday() == 1 and now.hour >= 20:
            raise RuntimeError('no transcript by Tuesday evening')
        log(f'{a.date}: no transcript yet')
        return None
    earlier = []
    if secret:
        code, body = http('GET', f'{a.site}/api/internal/session-ideas', secret=secret)
        if code != 200:
            raise RuntimeError(f'GET session-ideas -> {code}')
        earlier = body.get('ideas', [])
    if any(e['session'] == session for e in earlier) and not a.force and not a.dry_run:
        return 'already sorted, left as they are'
    if a.model_output:
        with open(a.model_output, encoding='utf-8') as f:
            out = f.read()
    else:
        out = ask_model(build_input(turns, earlier))
    ideas, rejected = check_ideas(parse_model(out), turns, earlier, session)
    result = {'session': session, 'ideas': ideas, 'rejected': rejected}
    os.makedirs(os.path.join(STATE, 'out'), exist_ok=True)
    with open(os.path.join(STATE, 'out', f'{a.date}{"-dry" if a.dry_run else ""}.json'), 'w', encoding='utf-8') as f:
        json.dump(result, f, indent=1, ensure_ascii=False)
    if a.dry_run:
        print(json.dumps(result, indent=1, ensure_ascii=False))
        return None
    if not ideas:
        if rejected:
            raise RuntimeError(f'all {len(rejected)} ideas failed the checks')
        return 'no ideas raised'
    code, body = http('POST', f'{a.site}/api/internal/session-ideas', {'session': session, 'ideas': ideas}, secret)
    if code != 200:
        raise RuntimeError(f'POST session-ideas -> {code} {body}')
    picked = sum(1 for i in ideas if i['group'] == 'make')
    return f'{len(ideas)} ideas sorted, {picked} for a first version, {len(rejected)} left out by the checks'


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--date')
    ap.add_argument('--cron', action='store_true')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--force', action='store_true', help='sort again and replace what is there')
    ap.add_argument('--vtt')
    ap.add_argument('--transcript-json')
    ap.add_argument('--model-output', help='use this saved model answer instead of calling claude')
    ap.add_argument('--site', default=SITE)
    a = ap.parse_args(argv)
    if a.cron:
        day = latest_monday(dt.datetime.now(PT))
        if not day:
            return 0
        a.date = day.isoformat()
    if not a.date or not re.match(r'^\d{4}-\d{2}-\d{2}$', a.date):
        print('need --date YYYY-MM-DD or --cron', file=sys.stderr)
        return 2
    done = os.path.join(STATE, 'done', a.date)
    if os.path.exists(done) and not a.force and not a.dry_run:
        return 0
    tries_file = os.path.join(STATE, 'tries', a.date)
    tries = 0
    if os.path.exists(tries_file):
        with open(tries_file, encoding='utf-8') as f:
            tries = int(f.read() or 0)
    if a.cron and tries >= MAX_TRIES and not a.force:
        return 0
    secret = os.environ.get('METAWEB_OPS_SECRET', '').strip()
    if not secret and not a.dry_run:
        log(f'FAILED {a.date}: METAWEB_OPS_SECRET not set')
        return 1
    try:
        detail = run(a, secret)
        if detail is None:
            return 0
        report(a.site, secret, a.date, 'ok', detail)
    except Exception as err:  # noqa: BLE001 (logged, shown on the cycle page, tried again next run)
        log(f'FAILED {a.date}: {err}')
        os.makedirs(os.path.dirname(tries_file), exist_ok=True)
        with open(tries_file, 'w', encoding='utf-8') as f:
            f.write(str(tries + 1))
        if secret and not a.dry_run:
            try:
                report(a.site, secret, a.date, 'fail', str(err)[:300])
            except Exception as err2:  # noqa: BLE001
                log(f'{a.date}: could not report the failure: {err2}')
        return 1
    os.makedirs(os.path.dirname(done), exist_ok=True)
    with open(done, 'w', encoding='utf-8') as f:
        f.write(detail)
    log(f'{a.date}: {detail}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
