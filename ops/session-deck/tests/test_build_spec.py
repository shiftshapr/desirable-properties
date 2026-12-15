import json, os, subprocess, sys, tempfile, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
import build_spec, render_deck  # noqa: E402

PLAN = json.load(open(os.path.join(HERE, 'fixture-plan.json')))
BALLOT = json.load(open(os.path.join(HERE, 'fixture-ballot.json')))


class BuildSpec(unittest.TestCase):
    def test_confirmed_subject_builds_a_valid_deck(self):
        spec = build_spec.build('2026-12-14', PLAN, BALLOT, 'listening-2026-12-07', '2026-12-07')
        self.assertEqual(render_deck.spec_problems(spec), [])
        self.assertEqual(spec['slides'][0]['title'], 'Fixture subject')
        res = next(s for s in spec['slides'] if s['type'] == 'results')
        self.assertEqual([q['outcome'] for q in res['questions']], ['adopted', 'adopted', 'not adopted'])
        self.assertIn('Quorum 19 of 76: met', res['footer'])
        render_deck.render(spec, os.path.join(tempfile.mkdtemp(), 'd.pptx'))

    def test_every_deck_opens_with_introductions(self):
        spec = build_spec.build('2026-12-14', PLAN, BALLOT, 'listening-2026-12-07', '2026-12-07')
        agenda = next(s for s in spec['slides'] if s['type'] == 'agenda')
        self.assertTrue(agenda['items'][0]['label'].startswith('Introductions'))
        types = [s.get('kicker') for s in spec['slides']]
        self.assertEqual(types.index('Introductions'), 2, 'right after the title and agenda')
        intro = spec['slides'][2]
        self.assertIn('desirableproperties.org/people', intro['notes'])
        self.assertTrue(any('changed' in b for b in intro['bullets']))

    def test_unconfirmed_subject_waits(self):
        r = subprocess.run([sys.executable, os.path.join(ROOT, 'build_spec.py'), '--date', '2026-12-21', '--previous-ballot',
                            'listening-2026-12-14', '--plan-file', os.path.join(HERE, 'fixture-plan.json'),
                            '--ballot-file', os.path.join(HERE, 'fixture-ballot.json')], capture_output=True, text=True)
        self.assertEqual(r.returncode, 3)
        self.assertIn('subject not confirmed', r.stderr)

    def test_unpublished_ballot_has_no_results_slide(self):
        spec = build_spec.build('2026-12-14', PLAN, {'ballot': {'status': 'closed'}, 'results': None}, 'listening-2026-12-07', '2026-12-07')
        self.assertFalse(any(s['type'] == 'results' for s in spec['slides']))
        self.assertEqual(render_deck.spec_problems(spec), [])

    def test_topic_slides_are_validated(self):
        topic = {'slides': [{'type': 'visual', 'title': 'Bad', 'figure': {'form': 'flow', 'steps': ['only one']}, 'notes': 'n'}]}
        spec = build_spec.build('2026-12-14', PLAN, BALLOT, 'listening-2026-12-07', '2026-12-07', topic)
        self.assertTrue(any('flow needs 2-9 steps' in p for p in render_deck.spec_problems(spec)))

    NOTES = {'ok': True, 'notes': [
        {'id': f'n{i}', 'name': None if i % 2 else 'Ana Reader', 'body': f'Note {i} \u2014 please ask about consent. ' + 'word ' * (60 if i == 0 else 3),
         'mode': 'read' if i % 2 == 0 else 'chat', 'status': 'waiting'} for i in range(4)]
        + [{'id': 'd', 'name': 'Done', 'body': 'Already read', 'mode': 'read', 'status': 'done'},
           {'id': 'h', 'name': None, 'body': '', 'mode': 'read', 'status': 'hidden'}]}

    def test_notes_from_the_community(self):
        spec = build_spec.build('2026-12-14', PLAN, BALLOT, 'listening-2026-12-07', '2026-12-07', notes_json=self.NOTES)
        self.assertEqual(render_deck.spec_problems(spec), [], 'em dashes in a note never break the deck')
        notes = [s for s in spec['slides'] if s.get('kicker') == 'Notes from the community']
        self.assertEqual(len(notes), 2, 'four waiting notes, three to a slide; done and hidden ones left out')
        self.assertTrue(notes[0]['bullets'][0].startswith('Read aloud, from Ana Reader: Note 0'))
        self.assertTrue(notes[0]['bullets'][1].startswith('For the chat, from Anonymous: Note 1'))
        self.assertTrue(notes[0]['bullets'][0].endswith('...'), 'long notes are clipped on the slide')
        self.assertIn('word ' * 59, notes[0]['notes'], 'the full text is in the speaker notes')
        self.assertIn('send-a-note', notes[-1]['bullets'][-1])
        agenda = next(s for s in spec['slides'] if s['type'] == 'agenda')
        self.assertIn('Notes from people who could not be here', [a['label'] for a in agenda['items']])
        kinds = [s.get('kicker') for s in spec['slides']]
        self.assertEqual(kinds[kinds.index('Notes from the community') + 2], 'Open floor', 'right before the open floor')
        render_deck.render(spec, os.path.join(tempfile.mkdtemp(), 'd.pptx'))

    def test_no_notes_no_slide(self):
        for nj in (None, {'ok': True, 'notes': []}):
            spec = build_spec.build('2026-12-14', PLAN, BALLOT, 'listening-2026-12-07', '2026-12-07', notes_json=nj)
            self.assertFalse(any(s.get('kicker') == 'Notes from the community' for s in spec['slides']))


if __name__ == '__main__':
    unittest.main()
