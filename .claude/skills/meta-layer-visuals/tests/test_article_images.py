"""python3 -m unittest discover -s .claude/skills/meta-layer-visuals/tests"""
import contextlib, io, json, os, stat, sys, tempfile, unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'scripts'))
import article_images as ai  # noqa: E402

EXAMPLE = os.path.join(HERE, '..', 'assets', 'article-images.json')

# Stands in for Baton: `doctor` prints $FAKE_DOCTOR, `ask` saves a picture unless $FAKE_FAIL says why not.
FAKE = '''#!%s
import json, os, sys
if sys.argv[1] == "doctor":
    print(os.environ["FAKE_DOCTOR"]); sys.exit(1)
task = sys.stdin.read(); out = sys.argv[sys.argv.index("--out") + 1]
assert sys.argv[1:4] == ["ask", "chatgpt", "-"], sys.argv
if os.environ.get("FAKE_FAIL"):
    print(json.dumps({"id": "b0", "status": "error", "reason": os.environ["FAKE_FAIL"], "output_files": []})); sys.exit(1)
name = task.split("save it as ")[1].split(" ")[0]
p = os.path.join(out, name); open(p, "wb").write(b"png"); open(p + ".baton.json", "w").write("{}")
print(json.dumps({"id": "b1", "status": "ok", "output": "done", "output_files": [p + ".baton.json", p]}))
''' % sys.executable
READY = '- chatgpt  ready: signed in with a ChatGPT plan'


class ArticleImages(unittest.TestCase):
    def setUp(self):
        self.doc = json.load(open(EXAMPLE))
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.dir, self.out = t.name, os.path.join(t.name, 'out')
        self.baton = os.path.join(t.name, 'baton')
        open(self.baton, 'w').write(FAKE)
        self.style = os.path.join(t.name, 'style.md')
        open(self.style, 'w').write('Scene lock: one look\nPersonal lock: two look\nDiagram lock: three look\n')
        os.chmod(self.baton, os.stat(self.baton).st_mode | stat.S_IXUSR)

    def run_it(self, *args, **env):
        env = {'BATON_BIN': self.baton, 'META_LAYER_ARTICLE_STYLE': self.style, 'FAKE_DOCTOR': READY, 'FAKE_FAIL': '', **env}
        o = io.StringIO()
        with mock.patch.dict(os.environ, env), contextlib.redirect_stdout(o), contextlib.redirect_stderr(o):
            code = ai.main([EXAMPLE, self.out, *args])
        return code, o.getvalue()

    def test_stops_without_the_private_style(self):
        with mock.patch.object(ai, 'STYLES', ()):
            code, text = self.run_it('--check')
        self.assertEqual(code, 2)
        self.assertIn('private style file', text)

    def test_the_repo_never_holds_the_style_words(self):
        with open(os.path.join(HERE, '..', 'styles', 'luminous-civic.md'), encoding='utf-8') as fh:
            self.assertNotRegex(fh.read(), r'(?m)^(Scene|Personal|Diagram) lock: ')

    def test_example_is_fine_and_bad_briefs_are_named(self):
        self.assertEqual(ai.problems(self.doc), [])
        a, b = self.doc['images'][:2]
        a['caption'] = 'Before \u2014 after'
        a['header'] = False
        b['labels'] = ['one two three four five']
        del b['alt']
        text = ' '.join(ai.problems(self.doc))
        for want in ('em dash', 'exactly one', 'over four words', 'missing alt'):
            self.assertIn(want, text)

    def test_prompts(self):
        scene = ai.prompt(self.doc['images'][0], 'one look')
        self.assertIn('Style lock: one look', scene)
        self.assertIn('words, letters', scene)
        self.assertIn('the likeness of any real person', scene)
        self.assertIn('"Propose"; "Discuss"; "Decide"', ai.prompt(self.doc['images'][1], 'three look'))

    def test_makes_pictures_and_keeps_the_earlier_try(self):
        code, _ = self.run_it()
        self.assertEqual(code, 0)
        self.run_it('--only', 'example-path', '--retry', 'a label is misspelled')
        names = os.listdir(self.out)
        for n in ('example-header.png', 'example-path.png', 'example-path-try1.png'):
            self.assertIn(n, names)
        self.assertNotIn('example-photo.png', names)
        m = json.load(open(os.path.join(self.out, 'manifest.json')))
        self.assertEqual(m['example-header']['baton_id'], 'b1')
        self.assertIn('misspelled', open(os.path.join(self.out, 'example-path.prompt.txt')).read())

    def test_waits_when_chatgpt_cannot_be_asked(self):
        for doctor in ('- chatgpt  NOT SIGNED IN: not signed in', '- chatgpt  not found (ChatGPT (Codex CLI))', '',
                       '- chatgpt  ready: signed in with an API key (billed separately)'):
            code, text = self.run_it(FAKE_DOCTOR=doctor)
            self.assertEqual(code, 3, doctor)
            self.assertIn('[IMAGE WAITING FOR CHATGPT THROUGH BATON', text)
            self.assertFalse([n for n in os.listdir(self.out) if n.endswith('.png')])

    def test_waits_without_baton(self):
        with mock.patch.object(ai, 'find_baton', return_value=None):
            code, text = self.run_it()
        self.assertEqual(code, 3)
        self.assertIn('not on this machine', text)

    def test_stops_at_a_usage_limit_but_goes_on_after_another_failure(self):
        code, text = self.run_it(FAKE_FAIL='You have hit your usage limit')
        self.assertEqual((code, text.count('asking ChatGPT')), (3, 1))
        code, text = self.run_it(FAKE_FAIL='timed out after 600s')
        self.assertEqual((code, text.count('asking ChatGPT')), (1, 2))


if __name__ == '__main__':
    unittest.main()
