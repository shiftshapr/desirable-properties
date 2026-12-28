import json
import os
import re
import sys
import tempfile
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
import first_versions as job  # noqa: E402

S = 'listening-2027-01-04'
IDEA = {'id': 'one-page', 'title': 'A one-page summary', 'group': 'make',
        'said': [{'name': 'Rick Botelho', 't': 60, 'quote': 'we could make a one-page summary'}]}
TURNS = [{'t': 60, 'speaker': 'Rick Botelho', 'text': 'I think we could make a one-page summary.'}]
GOOD = {'title': 'One page', 'sections': [{'type': 'text', 'title': 'It', 'content': {'markdown': 'Since 2026-12-28.'}}]}


class Reading(unittest.TestCase):
    def test_the_clickable_page_comes_after_the_json(self):
        page = '<style>p{color:#111}</style>\n<p>"Sample"</p><script>let a = {b: 1}</script>'
        v = job.parse_model(f'{json.dumps(GOOD)}\n\n<<<PROTOTYPE\n{page}\nPROTOTYPE>>>\n')
        self.assertEqual((v['title'], v['prototype']), ('One page', page))
        self.assertNotIn('prototype', job.parse_model(json.dumps({**GOOD, 'prototype': 'x', 'slug': 'y'})))
        for bad in ('sorry', '{"title": '):
            with self.assertRaises(ValueError):
                job.parse_model(bad)

    def test_names_contact_details_and_links_are_refused(self):
        def problems(text):
            return job.problems_in({'title': text}, ['Rick Botelho'])
        self.assertEqual(job.problems_in(GOOD, ['Rick Botelho']), [])
        self.assertIn('names somebody', problems('As RICK botelho said')[0])
        for text in ('Write to a@example.org', 'Call +1 415 555 0100', 'See https://example.org'):
            self.assertTrue(problems(text), text)
        self.assertTrue(job.problems_in({'prototype': '<b>Rick</b> <i>Botelho</i>'}, ['Rick Botelho']))

    def test_claude_reads_no_names_of_speakers(self):
        text = job.build_input({'idea': IDEA, 'notes': ['Make it short'], 'problem': 'it has a link'}, 'BG', TURNS, ['Rick Botelho'])
        self.assertNotIn('Rick', text)
        for part in ('Person 1: I think', 'Make it short', 'BG', 'it has a link'):
            self.assertIn(part, text)

    def test_the_prompt_offers_the_sections_the_site_takes(self):
        with open(os.path.join(HERE, '..', 'first-version.md'), encoding='utf-8') as f:
            prompt = f.read()
        src = os.path.join(HERE, '../../../challenge-site/src/lib/session-ideas/versions.ts')
        with open(src, encoding='utf-8') as f:
            types = re.findall(r"'(\w+)'", re.search(r'SECTION_TYPES = \[(.*?)\]', f.read()).group(1))
        self.assertEqual(sorted(re.findall(r'^- "(\w+)": \{', prompt, re.M)), sorted(types))
        self.assertNotIn('\u2014', prompt)


class Run(unittest.TestCase):
    def go(self, answer=json.dumps(GOOD), post=(200, {'opened': [f'{S}/one-page']}), queue=1, ask=None, args=('--cron',), wait=None):
        calls = []

        def http(method, url, body=None, secret=None):
            calls.append((method, body))
            if method == 'GET':
                return 200, {'queue': [{'session': S, 'idea': IDEA, 'notes': []}] * queue, 'background': 'BG', 'people': ['Ana Ruiz']}
            return post if 'version' in body else (200, {})

        ask = ask or mock.Mock(return_value=answer)
        with tempfile.TemporaryDirectory() as d:
            t, w = os.path.join(d, 't.json'), os.path.join(d, 'wait')
            with open(t, 'w') as f:
                json.dump({'turns': TURNS}, f)
            if wait:
                with open(w, 'w') as f:
                    f.write(wait)
            with mock.patch.object(job, 'WAIT_FILE', w), mock.patch.object(job, 'STATE', d), mock.patch.object(job, 'http', http), \
                    mock.patch.object(job, 'log'), mock.patch.object(job, 'ask_model', ask), mock.patch('builtins.print'), \
                    mock.patch.dict(os.environ, {'METAWEB_OPS_SECRET': 's'}):
                code = job.main([*args, '--transcript-json', t])
            return code, calls, ask, os.path.exists(w)

    def test_makes_what_waits_and_nothing_else(self):
        code, calls, ask, _ = self.go()
        self.assertEqual((code, [c[0] for c in calls], ask.call_count), (0, ['GET', 'POST'], 1))
        self.assertEqual(calls[1][1], {'session': S, 'idea': 'one-page', 'version': GOOD})
        _, calls, ask, _ = self.go(queue=0)
        self.assertEqual((len(calls), ask.call_count), (1, 0))
        self.assertEqual(self.go(queue=9)[2].call_count, job.PER_RUN)

    def test_a_refused_version_counts_as_a_try_with_the_reason(self):
        for kw in ({'answer': 'sorry'}, {'answer': json.dumps({**GOOD, 'title': 'For Ana Ruiz'})}, {'post': (400, {'problems': ['no fetch']})}):
            code, calls, _, _ = self.go(**kw)
            self.assertEqual(code, 0)
            self.assertTrue(calls[-1][1]['failed'], kw)

    def test_a_dropped_idea_is_no_failure(self):
        self.assertEqual(len(self.go(post=(409, {}))[1]), 2)

    def test_when_claude_is_out_the_job_waits_and_the_idea_keeps_its_tries(self):
        code, calls, ask, waiting = self.go(ask=mock.Mock(side_effect=RuntimeError('usage limit')), queue=3)
        self.assertEqual((code, len(calls), ask.call_count, waiting), (1, 1, 1, True))
        self.assertEqual(self.go(wait='99999999999')[2].call_count, 0)
        self.assertEqual(self.go(wait='1')[2].call_count, 1)

    def test_a_dry_run_sends_nothing(self):
        _, calls, _, _ = self.go(args=('--session', S, '--idea', 'one-page', '--dry-run'))
        self.assertEqual([c[0] for c in calls], ['GET'])
        self.assertEqual(self.go(args=('--session', S, '--idea', 'other'))[2].call_count, 0)
        self.assertEqual(job.main([]), 2)


if __name__ == '__main__':
    unittest.main()
