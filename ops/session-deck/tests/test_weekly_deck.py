import datetime as dt, os, sys, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import upload_deck, weekly_deck as w  # noqa: E402

UTC = dt.timezone.utc
MON = dt.date(2026, 12, 14)


class Weekly(unittest.TestCase):
    def test_next_session(self):
        self.assertEqual(w.next_session(dt.datetime(2026, 12, 13, 6, 0, tzinfo=UTC)), MON)   # Sat night PT
        self.assertEqual(w.next_session(dt.datetime(2026, 12, 14, 16, 0, tzinfo=UTC)), MON)  # Mon 8 a.m. PT
        self.assertEqual(w.next_session(dt.datetime(2026, 12, 14, 19, 0, tzinfo=UTC)), dt.date(2026, 12, 21))
        self.assertEqual(w.previous_slug(MON), 'listening-2026-12-07')

    def test_decide(self):
        sun = dt.datetime(2026, 12, 14, 5, 0, tzinfo=UTC)    # Sun 9 p.m. PT
        late = dt.datetime(2026, 12, 14, 15, 5, tzinfo=UTC)  # Mon 7:05 a.m. PT
        self.assertEqual(w.decide(sun, MON, False, True)[0], 'wait')
        self.assertEqual(w.decide(sun, MON, True, False)[0], 'wait')
        self.assertEqual(w.decide(sun, MON, True, True), ('build', 'results published and subject confirmed'))
        v, why = w.decide(late, MON, False, False)
        self.assertEqual(v, 'build')
        self.assertIn('no published results', why)
        self.assertIn('subject unconfirmed', why)

    def test_results_published(self):
        self.assertTrue(w.results_published({'ballot': {'status': 'published'}, 'results': {'questions': []}}))
        self.assertFalse(w.results_published({'ballot': {'status': 'closed'}, 'results': {'questions': []}}))
        self.assertFalse(w.results_published(None))


class OAuth(unittest.TestCase):
    def test_merges_client_file(self):
        info = upload_deck.oauth_info({'refresh_token': 'r'}, {'installed': {'client_id': 'c', 'client_secret': 's'}})
        self.assertEqual(info, {'client_id': 'c', 'client_secret': 's', 'token_uri': upload_deck.TOKEN_URI, 'refresh_token': 'r'})

    def test_token_without_refresh_fails(self):
        with self.assertRaises(SystemExit):
            upload_deck.oauth_info({'access_token': 'a'}, {'client_id': 'c', 'client_secret': 's'})

    def test_quote(self):
        self.assertEqual(upload_deck.quote("Dave's"), "Dave\\'s")


if __name__ == '__main__':
    unittest.main()
