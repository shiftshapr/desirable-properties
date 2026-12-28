import contextlib, copy, datetime as dt, io, json, os, sys, tempfile, unittest
from unittest import mock
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.dirname(HERE), HERE]
import deck_results as d, fake_google as g, upload_deck, weekly_deck as w  # noqa: E402

MON, PREV = dt.date(2026, 12, 28), dt.date(2026, 12, 21)
SUN_NIGHT, MON_LATE = '2026-12-28T04:17:00+00:00', '2026-12-28T15:02:00+00:00'  # 8:17 p.m. and 7:02 a.m. PT
Q1 = 'Should we share our weekly cycle, so members can bring it to other communities?'
Q2 = 'Should we set goals for the weekly cycle and check them at each retrospective?'
CHOICE = 'Which day should the reading group meet from now on?'


def yes_no(n, question, yes, no, abstain=0, result='passed', below=False):
    out = {'result': result, 'yes': yes, 'no': no}
    return {'key': f'q{n}', 'n': n, 'question': question, 'kind': 'yes_no', 'ballots': yes + no + abstain, 'abstain': abstain,
            'options': [], 'outcome': {'result': 'below_quorum', 'counted': out} if below else out}


def results(*qs, voters=25, met=True):
    return {'slug': 'listening-2026-12-21', 'voters': voters, 'questions': list(qs),
            'quorum': {'required': 19, 'votingBody': 76, 'met': met}}


GOOD = results(yes_no(1, Q1, 20, 3, 2), yes_no(2, Q2, 10, 9, result='open_for_review'))


def deck():
    """Made up, in the shape of a real Monday deck: a results slide among others, one with its own placeholder."""
    return [
        g.slide('p1', g.shape('p1_t', 'Year in retrospect')),
        g.slide('p2', g.shape('p2_t', 'Results of the Dec 21 ballot'),
                g.shape('p2_q1', f'Q1. {Q1}'), g.shape('p2_r1', ('Q1 result: ', 'plain'), ('[PLACEHOLDER]', 'gold')),
                g.shape('p2_q2', f'Q2. {Q2}'), g.shape('p2_r2', 'Q2 result: [PLACEHOLDER]'),
                g.shape('p2_n', 'Turnout: [PLACEHOLDER]. Quorum is 19 of 76.')),
        g.slide('p3', g.shape('p3_t', 'Next reading: [PLACEHOLDER: reading] \U0001F4D6'), {'objectId': 'p3_pic', 'image': {}}),
    ]


class Words(unittest.TestCase):
    def test_outcomes(self):
        self.assertEqual(d.result_text(yes_no(1, Q1, 20, 3)), 'Passed, 20 Yes, 3 No')
        self.assertEqual(d.result_text(yes_no(1, Q1, 20, 3, 2)), 'Passed, 20 Yes, 3 No, 2 abstain')
        self.assertEqual(d.result_text(yes_no(1, Q1, 3, 20, result='not_passed')), 'Did not pass, 3 Yes, 20 No')
        self.assertEqual(d.result_text(yes_no(1, Q1, 9, 1, below=True)), 'Below quorum, carries on to next week (9 Yes, 1 No)')
        opts = [{'key': 'a', 'label': 'Monday', 'votes': 4}, {'key': 'b', 'label': 'Friday', 'votes': 9}]
        q = {'n': 1, 'question': CHOICE, 'abstain': 0, 'options': opts, 'outcome': {'result': 'winner', 'option': 'b', 'label': 'Friday'}}
        self.assertEqual(d.result_text(q), 'Friday (Friday 9, Monday 4)')
        q['outcome'] = {'result': 'tie', 'options': ['a', 'b'], 'labels': ['Monday', 'Friday']}
        self.assertTrue(d.result_text(q).startswith('Tie: Monday and Friday ('))
        q['outcome'] = {'result': 'approval', 'answered': 13, 'options': [
            {'key': 'a', 'label': 'Monday', 'votes': 4, 'result': 'not_passed'}, {'key': 'b', 'label': 'Friday', 'votes': 9, 'result': 'passed'}]}
        self.assertEqual(d.result_text(q), 'Passed: Friday 9; Did not pass: Monday 4 (of 13 answers)')
        self.assertEqual(d.result_text({'abstain': 0, 'outcome': {'result': 'no_votes'}}), 'No votes')
        self.assertEqual(d.turnout_text(GOOD), '25 people voted, quorum met')
        self.assertEqual(d.turnout_text(results(voters=1, met=False)), '1 person voted, quorum not met')

    def test_real_published_ballots_all_have_words(self):
        folder = os.path.join(HERE, '../../../challenge-site/src/data/sessions')
        n = 0
        for name in sorted(os.listdir(folder)):
            if name.endswith('-results.json'):
                r = json.load(open(os.path.join(folder, name)))['results']
                for q in r['questions']:
                    text = d.result_text(q)
                    self.assertTrue(text)
                    self.assertNotIn('\u2014', text)
                    n += 1
        self.assertGreater(n, 30)


