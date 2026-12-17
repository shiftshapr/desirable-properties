import json, os, sys, tempfile, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
import session_intros as si  # noqa: E402

REPO = os.path.dirname(os.path.dirname(ROOT))
TRANSCRIPT = json.load(open(os.path.join(REPO, 'challenge-site/src/data/listening-2026-12-07-transcript.json')))
TURNS = TRANSCRIPT['turns']
SEED = json.load(open(os.path.join(REPO, 'challenge-site/src/data/introductions.json')))['entries']
S = 'listening-2026-12-07'

VTT = """WEBVTT

1
00:06:40.000 --> 00:06:45.000
Gustavo Avina Cerecer: Thank you very much. I think that it's by ISOC,

2
00:06:45.100 --> 00:06:50.000
Gustavo Avina Cerecer: Internet Society. And I'm doing some web pages.

3
00:07:44.000 --> 00:07:50.000
Leandra Preston: I am a professor of gender studies.
"""


class Transcript(unittest.TestCase):
    def test_vtt_cues_merge_into_turns(self):
        turns = si.parse_vtt(VTT)
        self.assertEqual([(t['t'], t['speaker']) for t in turns], [(400, 'Gustavo Avina Cerecer'), (464, 'Leandra Preston')])
        self.assertIn("it's by ISOC, Internet Society", turns[0]['text'])


