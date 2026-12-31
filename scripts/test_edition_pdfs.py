#!/usr/bin/env python3
"""Edition PDFs: the gate's normalisation, and (with Chrome, pypdf and pypdfium2 available) a full build of a
fixture edition with a new chapter and a removed one: it builds, numbers and names correctly, passes the gate,
a changed word or a sha256 mismatch is stopped, and a rebuild from the same list is reproducible page for page."""
from __future__ import annotations

import copy
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))

import edition_pdfs as E  # noqa: E402

FIX = SCRIPTS / 'fixtures' / 'edition-pdfs'
BUILD = SCRIPTS / 'v1-book-pdf' / 'build.mjs'


def have_render_stack() -> bool:
    try:
        import pypdf  # noqa: F401
        import pypdfium2  # noqa: F401
    except ImportError:
        return False
    if not (SCRIPTS / 'v1-book-pdf' / 'node_modules' / 'pagedjs').exists():
        return False
    try:
        subprocess.run(['node', '-e', ''], check=True)
    except Exception:  # noqa: BLE001
        return False
    return bool(os.environ.get('CHROME_PATH') or Path('/usr/bin/google-chrome').exists() or
                list((Path.home() / '.cache' / 'puppeteer').glob('chrome/*/chrome-linux64/chrome')))


class NormalisationTests(unittest.TestCase):
    def test_letters_and_digits_only(self):
        self.assertEqual(E.norm('Low-\nfriction, “DP1”!'), 'lowfrictiondp1')

    def test_printed_text_of_markdown(self):
        md = ('# T\n\n<!-- hidden -->\nSee [the site](https://x.org) and ![alt](/img.png).\n\n'
              '- `<label>` stays\n\n```json\n{"a": "<b>"}\n```\n<span>tag gone</span>\n')
        out = E.norm(E.source_printed_text(md))
        self.assertIn('seethesiteand', out)
        self.assertNotIn('hidden', out)
        self.assertNotIn('xorg', out)
        self.assertIn('labelstays', out)
        self.assertIn('ab', out)            # code kept verbatim, fence language dropped
        self.assertNotIn('json', out)
        self.assertIn('taggone', out)


