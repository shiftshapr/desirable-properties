import copy, json, os, sys, tempfile, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import render_deck  # noqa: E402
from pptx import Presentation  # noqa: E402
from pptx.enum.shapes import MSO_SHAPE_TYPE  # noqa: E402

SPEC = json.load(open(os.path.join(HERE, 'sample-spec.json')))


class RenderDeck(unittest.TestCase):
    def render(self, spec):
        out = os.path.join(tempfile.mkdtemp(), 'deck.pptx')
        render_deck.render(spec, out)
        return Presentation(out)

    def test_every_slide_has_speaker_notes(self):
        prs = self.render(SPEC)
        self.assertEqual(len(prs.slides), len(SPEC['slides']))
        for i, slide in enumerate(prs.slides):
            self.assertTrue(slide.has_notes_slide, f'slide {i + 1}')
            self.assertEqual(slide.notes_slide.notes_text_frame.text, SPEC['slides'][i]['notes'])

    def test_native_shapes_only_no_pictures(self):
        prs = self.render(SPEC)
        for slide in prs.slides:
            for sh in slide.shapes:
                self.assertNotEqual(sh.shape_type, MSO_SHAPE_TYPE.PICTURE)
            self.assertGreater(len(slide.shapes), 0)

    def test_no_letter_spacing(self):
        # Google Slides collapses letter spacing on import, so no run may carry it.
        prs = self.render(SPEC)
        for slide in prs.slides:
            xml = slide.shapes._spTree.xml
            self.assertNotIn(' spc="', xml)

    def test_all_six_forms_render(self):
        forms = {s['figure']['form'] for s in SPEC['slides'] if s['type'] == 'visual'}
        self.assertEqual(forms, render_deck.FORMS)
        self.render(SPEC)

    def test_refuses_missing_notes(self):
        bad = copy.deepcopy(SPEC)
        bad['slides'][2]['notes'] = ' '
        self.assertIn('slide 3: speaker notes are required on every slide', render_deck.spec_problems(bad))
        with self.assertRaises(ValueError):
            self.render(bad)

    def test_refuses_em_dash_and_placeholder(self):
        bad = copy.deepcopy(SPEC)
        bad['slides'][0]['title'] = 'A — B'
        bad['slides'][1]['items'][0]['label'] = '[PLACEHOLDER] topic'
        probs = render_deck.spec_problems(bad)
        self.assertTrue(any('em dash' in p for p in probs))
        self.assertTrue(any('placeholder' in p for p in probs))

    def test_refuses_bad_figure(self):
        bad = copy.deepcopy(SPEC)
        ladder = next(s for s in bad['slides'] if s['type'] == 'visual' and s['figure']['form'] == 'ladder')
        for r in ladder['figure']['rungs']:
            r['start'] = False
        self.assertTrue(any('exactly one start rung' in p for p in render_deck.spec_problems(bad)))

    def test_refuses_unknown_outcome(self):
        bad = copy.deepcopy(SPEC)
        res = next(s for s in bad['slides'] if s['type'] == 'results')
        res['questions'][0]['outcome'] = 'passed'
        self.assertTrue(any('outcome must be' in p for p in render_deck.spec_problems(bad)))


if __name__ == '__main__':
    unittest.main()