class WhichDeck(unittest.TestCase):
    def test_titles(self):
        for ok in ('DP Listening Session Dec 28', 'DP Listening Session Dec 28 (draft)', 'DP Listening Session Dec 28 (draft) (rebuilt x)'):
            self.assertTrue(d.is_deck_for(ok, MON), ok)
        for no in ('DP Listening Session Dec 28 (old)', 'DP Listening Session Dec 2 (draft)', 'Copy of DP Listening Session Dec 28', None):
            self.assertFalse(d.is_deck_for(no, MON), no)
        self.assertFalse(d.is_deck_for('DP Listening Session Dec 28', dt.date(2026, 12, 2)))
        self.assertFalse(d.is_deck_for('DP Listening Session Jan 4', dt.date(2028, 1, 4), '2026-12-28T20:00:00Z'))

    def test_link(self):
        fid = 'A' * 44
        self.assertEqual(d.deck_id(f'https://docs.google.com/presentation/d/{fid}/edit?usp=x#slide=1'), fid)
        self.assertEqual(d.deck_id(fid), fid)
        with self.assertRaises(ValueError):
            d.deck_id('the blue one')


class Fill(unittest.TestCase):
    def setUp(self):
        self.g = g.Google()
        self.g.add('deck', 'DP Listening Session Dec 28 (draft)', deck())
        self.s = g.Session(self.g, 'service', everything=True)

    def test_fills_only_the_waiting_lines_and_a_second_run_changes_nothing(self):
        before = g.texts(self.g, 'deck')
        out = d.fill(self.s, 'deck', GOOD, PREV)
        after = g.texts(self.g, 'deck')
        self.assertEqual({k: v for k, v in after.items() if v != before[k]}, {
            'p2_r1': 'Q1 result: Passed, 20 Yes, 3 No, 2 abstain',
            'p2_r2': 'Q2 result: Kept open for review, 10 Yes, 9 No',
            'p2_n': 'Turnout: 25 people voted, quorum met. Quorum is 19 of 76.'})
        self.assertEqual((len(out['filled']), out['left']), (3, []))
        styles = {st for c, st in self.g.find_body('deck', 'p2_r1', None)['chars'][len('Q1 result: '):-1]}
        self.assertEqual(styles, {'gold'})
        snapshot = copy.deepcopy(self.g.decks)
        self.assertEqual(d.fill(self.s, 'deck', GOOD, PREV), {'filled': [], 'missing': [], 'left': []})
        self.assertEqual((self.g.decks, self.g.writes), (snapshot, ['deck']))

    def test_dry_run_writes_nothing(self):
        snapshot = copy.deepcopy(self.g.decks)
        self.assertEqual(len(d.fill(self.s, 'deck', GOOD, PREV, dry_run=True)['filled']), 3)
        self.assertEqual((self.g.decks, self.g.writes), (snapshot, []))

    def test_last_weeks_questions_never_get_this_weeks_results(self):
        self.g.decks['deck']['slides'] = [g.slide(
            'p', g.shape('t', 'Results of the Dec 14 ballot'), g.shape('q', 'Q1. Should we set up an orientation for new people?'),
            g.shape('r', 'Q1 result: [PLACEHOLDER]'), g.shape('r9', 'Q9 result: [PLACEHOLDER]'), g.shape('n', 'Turnout: [PLACEHOLDER]'))]
        out = d.fill(self.s, 'deck', GOOD, PREV)
        self.assertEqual((out['filled'], len(out['left']), self.g.writes), ([], 3, []))

    def test_new_title_over_an_old_question_is_left(self):
        self.g.decks['deck']['slides'][1]['pageElements'][1] = g.shape('p2_q1', 'Q1. Should we set up an orientation for new people?')
        out = d.fill(self.s, 'deck', GOOD, PREV)
        self.assertEqual([x.split(':')[0] for x in out['filled']], ['Q2', 'Turnout'])
        self.assertEqual(out['left'], ['slide 2: Q1 result: [PLACEHOLDER]'])

    def test_older_layouts_several_lines_tables_groups_and_emoji(self):
        cell = {'text': g.body(('Turnout: [PLACEHOLDER]', 'plain'))}
        self.g.decks['deck']['slides'] = [g.slide(
            'p', g.shape('t', 'Results of the 21 December ballot \U0001F5F3'),
            g.shape('all', f'\U0001F5F3 {Q1} Result: [PLACEHOLDER]\n2. {Q2}\nResult: [PLACEHOLDER]\nSomething else entirely? Result: [PLACEHOLDER]'),
            {'objectId': 'tab', 'table': {'tableRows': [{'tableCells': [{'text': g.body(('Voters', 'plain'))}, cell]}]}},
            {'objectId': 'grp', 'elementGroup': {'children': [g.shape('in', 'Q2 result: [PLACEHOLDER]')]}})]
        out = d.fill(self.s, 'deck', GOOD, PREV)
        after = g.texts(self.g, 'deck')
        self.assertEqual(after['all'], f'\U0001F5F3 {Q1} Result: Passed, 20 Yes, 3 No, 2 abstain\n2. {Q2}\n'
                         'Result: Kept open for review, 10 Yes, 9 No\nSomething else entirely? Result: [PLACEHOLDER]')
        self.assertEqual(after['tab.0.1'], 'Turnout: 25 people voted, quorum met')
        self.assertEqual(after['in'], 'Q2 result: Kept open for review, 10 Yes, 9 No')
        self.assertEqual(len(out['left']), 1)

    def copied(self, *shapes, title='Results of the Dec 21 ballot'):
        self.g.decks['deck']['slides'] = [g.slide('p', g.shape('t', title), *[g.shape(f's{i}', x) for i, x in enumerate(shapes)])]

    def test_a_deck_copied_from_last_week_gets_its_questions_and_results(self):
        rows = {
            'numbered': ['Q1. [PLACEHOLDER: question]', 'Q1 result: [PLACEHOLDER]', 'Q2. [PLACEHOLDER: question]', 'Q2 result: [PLACEHOLDER]'],
            'number on the result only': ['[PLACEHOLDER: question]', 'Q1 result: [PLACEHOLDER]', '[PLACEHOLDER: question]', 'Q2 result: [PLACEHOLDER]'],
            'no numbers': ['[PLACEHOLDER: question] Result: [PLACEHOLDER]', '[PLACEHOLDER: question]\nResult: [PLACEHOLDER]'],
        }
        r1, r2 = 'Passed, 20 Yes, 3 No, 2 abstain', 'Kept open for review, 10 Yes, 9 No'
        want = {
            'numbered': [f'Q1. {Q1}', f'Q1 result: {r1}', f'Q2. {Q2}', f'Q2 result: {r2}'],
            'number on the result only': [Q1, f'Q1 result: {r1}', Q2, f'Q2 result: {r2}'],
            'no numbers': [f'{Q1} Result: {r1}', f'{Q2}\nResult: {r2}'],
        }
        for name, shapes in rows.items():
            with self.subTest(name):
                self.copied(*shapes, 'Turnout: [PLACEHOLDER]', 'Next reading: [PLACEHOLDER: reading]')
                out = d.fill(self.s, 'deck', GOOD, PREV)
                after = g.texts(self.g, 'deck')
                self.assertEqual([after[f's{i}'] for i in range(len(shapes))], want[name])
                self.assertEqual((len(out['filled']), out['left'], out['missing']), (5, [], []))
                self.assertEqual(after[f's{len(shapes) + 1}'], 'Next reading: [PLACEHOLDER: reading]')
                n = len(self.g.writes)
                self.assertEqual(d.fill(self.s, 'deck', GOOD, PREV)['filled'], [])
                self.assertEqual(len(self.g.writes), n)

    def test_questions_only_go_on_the_slide_that_names_the_ballot(self):
        self.copied('Q1. [PLACEHOLDER: question]', 'Q1 result: [PLACEHOLDER]', title='Results of the Dec 14 ballot')
        out = d.fill(self.s, 'deck', GOOD, PREV)
        self.assertEqual((out['filled'], len(out['left']), self.g.writes), ([], 2, []))

    def test_more_or_fewer_questions_than_lines(self):
        self.copied('Q1. [PLACEHOLDER: question]', 'Q1 result: [PLACEHOLDER]')
        out = d.fill(self.s, 'deck', GOOD, PREV)
        self.assertEqual((len(out['filled']), out['missing']), (2, ['Q2: Kept open for review, 10 Yes, 9 No']))
        self.copied('Q1. [PLACEHOLDER: question]', 'Q1 result: [PLACEHOLDER]', 'Q2. [PLACEHOLDER: question]', 'Q2 result: [PLACEHOLDER]')
        out = d.fill(self.s, 'deck', results(GOOD['questions'][0]), PREV)
        self.assertEqual((len(out['filled']), len(out['left']), out['missing']), (2, 2, []))
        self.copied('[PLACEHOLDER: question]', '[PLACEHOLDER: question]', '[PLACEHOLDER: question]')
        self.assertEqual(d.fill(self.s, 'deck', GOOD, PREV)['filled'], [])

    def test_a_question_held_back_by_the_council_keeps_its_number(self):
        self.copied('Q1. [PLACEHOLDER: question]', 'Q1 result: [PLACEHOLDER]', 'Q3. [PLACEHOLDER: question]', 'Q3 result: [PLACEHOLDER]')
        d.fill(self.s, 'deck', results(yes_no(1, Q1, 20, 3), yes_no(3, Q2, 20, 1)), PREV)
        self.assertEqual(g.texts(self.g, 'deck')['s2'], f'Q3. {Q2}')

    def test_an_edit_at_the_same_moment_stops_the_write(self):
        real = self.s.get

        def get_then_edit(url, params=None):
            r = real(url, params)
            self.g.revision += 1
            return r
        self.s.get = get_then_edit
        snapshot = copy.deepcopy(self.g.decks)
        with self.assertRaises(RuntimeError):
            d.fill(self.s, 'deck', GOOD, PREV)
        self.assertEqual(self.g.decks, snapshot)