@unittest.skipUnless(have_render_stack(), 'needs Chrome, node modules, pypdf and pypdfium2')
class FixtureEditionBuildTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp(prefix='edition-pdfs-test-'))
        cls.manifest = json.loads((FIX / 'manifest.json').read_text())
        cls.out = cls.tmp / 'a'
        cls.build(cls.out)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    @classmethod
    def build(cls, out: Path, manifest: Path | None = None, texts: Path | None = None, book: Path | None = None) -> subprocess.CompletedProcess:
        env = dict(os.environ, DP_BOOK_DIR=str(book or FIX / 'book'), DP_PDF_CACHE=str(cls.tmp / 'cache'))
        res = subprocess.run(['node', str(BUILD), '--edition', '9.9', '--manifest', str(manifest or FIX / 'manifest.json'),
                              '--texts-dir', str(texts or FIX / 'texts'), '--out-dir', str(out), '--build-date', '2026-12-01'],
                             env=env, capture_output=True, text=True)
        return res

    def test_builds_names_and_numbers_from_the_list(self):
        report = json.loads((self.out / 'build-report.json').read_text())
        self.assertEqual(sorted(p.name for p in (self.out / 'chapters').iterdir()), ['dp01.pdf', 'dp02.pdf', 'rights.pdf'])
        kinds = [(s['railKey'], s['kind']) for s in report['book']['sections']]
        self.assertEqual(kinds, [('edition', 'edition'), ('acknowledgements', 'front'), ('ml-draft-026', 'intro'),
                                 ('rights', 'chapter'), ('dp01', 'chapter'), ('dp02', 'chapter')])
        self.assertNotIn('dp24', json.dumps(report))
        self.assertEqual(report['editionLine'], 'Version 9.9 (test) · built December 1, 2026 from the Version 9.9 (test) edition list')
        # Contents numbers are the real folios (the introduction is page 1)
        starts = {s['railKey']: s['startPage'] for s in report['book']['sections']}
        folio = {t['id']: t['shown'] for t in report['book']['toc']}
        self.assertEqual(folio['introduction'], '1')
        self.assertEqual(folio['rights'], report['book']['folios'][starts['rights'] - 1])

    def test_gate_passes(self):
        res = E.run_gate(self.out, self.manifest, check_external=False)
        self.assertTrue(res['passed'])
        self.assertIn('text', res['checks'])

    def test_an_edition_page_that_runs_over_two_pages_passes(self):
        # Since "How this book was built" was added the real one does; the gate used to read one page only.
        book = self.tmp / 'book-long'
        shutil.copytree(FIX / 'book', book)
        m = copy.deepcopy(self.manifest)
        row = next(r for e in m['editions'] if e['editionId'] == '9.9' for r in e['rails'] if r['railKey'] == 'edition')
        page = book / row['localPath'].lstrip('/')
        page.write_text(page.read_text() + ''.join(f'\nLine {i} of how this book was built, in the open and by people.\n' for i in range(60)))
        row['sha256'] = row['localSha256'] = hashlib.sha256(page.read_bytes()).hexdigest()
        mp, out = self.tmp / 'm-long.json', self.tmp / 'long'
        mp.write_text(json.dumps(m))
        res = self.build(out, manifest=mp, book=book)
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertTrue(E.run_gate(out, m, check_external=False)['passed'])

    def test_changed_word_is_stopped(self):
        bad = self.tmp / 'changed'
        shutil.copytree(self.out, bad)
        t = (bad / 'texts' / 'dp01.txt').read_text().replace('accountable identity', 'accountable identities')
        (bad / 'texts' / 'dp01.txt').write_text(t)
        m = copy.deepcopy(self.manifest)
        for e in m['editions']:
            for r in e['rails']:
                if r['railKey'] == 'dp01':
                    r['sha256'] = hashlib.sha256(t.encode()).hexdigest()
        rep = json.loads((bad / 'build-report.json').read_text())
        for s in rep['book']['sections']:
            if s['railKey'] == 'dp01':
                s['sha256'] = hashlib.sha256(t.encode()).hexdigest()
        (bad / 'build-report.json').write_text(json.dumps(rep))
        with self.assertRaises(E.GateFailure) as cm:
            E.run_gate(bad, m, check_external=False)
        self.assertEqual(cm.exception.check, 'text')

    def test_sha_mismatch_stops_the_build(self):
        texts = self.tmp / 'texts-bad'
        shutil.copytree(FIX / 'texts', texts)
        (texts / 'sub-dp02.txt').write_text((texts / 'sub-dp02.txt').read_text() + '\nOne more line.\n')
        res = self.build(self.tmp / 'bad-sha', texts=texts)
        self.assertNotEqual(res.returncode, 0)
        self.assertIn('STOP: dp02', res.stderr)

    def test_missing_image_is_stopped(self):
        texts = self.tmp / 'texts-img'
        shutil.copytree(FIX / 'texts', texts)
        t = (texts / 'sub-dp02.txt').read_text() + '\n![A figure](/content/local/assets/dp/not-there.webp)\n'
        (texts / 'sub-dp02.txt').write_text(t)
        m = copy.deepcopy(self.manifest)
        for e in m['editions']:
            for r in e['rails']:
                if r['railKey'] == 'dp02':
                    r['sha256'] = hashlib.sha256(t.encode()).hexdigest()
        mp = self.tmp / 'm-img.json'
        mp.write_text(json.dumps(m))
        res = self.build(self.tmp / 'bad-img', manifest=mp, texts=texts)
        self.assertNotEqual(res.returncode, 0)
        self.assertIn('Image not found', res.stderr)

    def test_rebuild_is_reproducible_page_for_page(self):
        again = self.tmp / 'b'
        res = self.build(again)
        self.assertEqual(res.returncode, 0, res.stderr)
        for name in ['book.pdf', 'chapters/rights.pdf', 'chapters/dp01.pdf']:
            self.assertEqual(E.page_texts(self.out / name), E.page_texts(again / name), name)
        # Not byte-identical: Chrome writes the creation time into each PDF (and the stamp's info dictionary
        # keeps it); everything printed is pinned by --build-date / SOURCE_DATE_EPOCH.


