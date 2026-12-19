#!/usr/bin/env python3
"""DP ballot close-out (box #2, every 5 minutes). Owner's standing go, 2026-11-30: publish session ballot results on
production automatically once the vote has closed.

Rules (owner, 14 Dec 2026):
  - A ballot's close never moves. The close used here is the one first seen for the ballot (pinned in state.json
    under _close), which is the registered close. If Gov Hub or the definition later shows a different close, the
    owner is alerted at once ("close moved") and the pinned close still decides when to publish.
  - A failed publish reaches the owner by Zoho mail within 15 minutes of the close:
      * this job runs every 5 minutes and tries to publish from GRACE_MIN after the close;
      * any failed publish attempt is alerted on that same run;
      * a ballot not published (or not showing its totals) ALERT_MIN after its close is alerted, whatever the cause
        (store or site down, ballot missing from the list, publish refused);
      * the job's own crash is alerted on that run, and `--watchdog` (its own cron line) alerts when the job has not
        finished a run for WATCHDOG_MIN minutes or a closed ballot is still unpublished at ALERT_MIN.
    One alert per unpublished ballot (kind "not-published", whatever the cause, shared with the watchdog: if the job
    alerted, the watchdog stays quiet) and one per job outage (a crash alert silences the watchdog's "not running").
    "Published" means the public API shows ballot.publishedAt and the totals.
    Alerts go by the Zoho Mail API straight from box #2 (no box #1 hop); if Zoho fails, the box #1 notify relay is
    tried, and an alert that did not go out is retried on the next run.

For each session ballot (from `ballot-admin.mjs list --json`, which reads the session registry):
  - asks production Gov Hub for the ballot's state (ballot-admin status, on box #1);
  - once the pinned close is GRACE_MIN past and nothing is published: publishes (ballot-admin publish --prod), checks
    the public API shows the totals, and emails the owner the results;
  - after the results email, applies the ballot's process-setting decisions (owner go 7 Dec 2026): runs
    challenge-site/scripts/process-settings-pr.sh from origin/staging and emails what changed (or, loudly, that it
    did not). Manual run: closeout.py --apply-settings-only <slug> [--dry-run].

Configuration (box #2, never in this repo): ~/.config/dp-ballot-closeout.env with
  DP_ALERT_TO=<owner address>   DP_ALERT_FROM=<a sender the Zoho account may use>
  DP_ZOHO_ENV=~/.config/dp-batch/zoho.env (default; ZOHO_ACCOUNTS, ZOHO_API, ZOHO_ACCOUNT_ID, ZOHO_CLIENT_ID,
  ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN). Secrets are read, never printed.
Idempotent. State in state.json next to the job (CLOSEOUT_HOME): _published, _emailed, _close (slug -> pinned close),
_alerted (slug -> [problem kinds already alerted]), _last_ok (end of the last full run). Never prints votes per
account (ballot-admin prints totals only)."""
import base64, datetime as dt, json, os, shlex, subprocess, sys, time, urllib.parse, urllib.request

HERE = os.environ.get('CLOSEOUT_HOME') or os.path.expanduser('~/handoff/dp-ballot-closeout')
STATE = os.path.join(HERE, 'state.json')
SITE = 'https://desirableproperties.org'
ADMIN = ('cd ~/desirable-properties/challenge-site && node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs '
         '--env-file=.env.local scripts/ballot-admin.mjs')
