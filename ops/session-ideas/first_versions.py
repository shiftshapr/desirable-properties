#!/usr/bin/env python3
"""Make Claude's first version of each session idea that waits for one, and hand it to the site, which opens its pad.

Runs on box2 (no laptop), every five minutes. What waits: the ideas session_ideas.py picked (three a week at most) and any
other idea a site admin started from the session page. For each, Claude writes the first version on the owner's plan and
with no tools; the answer is checked here and on the site; the site opens the pad on Gov Hub, public at once, with nobody
looking first (Daveed, 28 Dec 2026). This job holds no Gov Hub access and writes to nobody.

  first_versions.py --cron
  first_versions.py --session listening-2027-01-04 --idea some-idea [--dry-run] [--model-output FILE]

Exit codes: 0 done or nothing waits, 1 failure (logged with FAILED), 2 bad arguments.
"""
import argparse
import datetime as dt
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', 'session-intros')]
from session_intros import EMAIL_RE, PHONE_RE, SITE, http, load_turns, norm  # noqa: E402
from session_ideas import LINK_RE, STATE, ask_model, log  # noqa: E402

API = '/api/internal/session-ideas/versions'
PER_RUN = 3
# A plan that is out of usage, or a Claude that needs signing in: wait before the next idea or try.
WAIT_HOURS = 2
WAIT_FILE = os.path.join(STATE, 'first-versions-wait')


class ClaudeDown(Exception):
    """Claude itself did not answer. That says nothing about the idea, so it costs the idea no try."""


def build_input(item, background, turns, speakers):
    """What Claude reads. Names are left out where the answer has no use for them."""
    idea = item['idea']
    said = '\n'.join(f"- {v['quote']}" for v in idea['said'] if v.get('quote')) or '(no quotes)'
    notes = '\n'.join(f'- {n}' for n in item.get('notes') or []) or '(none)'
    n = {name: f'Person {i + 1}' for i, name in enumerate(speakers)}
    lines = '\n'.join(f"[{t['t']}] {n.get(t['speaker'], 'Someone')}: {t['text']}" for t in turns or []) or '(not at hand)'
    again = f"\n\nYOUR LAST TRY WAS REFUSED\n{item['problem']}" if item.get('problem') else ''
    return (f"THE IDEA\n{idea['title']}\n{idea.get('text', '')}\nWhat people should be able to do with it: {idea.get('pad', '')}"
            f"\n{'Still open: ' + idea['question'] if idea.get('question') else ''}"
            f"\n\nWHAT WAS SAID FOR IT\n{said}\n\nWHAT PEOPLE ADDED ON THE PAGE\n{notes}"
            f"\n\nBACKGROUND, PUBLIC ON THE SITE\n{background}\n\nTHE WHOLE SESSION\n{lines}{again}\n")


def parse_model(out):
    """JSON first, then the clickable page between two marks, so that its quotes and line breaks need no escaping."""
    page = re.search(r'<<<PROTOTYPE\s*\n(.*?)\n\s*PROTOTYPE>>>', out, re.S)
    head = out[:page.start()] if page else out
    m = re.search(r'\{.*\}', head, re.S)
    if not m:
        raise ValueError('the answer has no JSON')
    version = json.loads(m.group(0))
    if not isinstance(version, dict):
        raise ValueError('the answer is not one first version')
    version = {k: version[k] for k in ('title', 'description', 'guesses', 'questions', 'sections') if version.get(k)}
    if page:
        version['prototype'] = page.group(1).strip()
    return version


def texts(v):
    if isinstance(v, str):
        yield v
    elif isinstance(v, list):
        for x in v:
            yield from texts(x)
    elif isinstance(v, dict):
        for x in v.values():
            yield from texts(x)


def problems_in(version, speakers):
    """What the site can't check: names of the people in the room. The rest is looked at here too, to say it early."""
    prose = ' '.join(texts(version))
    flat = f' {norm(re.sub(r"<[^>]*>", " ", prose))} '
    out = []
    named = [s for s in speakers if norm(s) and f' {norm(s)} ' in flat]
    if named:
        out.append('it names somebody who spoke in a session; leave every name out')
    words = ' '.join(texts({k: v for k, v in version.items() if k != 'prototype'}))
    if EMAIL_RE.search(prose) or PHONE_RE.search(re.sub(r'\b\d{4}-\d\d-\d\d\b', '', words)):
        out.append('it has contact details')
    if LINK_RE.search(prose):
        out.append('it has a link')
    return out


