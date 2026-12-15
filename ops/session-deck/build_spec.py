#!/usr/bin/env python3
"""Build the deck spec for one DP session from the site's public data, for render_deck.py.

Sources (all public, read only):
  - /api/session-plan               the session's subject and whether Daveed confirmed it
  - /api/ballots/<previous slug>    the previous session's published results
  - /api/sessions/notes/<date>      notes people sent to this meeting (read aloud / post in chat), from /send-a-note
  - --topic FILE (optional)         the subject's own slides: an opening statement and concept visuals, in the same
                                    figure forms as the session pads (written by `claude -p` on box2 from the inquiry
                                    page and the session plan notes; render_deck.py validates every figure).

Nothing is invented here: slides come only from those sources and from the series' fixed process (review 48 h,
council screening 24 h, vote 72 h). The deck waits for a confirmed subject (Daveed, 7 Dec 2026): without one this
exits 3 unless --allow-unconfirmed, and then the title slide says the subject is not yet confirmed.

Usage: build_spec.py --date 2026-12-14 --previous-ballot listening-2026-12-07 [--topic topic.json]
                     [--site https://desirableproperties.org] [--plan-file F] [--ballot-file F] [--notes-file F] > spec.json
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
import urllib.request

SITE = 'https://desirableproperties.org'
OUTCOME = {'passed': 'adopted', 'not_passed': 'not adopted', 'open_for_review': 'open for review',
           'tie': 'tie', 'winner': 'adopted'}


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'dp-session-deck/1'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def day_label(date):
    d = dt.date.fromisoformat(date)
    return f"{d.strftime('%A')} {d.day} {d.strftime('%B %Y')}"


def short_label(date):
    d = dt.date.fromisoformat(date)
    return f"{d.strftime('%b')} {d.day}"


def plan_row(plan, date):
    for r in plan.get('rows') or plan.get('sessions') or []:
        if r.get('date') == date:
            return r
    return None


def result_rows(results):
    """One row per decided item. Approval questions give one row per option. Questions with no votes are left out."""
    rows = []
    for q in results.get('questions', []):
        out = q['outcome']
        below = out.get('result') == 'below_quorum'
        counted = out.get('counted', out) if below else out
        kind = counted.get('result')
        if kind == 'no_votes':
            continue
        label = f"Q{q.get('n', '')}. {q['question']}".strip()
        if kind == 'approval':
            for o in counted.get('options', []):
                rows.append({'label': f"{label}: {o['label']}", 'yes': o['votes'],
                             'no': max(0, counted.get('answered', 0) - o['votes']), 'abstain': q.get('abstain', 0),
                             'outcome': 'below quorum' if below else OUTCOME[o['result']]})
            continue
        if kind in ('passed', 'not_passed', 'open_for_review'):
            yes, no = counted['yes'], counted['no']
        else:  # winner / tie on a choice question: show the leading option's votes against the rest
            opts = sorted(q.get('options', []), key=lambda o: -o['votes'])
            yes = opts[0]['votes'] if opts else 0
            no = sum(o['votes'] for o in opts[1:])
            if kind == 'winner':
                label = f"{label}: {counted.get('label', '')}"
        rows.append({'label': label, 'yes': yes, 'no': no, 'abstain': q.get('abstain', 0),
                     'outcome': 'below quorum' if below else OUTCOME[kind]})
    return rows


def results_slide(ballot_json, previous_slug, prev_date):
    results = ballot_json.get('results')
    if not results or ballot_json.get('ballot', {}).get('status') != 'published':
        return None
    rows = result_rows(results)
    if not rows:
        return None
    q = results.get('quorum')
    foot = f"{results.get('voters', 0)} people voted."
    if q:
        foot += f" Quorum {q['required']} of {q['votingBody']}: {'met' if q['met'] else 'not met'}."
    adopted = [r['label'] for r in rows if r['outcome'] == 'adopted']
    notes = (f"Results of the {short_label(prev_date)} ballot ({previous_slug}). {foot} "
             + (f"Adopted: {'; '.join(adopted)}. " if adopted else 'Nothing was adopted. ')
             + 'Open for review items come back to the room; the full record is on the session page.')
    chunks = [rows[i:i + 8] for i in range(0, len(rows), 8)]
    slides = []
    for k, chunk in enumerate(chunks):
        slides.append({'type': 'results', 'kicker': 'Last week\'s ballot',
                       'title': f"Results of the {short_label(prev_date)} ballot" + (f" ({k + 1}/{len(chunks)})" if len(chunks) > 1 else ''),
                       'questions': chunk, 'footer': foot, 'notes': notes})
    return slides


PEOPLE_URL = 'desirableproperties.org/people'


def introductions_slide():
    """Standing slot at the start of every session (Daveed, 14 Dec 2026). What people say here goes on /people."""
    return {'type': 'bullets', 'kicker': 'Introductions', 'title': "Who's here",
            'bullets': ['New today? 30 seconds: who you are and what brings you',
                        'Been here before? Share anything that has changed for you',
                        'Then pick the next person',
                        f'Read everyone\'s introductions at {PEOPLE_URL}'],
            'notes': ('Open with introductions. Anyone new gets 30 seconds to say who they are and what brings them, '
                      'then picks the next person. People who have been here before can share anything that has '
                      'changed for them: a new role, a project, a move. After the meeting the introductions page at '
                      f'{PEOPLE_URL} is updated from the transcript, with only what people said; anyone can correct '
                      'or remove their own entry there.')}


NOTES_URL = 'desirableproperties.org/send-a-note'
NOTE_CHARS = 150


def _who(n):
    return n.get('name') or 'Anonymous'


def _plain(text):
    """People's own words, made safe for render_deck's checks (no em dashes, no placeholder markers)."""
    t = ' '.join((text or '').replace('\u2014', ', ').split())
    return t.replace('[PLACEHOLDER', '(placeholder').replace('[placeholder', '(placeholder')


def _clip(text, k=NOTE_CHARS):
    t = _plain(text)
    return t if len(t) <= k else t[:k - 3].rsplit(' ', 1)[0] + '...'


def notes_slides(notes_json):
    """'Notes from the community' (Daveed, 14 Dec 2026): notes people sent at /send-a-note, waiting to be read aloud
    or posted in chat, three to a slide, in the order they came. The full text of each is in the speaker notes. The
    deck is built before the meeting, so the slide also points at the live list for notes that came in later."""
    notes = [n for n in (notes_json or {}).get('notes', []) if n.get('status') == 'waiting' and n.get('body')]
    if not notes:
        return []
    chunks = [notes[i:i + 3] for i in range(0, len(notes), 3)]
    slides = []
    for k, chunk in enumerate(chunks):
        bullets = [f"{'Read aloud' if n.get('mode') == 'read' else 'For the chat'}, from {_plain(_who(n))}: {_clip(n['body'])}" for n in chunk]
        if k == len(chunks) - 1:
            bullets.append(f'Later notes and ticking off: {NOTES_URL}')
        notes_text = ' '.join(
            f"Note {k * 3 + i + 1}, {'read it aloud' if n.get('mode') == 'read' else 'post it in the chat'}, from {_plain(_who(n))}: {_plain(n['body'])}"
            for i, n in enumerate(chunk))
        slides.append({'type': 'bullets', 'kicker': 'Notes from the community',
                       'title': "From people who couldn't be here" + (f' ({k + 1}/{len(chunks)})' if len(chunks) > 1 else ''),
                       'bullets': bullets,
                       'notes': (notes_text + f' Notes that came in after this deck was built are on {NOTES_URL}; '
                                 'tick each one off there once it is read or posted.')})
    return slides


def week_timeline(date):
    return {'type': 'visual', 'kicker': 'After today', 'title': 'How today becomes a ballot',
            'figure': {'form': 'timeline', 'steps': [
                {'when': short_label(date), 'title': 'This meeting', 'text': 'Proposals and seconds go on the draft ballot', 'state': 'now'},
                {'when': 'After host approval', 'title': 'Community review', 'text': '48 hours to comment', 'state': 'next'},
                {'when': 'Then', 'title': 'Council screening', 'text': '24 hours to object', 'state': 'later'},
                {'when': 'Then', 'title': 'Vote', 'text': '72 hours, results next session', 'state': 'later'}]},
            'notes': ('What happens after this meeting. The draft ballot is built from what was proposed and seconded here. '
                      'Once the host approves the draft, the community review runs 48 hours, the interim council '
                      'screens for 24 hours, and the vote runs 72 hours. Results open the next session.')}


def build(date, plan, ballot_json, previous_slug, prev_date, topic=None, allow_unconfirmed=False, notes_json=None):
    row = plan_row(plan, date)
    confirmed = bool(row and row.get('status') == 'confirmed')
    if not confirmed and not allow_unconfirmed:
        raise SystemExit(3)
    subject = (row or {}).get('subject') or 'Subject not yet confirmed'
    slides = [{
        'type': 'title', 'kicker': f'DP Listening Session, {day_label(date)}', 'title': subject,
        'subtitle': '10:00 a.m. Pacific' + ('' if confirmed else '. Subject not yet confirmed by the host.'),
        'notes': f"Welcome to the DP listening session on {day_label(date)}. Today's subject: {subject}."
                 + ('' if confirmed else ' The subject is still to be confirmed.'),
    }]
    agenda = [{'label': 'Introductions: new people, and what has changed'}]
    res = results_slide(ballot_json, previous_slug, prev_date) if ballot_json else None
    if res:
        agenda.append({'label': f'Results of the {short_label(prev_date)} ballot'})
    community = notes_slides(notes_json)
    agenda.append({'label': subject})
    if community:
        agenda.append({'label': 'Notes from people who could not be here'})
    agenda += [{'label': 'Open floor: proposals and seconds'}, {'label': 'What happens next'}]
    slides.append({'type': 'agenda', 'title': 'Today', 'items': agenda,
                   'notes': 'Today: ' + '; '.join(a['label'] for a in agenda) + '.'})
    slides.append(introductions_slide())
    if res:
        slides += res
    slides.append({'type': 'section', 'kicker': 'Today\'s subject', 'title': subject,
                   'notes': f"Now to today's subject: {subject}."})
    for s in (topic or {}).get('slides', []):
        slides.append(s)
    # Notes from people who could not come lead into the open floor, so the room can answer them.
    slides += community
    slides.append({'type': 'bullets', 'kicker': 'Open floor', 'title': 'Your turn',
                   'bullets': ['Say what you think the book should say', 'Make a proposal; anyone can second it',
                               'A seconded proposal goes on the draft ballot'],
                   'notes': ('Open the floor. Anyone can make a proposal and anyone can second it. Seconded '
                             'proposals go on the draft ballot that the community reviews this week.')})
    slides.append(week_timeline(date))
    return {'title': f"DP Listening Session {short_label(date)} (draft)", 'date': date, 'slides': slides}


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--date', required=True)
    ap.add_argument('--previous-ballot', required=True, help='e.g. listening-2026-12-07')
    ap.add_argument('--topic')
    ap.add_argument('--site', default=SITE)
    ap.add_argument('--plan-file')
    ap.add_argument('--ballot-file')
    ap.add_argument('--notes-file')
    ap.add_argument('--allow-unconfirmed', action='store_true')
    a = ap.parse_args(argv)
    plan = json.load(open(a.plan_file)) if a.plan_file else fetch(f'{a.site}/api/session-plan')
    try:
        ballot = json.load(open(a.ballot_file)) if a.ballot_file else fetch(f'{a.site}/api/ballots/{a.previous_ballot}')
    except Exception as err:  # results are optional; the deck still builds and says nothing about them
        print(f'previous ballot unreadable: {err}', file=sys.stderr)
        ballot = None
    prev_date = a.previous_ballot.rsplit('-', 3)[-3:]
    prev_date = '-'.join(prev_date)
    topic = json.load(open(a.topic)) if a.topic else None
    try:
        notes = json.load(open(a.notes_file)) if a.notes_file else fetch(f'{a.site}/api/sessions/notes/{a.date}')
    except Exception as err:  # notes are optional; without them the deck has no notes slide
        print(f'notes unreadable: {err}', file=sys.stderr)
        notes = None
    try:
        spec = build(a.date, plan, ballot, a.previous_ballot, prev_date, topic, a.allow_unconfirmed, notes)
    except SystemExit:
        print(f'{a.date}: subject not confirmed; deck waits (use --allow-unconfirmed to build anyway)', file=sys.stderr)
        return 3
    json.dump(spec, sys.stdout, indent=1)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