GRACE_MIN = 5       # Gov Hub's tick counts within 5 minutes of the close
ALERT_MIN = 10      # unpublished this long after the close: alert (the run cadence keeps it inside 15 minutes)
WATCHDOG_MIN = 15   # no finished run for this long: the watchdog alerts
WATCHDOG_STATE = os.path.join(HERE, 'watchdog-state.json')  # the watchdog's own record: it never writes state.json
VERIFY_TRIES, VERIFY_WAIT = 6, 10
SETTINGS_STATE = os.path.join(HERE, 'settings-state.json')  # slug -> {status, at, pr}: settings applied once per ballot
DP_REPO = os.environ.get('CLOSEOUT_DP_REPO', '/home/ubuntu/repos/desirable-properties')  # agent clone, not a deploy copy
SETTINGS_SCRIPT = 'challenge-site/scripts/process-settings-pr.sh'
SETTINGS_TIMEOUT = 20 * 60
CONFIG = os.environ.get('DP_CLOSEOUT_ENV') or os.path.expanduser('~/.config/dp-ballot-closeout.env')
SLEEP = time.sleep
def utcnow(): return dt.datetime.now(dt.timezone.utc)
DRY = '--dry-run' in sys.argv

def log(*a): print(dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), *a, flush=True)

def iso(d): return d.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

def box1(cmd, timeout=120):
    r = subprocess.run(['ssh', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', 'box1', cmd],
                       capture_output=True, text=True, timeout=timeout)
    return r.returncode, r.stdout, r.stderr

# ---------------- Mail to the owner ----------------

def read_env(path):
    path = os.path.expanduser(path)
    if not os.path.exists(path): return {}
    out = {}
    with open(path, encoding='utf-8') as f:
        lines = f.read().splitlines()
    for line in lines:
        line = line.strip()
        if not line or line.startswith('#') or '=' not in line: continue
        k, v = line.split('=', 1)
        out[k.strip()] = v.strip().strip('"').strip("'")
    return out

def config():
    c = read_env(CONFIG)
    for k in ('DP_ALERT_TO', 'DP_ALERT_FROM', 'DP_ZOHO_ENV'):
        if os.environ.get(k): c[k] = os.environ[k]
    return c

def _post(url, data, headers, timeout=30):
    req = urllib.request.Request(url, data=data, headers=headers, method='POST')
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)

def zoho_send(subject, text, cfg=None):
    """Sends one plain-text message by the Zoho Mail API. Returns (ok, detail); detail never holds a secret."""
    cfg = cfg if cfg is not None else config()
    to, sender = cfg.get('DP_ALERT_TO'), cfg.get('DP_ALERT_FROM')
    if not to or not sender: return False, f'DP_ALERT_TO / DP_ALERT_FROM not set in {CONFIG}'
    z = read_env(cfg.get('DP_ZOHO_ENV') or '~/.config/dp-batch/zoho.env')
    missing = [k for k in ('ZOHO_ACCOUNTS', 'ZOHO_API', 'ZOHO_ACCOUNT_ID', 'ZOHO_CLIENT_ID', 'ZOHO_CLIENT_SECRET',
                           'ZOHO_REFRESH_TOKEN') if not z.get(k)]
    if missing: return False, 'Zoho env missing ' + ', '.join(missing)
    try:
        tok = _post(f"{z['ZOHO_ACCOUNTS']}/oauth/v2/token", urllib.parse.urlencode({
            'refresh_token': z['ZOHO_REFRESH_TOKEN'], 'client_id': z['ZOHO_CLIENT_ID'],
            'client_secret': z['ZOHO_CLIENT_SECRET'], 'grant_type': 'refresh_token'}).encode(),
            {'Content-Type': 'application/x-www-form-urlencoded'})
        access = tok.get('access_token')
        if not access: return False, f"zoho token: {tok.get('error') or 'no access_token'}"
        res = _post(f"{z['ZOHO_API']}/accounts/{z['ZOHO_ACCOUNT_ID']}/messages", json.dumps({
            'fromAddress': sender, 'toAddress': to, 'subject': subject, 'content': text,
            'mailFormat': 'plaintext', 'askReceipt': 'no'}).encode(),
            {'Authorization': f'Zoho-oauthtoken {access}', 'Content-Type': 'application/json'})
        code = (res.get('status') or {}).get('code')
        return (code == 200, f'zoho status {code}')
    except Exception as e:  # noqa: BLE001 - reported, then the relay is tried
        return False, f'zoho error: {type(e).__name__}'

