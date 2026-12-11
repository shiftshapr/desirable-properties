import datetime as dt, json, os, subprocess, sys, tempfile, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import session_video as sv  # noqa: E402

UTC = dt.timezone.utc


class Dates(unittest.TestCase):
    def test_latest_session(self):
        # Monday 14 Dec 2026, 9 a.m. PT: meeting not over, so last week's
        self.assertEqual(sv.latest_session(dt.datetime(2026, 12, 14, 17, 0, tzinfo=UTC)), dt.date(2026, 12, 7))
        # Monday 14 Dec, 12 p.m. PT: today's
        self.assertEqual(sv.latest_session(dt.datetime(2026, 12, 14, 20, 0, tzinfo=UTC)), dt.date(2026, 12, 14))
        # Thursday 17 Dec: Monday 14th
        self.assertEqual(sv.latest_session(dt.datetime(2026, 12, 17, 20, 0, tzinfo=UTC)), dt.date(2026, 12, 14))

    def test_meta_uses_confirmed_subject_only(self):
        plan = {'rows': [{'date': '2026-12-14', 'subject': 'Bridges', 'status': 'confirmed'},
                         {'date': '2026-12-21', 'subject': 'Retro', 'status': 'proposed'}]}
        m = sv.video_meta(dt.date(2026, 12, 14), sv.subject_for(plan, dt.date(2026, 12, 14)))
        self.assertEqual(m['title'], 'DP Listening Session, 14 December 2026: Bridges')
        self.assertIn('/events/listening-2026-12-14', m['description'])
        self.assertIsNone(sv.subject_for(plan, dt.date(2026, 12, 21)))
        self.assertNotIn('—', m['description'])


class Title(unittest.TestCase):
    def test_long_title_cut_at_a_word(self):
        t = sv.fit_title('DP Listening Session, 7 December 2026: ' + 'preparing the world for superintelligence ' * 3)
        self.assertLessEqual(len(t), 100)
        self.assertTrue(t.endswith('\u2026'))
        self.assertFalse(t[:-1].endswith(' '))
        self.assertEqual(sv.fit_title('Short'), 'Short')


class Trim(unittest.TestCase):
    LOG = ('[silencedetect @ 0x1] silence_start: -0.02\n[silencedetect @ 0x1] silence_end: 300.5 | silence_duration: 300\n'
           '[silencedetect @ 0x1] silence_start: 1500\n[silencedetect @ 0x1] silence_end: 1530 | silence_duration: 30\n'
           '[silencedetect @ 0x1] silence_start: 5000.0\n')

    def test_parses_open_tail(self):
        self.assertEqual(sv.silences(self.LOG), [(0.0, 300.5), (1500.0, 1530.0), (5000.0, None)])

    def test_trims_both_ends_not_the_middle(self):
        self.assertEqual(sv.trim_points(sv.silences(self.LOG), 5400.0, 900), (298.5, 5002.0))

    def test_caps_trim(self):
        self.assertEqual(sv.trim_points([(0.0, 2000.0)], 5400.0, 900), (900, 5400.0))

    def test_never_cuts_to_nothing(self):
        self.assertEqual(sv.trim_points([(0.0, None)], 600.0, 900), (0.0, 600.0))


class CleanAndRun(unittest.TestCase):
    def test_clean_and_dry_run(self):
        home = tempfile.mkdtemp()
        src_dir = os.path.join(home, 'src', '2026-12-14')
        os.makedirs(src_dir)
        src = os.path.join(src_dir, 'zoom.mp4')
        # 30 s silence, 90 s tone, 30 s silence
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=320x240:d=150:r=10',
                        '-f', 'lavfi', '-i', "aevalsrc='if(between(t,30,120),0.3*sin(2*PI*440*t),0)':d=150",
                        '-shortest', '-c:v', 'libx264', '-c:a', 'aac', src], check=True)
        r = subprocess.run([sys.executable, os.path.join(os.path.dirname(HERE), 'session_video.py'), '--home', home,
                            '--source-dir', os.path.join(home, 'src'), '--date', '2026-12-14', '--dry-run',
                            '--site', 'http://127.0.0.1:9'], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        out = json.loads(r.stdout.strip().splitlines()[-1])
        self.assertTrue(out['dry_run'])
        self.assertAlmostEqual(out['clean']['start'], 28.0, delta=1.5)
        self.assertAlmostEqual(out['clean']['end'], 122.0, delta=1.5)
        self.assertAlmostEqual(sv.duration_of(out['cleaned']), 94, delta=3)

    def test_waits_without_recording(self):
        home = tempfile.mkdtemp()
        r = subprocess.run([sys.executable, os.path.join(os.path.dirname(HERE), 'session_video.py'), '--home', home,
                            '--source-dir', os.path.join(home, 'none'), '--date', '2026-12-14',
                            '--now', '2026-12-16T00:00:00+00:00', '--notify-cmd', 'cat > ' + os.path.join(home, 'n')],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn('No recording found', open(os.path.join(home, 'n')).read())
        self.assertIn('missing_alerted', json.load(open(os.path.join(home, 'state', '2026-12-14.json'))))


if __name__ == '__main__':
    unittest.main()