class GovHubAnswers(unittest.TestCase):
    """One slow Gov Hub answer must not end the 15-minute job (29 Dec 2026)."""

    def run_with(self, answers):
        calls = []

        def fake(req, timeout):
            calls.append(req.full_url)
            a = answers[len(calls) - 1]
            if isinstance(a, Exception):
                raise a
            return io.BytesIO(a)
        with mock.patch.object(E.urllib.request, 'urlopen', fake), mock.patch.object(E, 'HTTP_WAIT_S', 0):
            try:
                return E.http_json('https://hub.test/x'), len(calls)
            except Exception as e:  # noqa: BLE001
                return e, len(calls)

    def test_a_timeout_is_tried_again(self):
        self.assertEqual(self.run_with([TimeoutError('The read operation timed out'), b'{"ok": 1}']), ({'ok': 1}, 2))

    def test_it_gives_up_after_three_tries_and_never_repeats_a_refusal(self):
        err, n = self.run_with([TimeoutError('slow')] * 3)
        self.assertIsInstance(err, TimeoutError)
        self.assertEqual(n, 3)
        err, n = self.run_with([urllib.error.HTTPError('https://hub.test/x', 404, 'no', {}, None)])
        self.assertEqual((err.code, n), (404, 1))


class ReviewPdfTests(unittest.TestCase):
    """The review PDF asked for on /steering: gated against its own texts, then handed to Gov Hub (30 Dec 2026)."""

    def run_review(self, gate=None):
        tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, tmp, True)
        page = tmp / 'book' / E.NEXT_EDITION_PAGE
        page.parent.mkdir(parents=True)
        page.write_text('# Edition')
        calls, extras = [], []
        env = mock.Mock(work=tmp / 'work', book_dir=tmp / 'book')
        env.govhub.side_effect = lambda *cli: calls.append(cli)

        def builder(env, manifest, edition, out, extra):
            extras.append(extra)
            (out / 'texts').mkdir(parents=True)
            (out / 'review-manifest.json').write_text('{"editions": []}')
            (out / 'build-report.json').write_text(json.dumps({'book': {'file': 'book.pdf', 'pages': 897}}))
        with mock.patch.object(E, 'run_builder', builder), mock.patch.object(E, 'run_gate', gate or (lambda *a, **k: {'checks': {}})):
            ok = E.process_review(env, {'editions': []}, {'id': 'r1', 'editionId': '1.1'})
        return ok, calls, extras[0], page

    def test_built_from_the_drafts_and_handed_over(self):
        ok, calls, extra, page = self.run_review()
        self.assertTrue(ok)
        self.assertEqual(extra, ['--review-draft', '--no-chapters', '--edition-page', str(page)])
        self.assertEqual([c[0] for c in calls], ['review-state', 'review-ready'])
        self.assertEqual(calls[1][-2:], ('--pages', '897'))

    def test_a_failed_check_says_why_and_hands_nothing_over(self):
        def gate(*a, **k):
            raise E.GateFailure('text', 'dp01 differs')
        ok, calls, _, _ = self.run_review(gate)
        self.assertFalse(ok)
        self.assertEqual(calls[-1], ('review-state', '--id', 'r1', '--state', 'failed', '--reason', 'text: dp01 differs'))


if __name__ == '__main__':
    unittest.main()
