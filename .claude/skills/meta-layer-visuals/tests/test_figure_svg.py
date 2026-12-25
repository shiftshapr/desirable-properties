"""python3 -m unittest discover -s .claude/skills/meta-layer-visuals/tests"""
import json, os, sys, tempfile, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'scripts'))
import figure_svg as fs  # noqa: E402

EXAMPLES = os.path.join(HERE, '..', 'examples')

CARD_ONLY = [
    {"id": "loop", "heading": "h", "caption": "c", "alt": "a",
     "figure": {"form": "loop", "steps": ["Propose", {"label": "Vote", "sub": "one week"}, "Publish"], "center": "Weekly cycle"}},
    {"id": "columns", "heading": "h", "caption": "c", "alt": "a",
     "figure": {"form": "columns", "arrows": True, "columns": [{"title": "A", "items": ["x"]}, {"title": "B", "items": ["y", "z"]}]}},
    {"id": "spec", "heading": "h", "caption": "c", "alt": "a",
     "figure": {"form": "spec", "title": "A bridge", "fields": [{"name": "Anchor", "desc": "where"}, {"name": "Relationship"}]}},
    {"id": "chain", "heading": "h", "caption": "c", "alt": "a",
     "figure": {"form": "chain", "rows": [{"name": "A", "failure": "x"}, {"name": "B", "desc": "d", "failure": "y"}]}},
]


class FigureSvg(unittest.TestCase):
    def test_examples_render_in_both_themes(self):
        for name in os.listdir(EXAMPLES):
            specs = json.load(open(os.path.join(EXAMPLES, name)))
            for theme in ('dark', 'light'):
                fs.use('food-1', theme)
                for s in specs:
                    self.assertEqual(fs.problems(s), [], s['id'])
                    svg = fs.card(s)
                    self.assertIn('<desc>', svg)
                    self.assertIn(fs.C['surface'], svg)

    def test_card_only_forms(self):
        fs.use()
        for s in CARD_ONLY:
            self.assertEqual(fs.problems(s), [], s['id'])
            self.assertTrue(fs.card(s).startswith('<svg'))

    def test_refuses_bad_specs(self):
        bad = {"id": "Bad Id", "heading": "x \u2014 y", "caption": "TODO", "alt": "",
               "figure": {"form": "ladder", "rungs": [{"level": "a", "bars": 4}, {"level": "b", "bars": 1}]}}
        p = ' '.join(fs.problems(bad))
        for want in ('slug', 'em dash', 'placeholder', 'missing alt', 'start rung', 'bars 1-3'):
            self.assertIn(want, p)
        self.assertIn('unknown form', ' '.join(fs.problems({"id": "x", "figure": {"form": "pie"}})))

    def test_cli_refuses_whole_run(self):
        with tempfile.TemporaryDirectory() as d:
            spec = os.path.join(d, 's.json')
            json.dump([CARD_ONLY[0], {"id": "x", "figure": {"form": "pie"}}], open(spec, 'w'))
            self.assertEqual(fs.main([spec, os.path.join(d, 'out')]), 1)
            self.assertFalse(os.path.exists(os.path.join(d, 'out')))


if __name__ == '__main__':
    unittest.main()
