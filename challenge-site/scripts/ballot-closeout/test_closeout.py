"""Tests for closeout.py: python3 -m unittest discover -s challenge-site/scripts/ballot-closeout -p 'test_*.py'

Nothing here reaches box #1, Zoho or the site: every outside call is replaced."""
import datetime as dt
import importlib.util
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
T0 = dt.datetime(2026, 12, 14, 4, 40, tzinfo=dt.timezone.utc)  # Sun 13 Dec, 8:40 PM PT
SLUG = 'listening-2026-12-07'


def minutes(n): return T0 + dt.timedelta(minutes=n)


def z(d): return d.strftime('%Y-%m-%dT%H:%M:%SZ')


class Harness(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        os.environ['CLOSEOUT_HOME'] = self.tmp.name
        spec = importlib.util.spec_from_file_location('closeout_under_test', os.path.join(HERE, 'closeout.py'))
        self.m = importlib.util.module_from_spec(spec)
        sys.argv = ['closeout.py']
        spec.loader.exec_module(self.m)
        m = self.m
        self.mail = []          # (subject, text) actually delivered
        self.zoho_ok = True
        self.relay_ok = True
        self.store = {'status': 'open', 'closes_at': z(T0), 'voters': 26}
        self.public = None
        self.publish_exit = 0
        self.results = {'voters': 26, 'questions': []}
        self.published = False
        self.listed = [{'slug': SLUG, 'closesAt': z(T0), 'title': 'Dec 7'}]

        def zoho(subject, text, cfg=None):
            if self.zoho_ok: self.mail.append(('zoho', subject, text))
            return self.zoho_ok, 'test'

        def relay(subject, text):
            if self.relay_ok: self.mail.append(('relay', subject, text))
            return self.relay_ok, 'test'

        def box1(cmd, timeout=120):
            if ' publish ' in cmd:
                if self.publish_exit == 0: self.published = True
                return self.publish_exit, 'publish output', ''
            raise AssertionError('unexpected box1 call ' + cmd)

        m.zoho_send = zoho
        m.relay_send = relay
        m.box1 = box1
        m.ballots = lambda: self.listed
        m.status = lambda slug: (dict(self.store, status='published', published_at=z(T0)) if self.published
                                 else (dict(self.store) if self.store else None))
        m.api_ballot = lambda slug: self.public
        m.verify = lambda slug, tries=None: self.results if self.published else None
        m.settings_after_publish = lambda slug: None
        m.SLEEP = lambda s: None

    def tearDown(self):
        self.tmp.cleanup()
        os.environ.pop('CLOSEOUT_HOME', None)

    def state(self):
        return self.m.load(self.m.STATE)

    def _write(self, path, text):
        with open(path, 'w') as f: f.write(text)

    def _read(self, path):
        with open(path) as f: return f.read()

    def subjects(self):
        return [s for _, s, _ in self.mail]


class Publishing(Harness):
    def test_publishes_after_grace_and_sends_results(self):
        self.m.main(now=minutes(2))
        self.assertFalse(self.published)
        self.m.main(now=minutes(6))
        self.assertTrue(self.published)
        self.assertEqual(self.subjects(), [f'DP ballot results published: {SLUG}'])
        self.assertIn(SLUG, self.state()['_emailed'])

    def test_failed_publish_alerts_on_the_same_run_well_inside_15_minutes(self):
        self.publish_exit = 1
        self.m.main(now=minutes(6))
        self.assertEqual(self.subjects(), [f'DP ballot NOT published: {SLUG}'])
        self.assertIn('publishing failed (exit 1)', self.mail[0][2])
        # Retried every run, alerted once.
        self.m.main(now=minutes(11))
        self.m.main(now=minutes(16))
        self.assertEqual(len(self.mail), 1)

    def test_store_down_alerts_at_ten_minutes(self):
        self.store = None
        self.m.main(now=minutes(6))
        self.assertEqual(self.mail, [])
        self.m.main(now=minutes(11))
        self.assertEqual(self.subjects(), [f'DP ballot NOT published: {SLUG}'])

    def test_crash_in_listing_leaves_last_ok_alone(self):
        self.m.main(now=minutes(-30))
        first = self.state()['_last_ok']

        def boom(): raise RuntimeError('ssh refused')
        self.m.ballots = boom
        with self.assertRaises(RuntimeError):
            self.m.main(now=minutes(-25))
        self.assertEqual(self.state()['_last_ok'], first)


class FixedClose(Harness):
    def test_moved_close_is_alerted_and_not_followed(self):
        self.m.main(now=minutes(-60))  # open: the close is pinned at T0
        self.store['closes_at'] = z(T0 + dt.timedelta(hours=9))  # the 7 Dec extension
        self.m.main(now=minutes(-30))
        self.assertEqual(self.subjects(), [f'DP ballot close moved: {SLUG}'])
        self.m.main(now=minutes(6))  # publishes at the pinned close, not nine hours later
        self.assertTrue(self.published)
        self.assertEqual(self.state()['_close'][SLUG], z(T0))

    def test_window_changes_before_opening_are_not_pinned(self):
        self.store['status'] = 'scheduled'
        self.store['closes_at'] = z(T0 - dt.timedelta(hours=1))
        self.m.main(now=minutes(-600))
        self.store['closes_at'] = z(T0)
        self.store['status'] = 'open'
        self.m.main(now=minutes(-60))
        self.assertEqual(self.mail, [])
        self.assertEqual(self.state()['_close'][SLUG], z(T0))


class Delivery(Harness):
    def test_relay_used_when_zoho_fails(self):
        self.zoho_ok = False
        self.publish_exit = 1
        self.m.main(now=minutes(6))
        self.assertEqual([k for k, _, _ in self.mail], ['relay'])

    def test_undelivered_alert_is_retried(self):
        self.zoho_ok = self.relay_ok = False
        self.publish_exit = 1
        self.m.main(now=minutes(6))
        self.assertEqual(self.mail, [])
        self.zoho_ok = True
        self.m.main(now=minutes(11))
        self.assertEqual(self.subjects(), [f'DP ballot NOT published: {SLUG}'])

    def test_zoho_send_needs_config_and_never_sends_without_it(self):
        spec = importlib.util.spec_from_file_location('closeout_raw', os.path.join(HERE, 'closeout.py'))
        raw = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(raw)
        calls = []
        raw._post = lambda *a, **k: calls.append(a) or {}
        ok, detail = raw.zoho_send('s', 't', cfg={})
        self.assertFalse(ok)
        self.assertIn('DP_ALERT_TO', detail)
        self.assertEqual(calls, [])

    def test_zoho_send_requests(self):
        spec = importlib.util.spec_from_file_location('closeout_raw2', os.path.join(HERE, 'closeout.py'))
        raw = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(raw)
        zenv = os.path.join(self.tmp.name, 'zoho.env')
        self._write(zenv, 'ZOHO_ACCOUNTS=https://accounts.example\nZOHO_API=https://mail.example/api\n'
                              'ZOHO_ACCOUNT_ID=42\nZOHO_CLIENT_ID=c\nZOHO_CLIENT_SECRET=s\nZOHO_REFRESH_TOKEN=r\n')
        calls = []

        def post(url, data, headers, timeout=30):
            calls.append((url, data, headers))
            return {'access_token': 'tok'} if 'oauth' in url else {'status': {'code': 200}}
        raw._post = post
        ok, _ = raw.zoho_send('Subj', 'Body', cfg={'DP_ALERT_TO': 'owner@example.org', 'DP_ALERT_FROM': 'jobs@example.org',
                                                   'DP_ZOHO_ENV': zenv})
        self.assertTrue(ok)
        self.assertEqual(calls[0][0], 'https://accounts.example/oauth/v2/token')
        self.assertEqual(calls[1][0], 'https://mail.example/api/accounts/42/messages')
        body = json.loads(calls[1][1])
        self.assertEqual((body['toAddress'], body['fromAddress'], body['subject']), ('owner@example.org', 'jobs@example.org', 'Subj'))
        self.assertEqual(calls[1][2]['Authorization'], 'Zoho-oauthtoken tok')


class Watchdog(Harness):
    def test_stale_job_alerts_once_and_rearms(self):
        self.m.main(now=minutes(-120))  # last_ok is the real clock: pin it
        st = self.state(); st['_last_ok'] = z(minutes(-120)); self.m.save(st)
        self.m.watchdog(now=minutes(-100))
        self.assertEqual(self.subjects(), ['DP ballot close-out job is not running'])
        self.m.watchdog(now=minutes(-95))
        self.assertEqual(len(self.mail), 1)
        st = self.state(); st['_last_ok'] = z(minutes(-94)); self.m.save(st)
        self.m.watchdog(now=minutes(-90))  # running again
        st = self.state(); st['_last_ok'] = z(minutes(-90)); self.m.save(st)
        self.m.watchdog(now=minutes(-70))  # stopped again: a new alert
        self.assertEqual(len(self.mail), 2)

    def test_watchdog_catches_an_unpublished_ballot(self):
        self.m.main(now=minutes(-60))  # pins the close
        st = self.state(); st['_last_ok'] = z(minutes(10)); self.m.save(st)
        self.m.watchdog(now=minutes(5))
        self.assertEqual(self.mail, [])
        self.m.watchdog(now=minutes(11))
        self.assertEqual(self.subjects(), [f'DP ballot NOT published: {SLUG}'])

    def test_watchdog_never_writes_the_job_state(self):
        self.m.main(now=minutes(-60))
        before = self._read(self.m.STATE)
        self.m.watchdog(now=minutes(60))
        self.assertEqual(self._read(self.m.STATE), before)


class OneAlert(Harness):
    def test_failed_publish_then_watchdog_sends_one_alert(self):
        self.publish_exit = 1
        self.m.main(now=minutes(6))
        st = self.state(); st['_last_ok'] = z(minutes(11)); self.m.save(st)
        self.m.watchdog(now=minutes(11))
        self.m.main(now=minutes(11))
        self.store = None  # later the store also goes down: still the same ballot, no second alert
        self.m.main(now=minutes(16))
        self.assertEqual(self.subjects(), [f'DP ballot NOT published: {SLUG}'])

    def test_crash_alerted_once_until_a_run_finishes(self):
        self.m.main(now=minutes(-120))
        for _ in range(3):
            self.m.crashed(RuntimeError('ssh refused'))
        self.assertEqual(self.subjects(), ['DP ballot close-out job failed'])
        st = self.state(); st['_last_ok'] = z(minutes(-120)); self.m.save(st)
        self.m.watchdog(now=minutes(-100))  # stale, but the crash alert already covers this outage
        self.assertEqual(len(self.mail), 1)
        self.m.main(now=minutes(-90))  # a full run re-arms
        self.m.crashed(RuntimeError('again'))
        self.assertEqual(len(self.mail), 2)


class Verify(Harness):
    def test_needs_published_at_on_the_public_api(self):
        spec = importlib.util.spec_from_file_location('closeout_raw3', os.path.join(HERE, 'closeout.py'))
        raw = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(raw)
        raw.SLEEP = lambda s: None
        raw.api_get = lambda slug: {'ballot': {'status': 'closed', 'publishedAt': None}, 'results': {'voters': 3}}
        self.assertIsNone(raw.verify(SLUG, tries=2))
        raw.api_get = lambda slug: {'ballot': {'status': 'published', 'publishedAt': z(T0)}, 'results': {'voters': 3}}
        self.assertEqual(raw.verify(SLUG, tries=1), {'voters': 3})


if __name__ == '__main__':
    unittest.main()