def make(item, site, args):
    """(version, problems) for one idea. ``site`` is the site's answer: public background, and everybody who ever spoke."""
    date = item['session'][-10:]
    turns = load_turns(argparse.Namespace(date=date, vtt=args.vtt, transcript_json=args.transcript_json))
    speakers = sorted({t['speaker'] for t in turns or [] if t['speaker']} | {v['name'] for v in item['idea']['said']})
    if args.model_output:
        with open(args.model_output, encoding='utf-8') as f:
            out = f.read()
    else:
        try:
            out = ask_model(build_input(item, site.get('background', ''), turns, speakers), 'first-version.md')
        except Exception as err:  # noqa: BLE001 (not signed in, out of usage, no answer in time)
            raise ClaudeDown(str(err)[:300]) from err
    try:
        version = parse_model(out)
    except ValueError as err:
        return None, [str(err)]
    return version, problems_in(version, [*speakers, *(site.get('people') or [])])


def waits():
    try:
        with open(WAIT_FILE, encoding='utf-8') as f:
            return dt.datetime.now(dt.timezone.utc).timestamp() < float(f.read())
    except (OSError, ValueError):
        return False


def run(args, secret):
    url = f'{args.site}{API}'
    code, body = http('GET', url, secret=secret)
    if code != 200:
        raise RuntimeError(f'GET versions -> {code}')
    for name in body.get('opened', []):
        log(f'{name}: pad opened')
    for text in body.get('problems', []):
        log(f'FAILED to open a pad, tried again next time: {text}')
    queue = body.get('queue', [])
    if args.idea:
        queue = [q for q in queue if q['session'] == args.session and q['idea']['id'] == args.idea]
    elif waits():
        return
    for item in queue[:PER_RUN]:
        session, idea = item['session'], item['idea']['id']
        name = f'{session}/{idea}'
        try:
            version, problems = make(item, body, args)
        except ClaudeDown:
            if not args.dry_run:
                os.makedirs(STATE, exist_ok=True)
                with open(WAIT_FILE, 'w', encoding='utf-8') as f:
                    f.write(str(dt.datetime.now(dt.timezone.utc).timestamp() + WAIT_HOURS * 3600))
            raise
        if args.dry_run:
            print(json.dumps({'idea': name, 'problems': problems, 'version': version}, indent=1, ensure_ascii=False))
            continue
        if not problems:
            code, answer = http('POST', url, {'session': session, 'idea': idea, 'version': version}, secret)
            if code == 200:
                opened = name in answer.get('opened', [])
                log(f"{name}: first version made, {'pad opened' if opened else 'its pad opens when the session page and Gov Hub are ready'}")
                continue
            if code == 409:
                log(f'{name}: dropped, it no longer waits')
                continue
            if code != 400:
                raise RuntimeError(f'{name}: POST versions -> {code}')
            problems = answer.get('problems') or ['refused']
        http('POST', url, {'session': session, 'idea': idea, 'failed': '; '.join(problems)[:500]}, secret)
        log(f"FAILED {name}: {'; '.join(problems)}")


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--cron', action='store_true')
    ap.add_argument('--session')
    ap.add_argument('--idea', help='only this one, if it waits')
    ap.add_argument('--dry-run', action='store_true', help='make it and print it; send nothing')
    ap.add_argument('--vtt')
    ap.add_argument('--transcript-json')
    ap.add_argument('--model-output', help='use this saved model answer instead of calling claude')
    ap.add_argument('--site', default=SITE)
    args = ap.parse_args(argv)
    if not args.cron and not (args.session and args.idea):
        print('need --cron, or --session and --idea', file=sys.stderr)
        return 2
    secret = os.environ.get('METAWEB_OPS_SECRET', '').strip()
    if not secret:
        log('FAILED first versions: METAWEB_OPS_SECRET not set')
        return 1
    try:
        run(args, secret)
    except Exception as err:  # noqa: BLE001 (logged, tried again next run)
        log(f'FAILED first versions: {err}')
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