def relay_send(subject, text):
    """The older path: box #1's notify-owner relay. Used only when Zoho fails."""
    p = base64.b64encode(json.dumps({'subject': subject, 'text': text}).encode()).decode()
    try:
        with open(os.path.expanduser('~/handoff/session-drafts/lib/notify-owner-remote.js'), 'rb') as f:
            src = f.read()
        r = subprocess.run(['ssh', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', 'box1', f'timeout 60 node - {p}'],
                           input=src, capture_output=True, timeout=90)
        out = r.stdout.decode().strip()
        return r.returncode == 0 and 'notify: sent' in out, out[-200:]
    except Exception as e:  # noqa: BLE001
        return False, f'relay error: {type(e).__name__}'

def notify(subject, text):
    """Emails the owner: Zoho first, the box #1 relay if Zoho fails. True only if one of them sent it."""
    if DRY: log('dry-run notify:', subject); return True
    ok, detail = zoho_send(subject, text)
    log('notify (zoho):', subject, '->', 'sent' if ok else detail)
    if ok: return True
    ok, detail = relay_send(subject, text + '\n\n(Sent by the fallback relay: the Zoho send failed.)')
    log('notify (relay):', subject, '->', 'sent' if ok else detail)
    return ok

def alert(state, slug, kind, subject, text):
    """Alerts once per (slug, kind). If the mail did not go out, it is not recorded, so the next run retries."""
    seen = state.setdefault('_alerted', {}).setdefault(slug, [])
    if kind in seen: return False
    if notify(subject, text):
        seen.append(kind)
        return True
    log(slug, 'ALERT NOT DELIVERED (retrying next run):', subject)
    return False

# ---------------- The ballots ----------------

def t(s): return dt.datetime.fromisoformat(s.replace('Z', '+00:00'))

def ballots():
    """Every session ballot: slug, title, closesAt (None while a clock-driven ballot has not opened), from the DP
    repo's `ballot-admin.mjs list --json` (the session registry, times from Gov Hub). An older production without
    `list`: the registry itself."""
    code, out, err = box1(f'{ADMIN} list --json 2>/dev/null')
    if code == 0:
        try: return json.loads(out.strip().splitlines()[-1])
        except (ValueError, IndexError): pass
    js = ("import('./src/data/sessions/registry.ts').then(m=>console.log(JSON.stringify("
          "m.SESSION_ENTRIES.filter(e=>e.ballot).map(e=>({slug:e.ballot.slug,closesAt:e.ballot.closesAt||null,title:e.ballot.title})))))")
    code, out, err = box1(f"cd ~/desirable-properties/challenge-site && node --experimental-strip-types "
                          f"--import ./scripts/ts-alias-hooks.mjs -e \"{js}\" 2>/dev/null")
    if code: raise RuntimeError('could not list ballots: ' + err[-300:])
    return json.loads(out.strip().splitlines()[-1])

def status(slug):
    code, out, err = box1(f'{ADMIN} status --store govhub --slug {slug} 2>/dev/null')
    if code: return None
    try: return json.loads(out[out.index('{'):])
    except ValueError: return None

def api_get(slug):
    req = urllib.request.Request(f'{SITE}/api/ballots/{slug}', headers={'User-Agent': 'Mozilla/5.0 (dp-ballot-closeout)'})
    with urllib.request.urlopen(req, timeout=90) as r:  # Cloudflare answers 403 to Python's default User-Agent
        return json.load(r)

def api_results(slug): return api_get(slug).get('results')

def api_ballot(slug):
    """The public page's own view of the ballot (status, closesAt, publishedAt), or None if the site did not answer."""
    try: return api_get(slug).get('ballot') or None
    except Exception as e: log(slug, 'public api check failed', e); return None

def summary(res):
    lines = []
    qr = res.get('quorum')
    if qr:
        lines.append(f"Quorum {'met' if qr.get('met') else 'NOT met'}: {res.get('voters')} voted, {qr.get('required')} needed"
                     + ('' if qr.get('met') else ' -> every question carries on to the next week') + '.')
    for q in res.get('questions', []):
        opts = ', '.join(f"{o['label']} {o['votes']}" for o in q.get('options', []))
        lines.append(f"{q.get('n')}. {opts}" + (f", abstain {q['abstain']}" if q.get('abstain') else ''))
    return '\n'.join(lines)

def verify(slug, tries=None):
    """The public API's totals, once it shows the ballot as published (ballot.publishedAt set and results present);
    retried, since the site can lag the store by a few seconds after a publish. None until then."""
    tries = VERIFY_TRIES if tries is None else tries
    for i in range(tries):
        try:
            d = api_get(slug)
            res, pub = d.get('results'), d.get('ballot') or {}
            if res and pub.get('publishedAt'): return res
        except Exception as e: log(slug, 'api check failed', e)
        if i < tries - 1: SLEEP(VERIFY_WAIT)
    return None

def pacific(close):
    """Pacific time with the right offset for the date (PST/PDT)."""
    try:
        from zoneinfo import ZoneInfo
        return close.astimezone(ZoneInfo('America/Los_Angeles')).strftime('%a %b %-d, %-I:%M %p %Z')
    except Exception:  # noqa: BLE001
        return close.astimezone(dt.timezone(dt.timedelta(hours=-8))).strftime('%a %b %-d, %-I:%M %p PST')

def send_results(slug, close, res, late=False):
    page = f'{SITE}/events/{slug}'
    text = (f"The {slug} ballot closed {pacific(close)} and its results are now published on {page}#vote\n\n"
            f"{res.get('voters')} voters.\n\n{summary(res)}\n\n"
            "The session page moves to Decision recorded by itself. The Mac task fills the deck placeholders on its next hourly run.")
    if late: text += "\n\n(Sent late: the publish went through, but the first check of the public page ran before the totals showed.)"
    return notify(f'DP ballot results published: {slug}', text)

NOT_PUBLISHED = 'not-published'  # one alert per ballot, whatever the cause; the watchdog uses the same kind

def not_published(state, slug, close, problem):
    log(slug, 'problem:', problem)
    return alert(state, slug, NOT_PUBLISHED, f'DP ballot NOT published: {slug}',
                 f'The {slug} ballot closed {pacific(close)} but its results are not published: {problem}.\n\n'
                 f'The close-out job on box #2 keeps retrying every 5 minutes (log: ~/handoff/dp-ballot-closeout/job.log).\n'
                 f'Publish by hand on box #1: {ADMIN} publish --store govhub --slug {slug} --prod\n{SITE}/events/{slug}')

def pinned_close(state, slug, seen, opened):
    """The close this job holds the ballot to: the first one seen once the ballot had opened (until then the window
    may still change). A different one later is alerted, not followed."""
    pins = state.setdefault('_close', {})
    if seen is None: return t(pins[slug]) if slug in pins else None
    if slug not in pins:
        if not opened: return seen
        pins[slug] = iso(seen)
        return seen
    pinned = t(pins[slug])
    if seen != pinned:
        alert(state, slug, f'close-moved:{iso(seen)}', f'DP ballot close moved: {slug}',
              f'The {slug} ballot was set to close {pacific(pinned)}, but it now shows {pacific(seen)}.\n'
              'The close must not move (rule of 14 Dec 2026). This job still treats the ballot as closing at the first '
              'time; if Gov Hub keeps the ballot open past it, publishing fails and you will get that alert too.')
    return pinned

def apply_settings(slug, force=False):
    """Apply the process-setting decisions of a published ballot (see the module doc). Never raises: every failure
    after the script has been found is emailed to the owner."""
    try:
        done = load(SETTINGS_STATE)
    except ValueError:
        done = {}
    if slug in done and not force:
        return log(slug, 'process settings: already recorded', done[slug].get('status'), '- not run again')
    fetch = subprocess.run(['git', '-C', DP_REPO, 'fetch', '-q', 'origin', 'staging'], capture_output=True, text=True, timeout=180)
    show = subprocess.run(['git', '-C', DP_REPO, 'show', f'origin/staging:{SETTINGS_SCRIPT}'], capture_output=True, text=True, timeout=60)
    if fetch.returncode:  # cannot tell whether the script is there: say so rather than skip quietly
        log(slug, 'process settings: git fetch failed', fetch.stderr.strip()[-200:])
        if not DRY:
            notify(f'Process settings NOT applied for {slug}',
                   f'The {slug} ballot was published, but box #2 could not fetch staging to apply its process settings:\n'
                   f'{fetch.stderr.strip()[-500:]}\n\nRetry on box #2: python3 ~/handoff/dp-ballot-closeout/closeout.py --apply-settings-only {slug}')
        return
    if show.returncode or not show.stdout.strip():
        return log(slug, 'process settings: script not on staging yet')
    env = dict(os.environ, DP_REPO=DP_REPO, DP_SITE_URL=SITE,
               PATH='/home/ubuntu/bin:/usr/local/bin:/usr/bin:/bin:' + os.environ.get('PATH', ''))
    shown = (f'cd {DP_REPO} && git show origin/staging:{SETTINGS_SCRIPT} | DP_REPO={DP_REPO} PATH=/home/ubuntu/bin:$PATH '
             f'DP_SITE_URL={SITE} timeout {SETTINGS_TIMEOUT}s bash -s {shlex.quote(slug)}')
    if DRY:
        return log(slug, 'dry-run: process settings would run:', shown)
    log(slug, 'process settings: running', SETTINGS_SCRIPT, 'from origin/staging')
    out = err = ''
    code = None
    try:
        r = subprocess.run(['bash', '-s', slug], input=show.stdout, capture_output=True, text=True,
                           timeout=SETTINGS_TIMEOUT, env=env, cwd=DP_REPO)
        out, err, code = r.stdout, r.stderr, r.returncode
    except subprocess.TimeoutExpired as e:
        out, err, code = _text(e.stdout), _text(e.stderr), 'timeout'
    except Exception as e:
        err, code = str(e), 'error'
    res = None
    lines = [l for l in out.strip().splitlines() if l.strip()]
    try:
        res = json.loads(lines[-1]) if lines else None
        if not isinstance(res, dict): res = None
    except ValueError:
        res = None
    status = res.get('status') if res else None
    changes = (res or {}).get('changes') or []
    pr = (res or {}).get('pr')
    tail = '\n'.join('\n'.join(x.rstrip() for x in (out, err) if x.strip()).splitlines()[-20:]) or '(no output)'
    def change_lines():
        return '\n'.join('- ' + (c.get('text') or json.dumps(c) if isinstance(c, dict) else str(c)) for c in changes)
    log(slug, 'process settings: exit', code, 'status', status, 'changes', len(changes), 'pr', pr)
    if status == 'unchanged' and not changes:
        pass  # nothing on this ballot decides a process setting: no email
    elif status == 'unchanged':
        notify(f'Process settings: nothing to change for {slug}',
               f'The {slug} ballot decided these process settings, and staging already has them, so no PR was needed:\n'
               f'{change_lines()}\n\nThey reach production with the next release.')
    elif status == 'merged' and code == 0:
        notify(f'Process settings changed by {slug}',
               f'The {slug} ballot changed these process settings:\n{change_lines()}\n\n'
               f'The change was merged into staging: {pr}\nIt reaches production with the next release.')
    else:
        why = (res or {}).get('error') or ('timed out after 20 minutes' if code == 'timeout'
                                          else f'exit {code}, no JSON result' if res is None else f'status {status}, exit {code}')
        notify(f'Process settings NOT applied for {slug}',
               f'The {slug} ballot was published, but its process-setting decisions were not applied: {why}.\n'
               + (f'Settings it should change:\n{change_lines()}\n' if changes else '')
               + (f'PR: {pr}\n' if pr else '')
               + f'\nLast 20 lines of output:\n{tail}\n\n'
               f'Retry by hand on box #2: python3 ~/handoff/dp-ballot-closeout/closeout.py --apply-settings-only {slug}\n'
               'Log: ~/handoff/dp-ballot-closeout/job.log')
    done[slug] = {'status': status or f'failed ({code})', 'at': dt.datetime.now(dt.timezone.utc).isoformat(), 'pr': pr}
    save(done, SETTINGS_STATE)

def settings_after_publish(slug):
    try:
        apply_settings(slug)
    except Exception as e:  # must not stop the close-out, and must not be silent
        log(slug, 'process settings: error', e)
        notify(f'Process settings NOT applied for {slug}',
               f'The {slug} ballot was published, but applying its process settings stopped with: {e}\n'
               f'Retry on box #2: python3 ~/handoff/dp-ballot-closeout/closeout.py --apply-settings-only {slug}')


def main(now=None):
    now = now or utcnow()
    state = load(STATE)
    done = state.setdefault('_published', {})  # slug -> publishedAt
    emailed = state.setdefault('_emailed', {})  # slug -> when the results email was sent: finished, never touched again
    try:
        for b in ballots():
            slug = b['slug']
            if slug in emailed: continue
            if slug not in done and b.get('closesAt') and t(b['closesAt']) < now - dt.timedelta(days=7): continue
            st = status(slug)
            pub = api_ballot(slug) if st is None else None
            # The registered close: Gov Hub's scheduled_closes_at when it gives one, else its closes_at, else the
            # public page's, else the definition's.
            seen_s = ((st and (st.get('scheduled_closes_at') or st.get('closes_at'))) or (pub and pub.get('closesAt'))
                      or b.get('closesAt'))
            opened = bool((st and st.get('status') not in (None, 'scheduled')) or (pub and pub.get('status') not in (None, 'scheduled')))
            close = pinned_close(state, slug, t(seen_s) if seen_s else None, opened)
            if close is None:  # a clock-driven ballot that has not opened: nothing to do yet
                continue
            published_at = done.get(slug) or (st and st.get('published_at')) or \
                (pub and pub.get('status') == 'published' and (pub.get('publishedAt') or 'yes'))
            late = now >= close + dt.timedelta(minutes=ALERT_MIN)
            if published_at:
                # Published (by this job or by hand) but the results email has not gone yet.
                done[slug] = published_at
                res = verify(slug, tries=2)
                if res and (DRY or send_results(slug, close, res, late=True)):
                    if not DRY: emailed[slug] = iso(now)
                    log(slug, 'published', published_at, '- dry-run: would send results email' if DRY else '- results email sent')
                    settings_after_publish(slug)
                    continue
                if res: log(slug, 'published', published_at, '- results email not sent; retrying next run'); continue
                if late: not_published(state, slug, close, f'published at {published_at} but the public page still shows no results')
                else: log(slug, 'published', published_at, '- totals not visible yet')
                continue
            if now < close + dt.timedelta(minutes=GRACE_MIN):
                log(slug, 'not yet: closes', iso(close), '| store:', st and st.get('status'))
                continue
            if st is None:
                why = ('neither the vote store (production Gov Hub) nor the public site answered' if pub is None
                       else 'the vote store (production Gov Hub) did not answer and the public page shows no published results')
                if late: not_published(state, slug, close, why)
                else: log(slug, why, '- retrying next run')
                continue
            log(slug, 'closed at', iso(close), 'with', st.get('voters'), 'voters: publishing')
            if DRY:
                log('dry-run: would publish', slug); continue
            code, out, err = box1(f'{ADMIN} publish --store govhub --slug {slug} --prod --by "Ballot close-out job" 2>&1', 180)
            log(slug, 'publish exit', code, out.strip().splitlines()[-1:])
            if code != 0:
                # A failed attempt is alerted on this run, not after a wait.
                not_published(state, slug, close, f'publishing failed (exit {code}): {(out or err).strip()[-300:]}')
                continue
            done[slug] = iso(now)  # published; finished only once the email below has gone
            res = verify(slug)
            if res and send_results(slug, close, res):
                emailed[slug] = iso(now)
                log(slug, 'published and results email sent')
                settings_after_publish(slug)
            else:
                log(slug, 'published_unverified: public totals not visible yet' if not res else 'results email not sent',
                    '- next run re-checks')
        state['_last_ok'] = iso(utcnow())
        state.setdefault('_alerted', {}).pop('_job', None)  # a full run: a later crash is alerted afresh
    finally:
        if not DRY: save(state)

def crashed(e):
    """The job's own crash: alerted once until a run finishes again (not every 5 minutes)."""
    try:
        state = load(STATE)
    except ValueError:
        state = {}
    if alert(state, '_job', 'crash', 'DP ballot close-out job failed',
             f'The close-out job on box #2 stopped with: {e}\nIt retries every 5 minutes; you will not get this again '
             'until it has finished a run.\nLog: ~/handoff/dp-ballot-closeout/job.log') and not DRY:
        save(state)

def load(path):
    if not os.path.exists(path): return {}
    with open(path) as f:
        return json.load(f)

def save(state, path=None):
    path = path or STATE
    tmp = path + '.tmp'
    with open(tmp, 'w') as f:
        json.dump(state, f, indent=1)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)  # atomic: the watchdog never reads a half-written file