class Checks(unittest.TestCase):
    def test_a_sourced_new_introduction_is_posted_at_its_turn(self):
        item = {'kind': 'add', 'speaker': 'Leandra Preston', 't': 1, 'intro': 'Leandra teaches gender studies.',
                'quotes': ['I am a professor of gender studies']}
        posts, rejected = si.check_items([item], TURNS, [], S)
        self.assertEqual(rejected, [])
        self.assertEqual(posts[0]['entry']['slug'], 'leandra-preston')
        self.assertEqual(posts[0]['entry']['t'], 464)

    def test_invented_or_borrowed_words_are_dropped(self):
        invented = {'kind': 'add', 'speaker': 'Gustavo Avina Cerecer', 'intro': 'Runs a lab.', 'quotes': ['I run a robotics lab in Berlin']}
        borrowed = {'kind': 'add', 'speaker': 'Gustavo Avina Cerecer', 'intro': 'x', 'quotes': ['I am a professor of gender studies']}
        posts, rejected = si.check_items([invented, borrowed], TURNS, [], S)
        self.assertEqual(posts, [])
        self.assertEqual(len(rejected), 2)

    def test_host_agent_unknown_speakers_and_contact_details_are_dropped(self):
        items = [
            {'kind': 'add', 'speaker': 'Daveed Benjamin', 'intro': 'Host.', 'quotes': ['Please pick the next person']},
            {'kind': 'add', 'speaker': 'Nobody Here', 'intro': 'x', 'quotes': ['words words words words']},
            {'kind': 'add', 'speaker': 'Leandra Preston', 'intro': 'Mail leandra@example.edu.', 'quotes': ['I am a professor of gender studies']},
        ]
        posts, rejected = si.check_items(items, TURNS, [], S)
        self.assertEqual(posts, [])
        self.assertEqual([r['why'] for r in rejected], ['host or agent', 'speaker not in transcript', 'contact details'])

    def test_someone_already_on_the_page_becomes_an_update(self):
        item = {'kind': 'add', 'speaker': 'Leandra Preston', 'intro': 'Hopes to start a class.',
                'quotes': ['I hope to get more students on board']}
        posts, _ = si.check_items([item], TURNS, SEED, 'listening-2026-12-14')
        self.assertEqual(posts[0]['action'], 'update')
        self.assertEqual(posts[0]['slug'], 'leandra-preston')
        self.assertEqual(posts[0]['update']['session'], 'listening-2026-12-14')

    def test_em_dashes_are_replaced(self):
        item = {'kind': 'add', 'speaker': 'Leandra Preston', 'intro': 'Leandra — a professor.', 'quotes': ['I am a professor of gender studies']}
        posts, _ = si.check_items([item], TURNS, [], S)
        self.assertNotIn('—', posts[0]['entry']['intro'])

    def test_prompt_holds_the_rules_and_the_existing_people(self):
        p = si.build_prompt(TURNS, SEED)
        self.assertIn('ONLY what the person said', p)
        self.assertIn('leandra-preston: Leandra Preston', p)
        self.assertIn('[464] Leandra Preston:', p)
        self.assertIn('[6043]', p, 'the whole meeting: late joiners introduce themselves later')

    def test_dry_run_with_a_saved_answer_writes_a_report(self):
        state = tempfile.mkdtemp()
        os.environ['DP_INTROS_STATE'] = state
        si.STATE = state
        answer = os.path.join(state, 'answer.json')
        json.dump({'items': [{'kind': 'add', 'speaker': 'Leandra Preston', 'intro': 'x y.', 'quotes': ['I am a professor of gender studies']}]}, open(answer, 'w'))
        tj = os.path.join(REPO, 'challenge-site/src/data/listening-2026-12-07-transcript.json')
        si.http = lambda method, url, body=None, secret=None: (200, {'entries': []})
        self.assertEqual(si.main(['--date', '2026-12-07', '--dry-run', '--transcript-json', tj, '--model-output', answer]), 0)
        report = json.load(open(os.path.join(state, 'out', '2026-12-07-dry.json')))
        self.assertEqual([p['action'] for p in report['posts']], ['attendance', 'add'])

    def test_confirm_address_only_for_one_clear_match(self):
        parts = [{'name': 'Leandra Preston', 'email': 'L@Example.edu'}, {'name': 'Joel Okomoli', 'email': 'a@x.org'},
                 {'name': 'Joel Okomoli', 'email': 'b@x.org'}, {'name': 'Stefan Berres', 'email': 'nope'}]
        posts = si.contact_posts(parts, SEED)
        self.assertEqual(posts, [{'action': 'contact', 'slug': 'leandra-preston', 'email': 'l@example.edu', 'source': 'zoom participants'}])

    def test_newcomer_notes_need_the_speakers_own_words(self):
        good = {'group': 'asked', 'speaker': 'Leandra Preston', 't': 1, 'text': 'x.', 'quote': 'I hope to get more students on board'}
        borrowed = {'group': 'now', 'speaker': 'Gustavo Avina Cerecer', 't': 1, 'text': 'x.', 'quote': 'I hope to get more students on board'}
        agent = {'group': 'now', 'speaker': 'Deepi (the session agent)', 't': 1, 'text': 'x.', 'quote': 'anything at all here'}
        posts, rejected = si.check_newcomer_notes([good, borrowed, agent], TURNS, [], S)
        self.assertEqual(len(posts), 1)
        self.assertEqual(posts[0]['note']['t'], 464, 'snapped to her turn')
        self.assertEqual(len(rejected), 2)
        again, _ = si.check_newcomer_notes([good], TURNS, [posts[0]['note']], S)
        self.assertEqual(again, [], 'a note already stored is not posted twice')

    def test_newcomer_prompt_lists_what_is_there(self):
        p = si.build_newcomer_prompt(TURNS, [{'session': S, 'speaker': 'Ann', 'text': 'Read the charter.'}])
        self.assertIn('Ann: Read the charter.', p)
        self.assertIn('Use ONLY what the speaker said', p)

    def test_attendance_is_who_spoke_without_deepi_or_unnamed(self):
        p = si.attendance_post(TURNS + [{'t': 1, 'speaker': 'Speaker unclear', 'text': 'x'}, {'t': 2, 'speaker': '', 'text': 'y'}], S)
        self.assertEqual(p['action'], 'attendance')
        self.assertEqual(p['session'], S)
        self.assertIn('Gustavo Avina Cerecer', p['names'])
        self.assertIn('Daveed Benjamin', p['names'])
        self.assertFalse(any(n.lower().startswith(('deepi', 'speaker unclear')) for n in p['names']))
        self.assertEqual(p['names'], sorted(set(p['names'])))
        self.assertIsNone(si.attendance_post([{'t': 0, 'speaker': 'Deepi', 'text': 'hi'}], S))

    def test_zoom_names_are_cleaned_and_sessions_picked(self):
        import datetime as dt
        import zoom_attendance as za
        self.assertEqual(za.clean_names(['Rick Botelho', 'rick botelho', 'iPhone', 'Deepi', "Ann's iPhone", 'Leandra Preston (she/her)', '+1 415 555 0100', 'a@b.co']),
                         ['Leandra Preston', 'Rick Botelho'])
        self.assertEqual(za.clean_names(['Michelle Thuo (Co-host)', 'Michelle Thuo', 'salwa', 'Salwa El Mais', 'Salwa Co-Host',
                                         "Nada's Notetaker (Otter.ai)", 'read.ai meeting notes', 'DP notes (Room 1)', 'Fireflies.ai Notetaker Chris']),
                         ['Michelle Thuo', 'Salwa El Mais'])
        monday = dt.datetime(2026, 12, 14, 18, 0, tzinfo=dt.timezone.utc)
        self.assertTrue(za.is_dp_session(monday, 90))
        self.assertFalse(za.is_dp_session(monday, 10))
        self.assertFalse(za.is_dp_session(monday + dt.timedelta(days=1), 90))

    def test_cron_window(self):
        from datetime import datetime
        self.assertIsNone(si.latest_monday(datetime(2026, 12, 14, 11, 0, tzinfo=si.PT)))
        self.assertEqual(str(si.latest_monday(datetime(2026, 12, 14, 13, 0, tzinfo=si.PT))), '2026-12-14')
        self.assertEqual(str(si.latest_monday(datetime(2026, 12, 15, 9, 0, tzinfo=si.PT))), '2026-12-14')
        self.assertIsNone(si.latest_monday(datetime(2026, 12, 16, 9, 0, tzinfo=si.PT)))


if __name__ == '__main__':
    unittest.main()