class Job(unittest.TestCase):
    """weekly_deck.main() from start to end, with the site, Google and the mail replaced."""

    def setUp(self):
        self.g = g.Google()
        self.g.add('folder', 'DP decks', made_by='box2', parent='root', mime=upload_deck.FOLDER)
        self.home, self.told, self.made = tempfile.mkdtemp(), [], []
        self.service, self.published, self.confirmed = g.Session(self.g, 'service', everything=True), True, True
        self.mail_works = True

    def job(self, now=SUN_NIGHT, *extra):
        sessions = [{'name': 'box2', 'http': g.Session(self.g, 'box2'), 'full': False}]
        if self.service:
            sessions.insert(0, {'name': 'service', 'http': self.service, 'full': True})

        def fetch(url):
            if 'session-plan' in url:
                return {'rows': [{'date': '2026-12-28', 'subject': 'S', 'status': 'confirmed' if self.confirmed else 'proposed'}]}
            return {'ballot': {'status': 'published' if self.published else 'open'}, 'results': GOOD if self.published else None}

        def run(cmd, out=None):
            tool = os.path.basename(cmd[1])
            if out:
                json.dump({'title': 'DP Listening Session Dec 28 (draft)'}, open(out, 'w'))
            if tool == 'upload_deck.py':
                self.made.append('new')
                self.g.add('new', 'DP Listening Session Dec 28 (draft)', deck(), made_by='box2')
                return json.dumps({'id': 'new', 'name': 'n', 'webViewLink': 'u'})

        def tell(msg, cmd=None, subject=''):
            if self.mail_works:
                self.told.append(msg)
            return self.mail_works
        with mock.patch.object(w, 'open_sessions', lambda *a: sessions), mock.patch.object(w, 'fetch', fetch), \
                mock.patch.object(w, 'run', run), mock.patch.object(w, 'tell', tell), contextlib.redirect_stdout(io.StringIO()) as out:
            self.code = w.main(['--home', self.home, '--now', now, *extra])
        return out.getvalue()

    def test_uses_the_deck_that_is_there_and_makes_none(self):
        self.g.add('mine', 'DP Listening Session Dec 28 (draft)', deck())
        self.job()
        self.assertEqual((self.made, self.g.writes, len(self.told)), ([], ['mine'], 1))
        self.assertIn('Results are in your 2026-12-28 deck', self.told[0])
        state = json.load(open(os.path.join(self.home, 'state', '2026-12-28.json')))
        self.assertEqual((state['id'], bool(state['built_at'])), ('mine', True))
        snapshot = copy.deepcopy(self.g.decks)
        self.job()
        os.remove(os.path.join(self.home, 'state', '2026-12-28.json'))  # even with its memory gone
        self.job()
        self.assertEqual((self.g.decks, self.g.writes, self.made), (snapshot, ['mine'], []))

    def test_makes_one_when_there_is_none_and_only_once(self):
        self.g.add('last', 'DP Listening Session Dec 21 (draft)', deck())
        self.job()
        self.job()
        self.assertEqual((self.made, self.g.writes), (['new'], []))

    def test_two_decks_change_neither_and_say_so_once(self):
        self.g.add('one', 'DP Listening Session Dec 28 (draft)', deck())
        self.g.add('two', 'DP Listening Session Dec 28', deck(), made_by='box2')
        self.job()
        self.job()
        self.assertEqual((self.made, self.g.writes, len(self.told)), ([], [], 1))
        self.assertIn('2 decks', self.told[0])

    def test_the_chosen_one_of_two_is_filled(self):
        a, b = 'a' * 30, 'b' * 30
        self.g.add(a, 'DP Listening Session Dec 28 (draft)', deck())
        self.g.add(b, 'DP Listening Session Dec 28 (draft)', deck())
        self.job(SUN_NIGHT, '--date', '2026-12-28', '--choose', f'https://docs.google.com/presentation/d/{b}/edit')
        self.job()
        self.assertEqual((self.made, self.g.writes), ([], [b]))

    def test_a_chosen_deck_it_cannot_open_is_reported_not_replaced(self):
        self.job(SUN_NIGHT, '--date', '2026-12-28', '--choose', 'c' * 30)
        self.job()
        self.assertEqual((self.made, self.g.writes, len(self.told)), ([], [], 1))

    def test_without_a_full_view_it_never_makes_a_deck_on_a_guess(self):
        self.g.add('mine', 'DP Listening Session Dec 28 (draft)', deck())
        for service in (None, g.Session(self.g, 'service', everything=True, folder_shared=False)):
            self.service = service
            self.job()
            self.job(MON_LATE)
        self.assertEqual((self.made, self.g.writes, len(self.told)), ([], [], 1))
        self.assertIn("can't see everything", self.told[0])

    def test_view_only_access_is_reported(self):
        self.g.add('mine', 'DP Listening Session Dec 28 (draft)', deck())
        self.service.can_edit = False
        self.job()
        self.assertEqual((self.made, self.g.writes, len(self.told)), ([], [], 1))

    def test_waits_for_results(self):
        self.g.add('mine', 'DP Listening Session Dec 28 (draft)', deck())
        self.published = False
        self.job()
        self.assertEqual(self.told, [])
        self.job(MON_LATE)
        self.job(MON_LATE)
        self.assertEqual((self.made, self.g.writes, len(self.told)), ([], [], 1))
        self.published = True
        self.job(MON_LATE)
        self.assertEqual(self.g.writes, ['mine'])

    def test_an_unconfirmed_subject_holds_a_new_deck_but_not_the_results(self):
        self.confirmed = False
        self.job()
        self.assertEqual(self.made, [])
        self.g.add('mine', 'DP Listening Session Dec 28 (draft)', deck())
        self.job()
        self.assertEqual((self.made, self.g.writes), ([], ['mine']))

    def test_a_message_that_did_not_go_out_is_tried_again(self):
        self.service, self.mail_works = None, False
        self.job()
        self.mail_works = True
        self.job()
        self.assertEqual(len(self.told), 1)

    def test_dry_run_changes_nothing(self):
        self.g.add('mine', 'DP Listening Session Dec 28 (draft)', deck())
        self.assertIn('Passed, 20 Yes', self.job(SUN_NIGHT, '--dry-run'))
        self.assertEqual((self.g.writes, self.told, os.listdir(os.path.join(self.home, 'state'))), ([], [], []))

    def test_check_reads_only(self):
        with tempfile.NamedTemporaryFile('w', suffix='.json') as key:
            json.dump({'client_email': 'decks@example.iam'}, key)
            key.flush()
            self.assertIn('ready', self.job(SUN_NIGHT, '--check', '--service-key', key.name))
            self.assertEqual(self.code, 0)
            self.service = None
            self.job(SUN_NIGHT, '--check')
            self.assertEqual((self.code, self.g.writes, self.told), (1, [], []))


if __name__ == '__main__':
    unittest.main()