def watchdog(now=None):
    """Own cron line, every 5 minutes. Alerts when the close-out has not finished a run for WATCHDOG_MIN minutes
    (stopped cron, hung ssh, crash loop), and when a ballot whose pinned close is ALERT_MIN past still has no results
    email. Reads state.json, writes only watchdog-state.json, takes no lock (so a hung run cannot silence it), and
    mails through Zoho (the relay as fallback)."""
    now = now or utcnow()
    try:
        state = load(STATE)
    except ValueError:
        state = {}
    mine = load(WATCHDOG_STATE)
    last = state.get('_last_ok')
    stale = last is None or now - t(last) > dt.timedelta(minutes=WATCHDOG_MIN)
    job_alerted = (state.get('_alerted') or {})
    if stale and job_alerted.get('_job'):
        pass  # the job already sent its own crash alert for this outage: one alert, not two
    elif stale:
        alert(mine, '_job', f'stale:{last}', 'DP ballot close-out job is not running',
              f"The ballot close-out job on box #2 has not finished a run since {last or 'ever'} "
              f'(it runs every 5 minutes). Ballots that close now will not be published.\n'
              'Log: ~/handoff/dp-ballot-closeout/job.log')
    else:
        mine.get('_alerted', {}).pop('_job', None)  # running again: a later stop is alerted afresh
    emailed = state.get('_emailed', {})
    for slug, c in (state.get('_close') or {}).items():
        close = t(c)
        if NOT_PUBLISHED in (job_alerted.get(slug) or []): continue  # the job already alerted this ballot
        if slug in emailed or not (close + dt.timedelta(minutes=ALERT_MIN) <= now < close + dt.timedelta(days=7)): continue
        alert(mine, slug, NOT_PUBLISHED, f'DP ballot NOT published: {slug}',
              f'The {slug} ballot closed {pacific(close)} and no results email has gone out yet (watchdog).\n'
              f'Log: ~/handoff/dp-ballot-closeout/job.log\n{SITE}/events/{slug}')
    if not DRY: save(mine, WATCHDOG_STATE)

if __name__ == '__main__':
    if '--apply-settings-only' in sys.argv:
        i = sys.argv.index('--apply-settings-only')
        if i + 1 >= len(sys.argv) or sys.argv[i + 1].startswith('--'):
            sys.exit('usage: closeout.py --apply-settings-only <slug> [--dry-run]')
        apply_settings(sys.argv[i + 1], force=True)
        sys.exit(0)
    if '--watchdog' in sys.argv:
        watchdog(); sys.exit(0)
    try: main()
    except Exception as e:
        log('error:', e)
        crashed(e)
        sys.exit(1)
