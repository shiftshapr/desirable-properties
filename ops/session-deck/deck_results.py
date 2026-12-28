#!/usr/bin/env python3
"""Find a Monday's existing deck and put the ballot results into its waiting lines, changing nothing else.

Daveed, 27 Dec 2026: the pipeline uses the deck that already exists for a Monday (or the one Daveed chose) and never
makes a second one for the same date. weekly_deck.py calls this module before it builds anything.

What gets filled: lines that still hold "[PLACEHOLDER...]" and are a result or turnout line, for example
"Q1 result: [PLACEHOLDER]", "...? Result: [PLACEHOLDER]" or "Turnout: [PLACEHOLDER]. Quorum is 19 of 76.".
Also the ballot's own questions, where the slide holds "[PLACEHOLDER: question]", so a deck copied from last week gets
its questions and their results together (Daveed, 27 Dec 2026). Only on a slide that names the ballot's date.
Only the "[PLACEHOLDER...]" part is replaced, in place, so the line keeps its style. Every other placeholder (topic,
reading) and every other slide stays as it is. A line whose question can't be matched to the published ballot is left
alone and reported, so an old question never gets a new result. So is a ballot question the slide has no line for.

What it can see: box2's own Drive sign-in (scope drive.file) only sees files box2 made. Decks made by Claude or by
Daveed are invisible to it, so a service account that the "DP decks" folder is shared with (as Editor) does the
looking and the editing. Without that view this module says so, and weekly_deck.py makes no deck on a guess.
"""
from __future__ import annotations

import datetime as dt
import difflib
import re

SLIDES_MIME = 'application/vnd.google-apps.presentation'
DRIVE = 'https://www.googleapis.com/drive/v3/files'
SLIDES = 'https://slides.googleapis.com/v1/presentations'
FILE_FIELDS = 'id,name,webViewLink,createdTime,trashed,mimeType,capabilities(canEdit)'
TITLE = 'DP Listening Session'
PLACEHOLDER = re.compile(r'\[PLACEHOLDER[^\]]*\]', re.I)
QUESTION_HOLE = re.compile(r'\[PLACEHOLDER\s*:?\s*(?:the |ballot )*question[^\]]*\]', re.I)
RESULT_LINE = re.compile(r'\s*Q\s?(\d+)\b[^:]*result\s*:', re.I)
SAME_QUESTION = 0.75
MAX_AGE_DAYS = 90


class ReadBackError(RuntimeError):
    """The deck was written to, but doesn't hold exactly the old text plus the results."""


# ---------- which deck ----------

def short_label(date):
    return f"{date.strftime('%b')} {date.day}"


def is_deck_for(name, date, created=None):
    """True for "DP Listening Session Dec 28", with anything after the date except "(old)". The title has no year, so
    a file made more than MAX_AGE_DAYS before the session belongs to another year."""
    if not re.match(rf'{TITLE} {short_label(date)}(?!\d)', (name or '').strip(), re.I):
        return False
    if re.search(r'\(old\)', name, re.I):
        return False
    if created:
        made = dt.datetime.fromisoformat(created.replace('Z', '+00:00')).date()
        return made >= date - dt.timedelta(days=MAX_AGE_DAYS)
    return True


def deck_id(link):
    """The file id in a Google Slides link, or the id itself."""
    m = re.search(r'/d/([A-Za-z0-9_-]{20,})', link or '')
    if m:
        return m.group(1)
    if re.fullmatch(r'[A-Za-z0-9_-]{20,}', (link or '').strip()):
        return link.strip()
    raise ValueError('not a Google Slides link or file id')


def list_decks(s, date):
    """Every deck for the date that this sign-in can see."""
    q = f"name contains '{TITLE}' and mimeType = '{SLIDES_MIME}' and trashed = false"
    found, page = [], None
    while True:
        params = {'q': q, 'fields': f'nextPageToken,files({FILE_FIELDS})', 'pageSize': 200,
                  'supportsAllDrives': 'true', 'includeItemsFromAllDrives': 'true'}
        if page:
            params['pageToken'] = page
        r = s.get(DRIVE, params=params)
        r.raise_for_status()
        body = r.json()
        found += body.get('files', [])
        page = body.get('nextPageToken')
        if not page:
            return [f for f in found if is_deck_for(f.get('name'), date, f.get('createdTime'))]


def get_file(s, file_id):
    """The file, or None when this sign-in can't see it."""
    r = s.get(f'{DRIVE}/{file_id}', params={'fields': FILE_FIELDS, 'supportsAllDrives': 'true'})
    if r.status_code in (403, 404):
        return None
    r.raise_for_status()
    return r.json()


def find_deck(sessions, date, folder_id=None, chosen=None):
    """(verdict, files). Verdicts:
      'one'     exactly one deck; files[0]['_session'] can edit it
      'none'    there is none, and the DP decks folder is fully visible, so making one is safe
      'many'    more than one: change none of them
      'locked'  the deck is there, but no sign-in may edit it (or the chosen deck can't be opened)
      'blind'   none seen, but the folder can't be read in full, so there may be one
    sessions: [{'name', 'http', 'full'}]. 'full' marks a sign-in that sees files other people put in the folder."""
    if chosen:
        for s in sessions:
            f = get_file(s['http'], chosen)
            if f and not f.get('trashed'):
                if f.get('mimeType') == SLIDES_MIME and (f.get('capabilities') or {}).get('canEdit'):
                    return 'one', [dict(f, _session=s)]
        return 'locked', [{'id': chosen, 'name': 'the chosen deck',
                           'webViewLink': f'https://docs.google.com/presentation/d/{chosen}/edit'}]
    seen = {}
    for s in sessions:
        for f in list_decks(s['http'], date):
            old = seen.get(f['id'])
            if old is None or (not old['_can'] and (f.get('capabilities') or {}).get('canEdit')):
                seen[f['id']] = dict(f, _session=s, _can=bool((f.get('capabilities') or {}).get('canEdit')))
    files = list(seen.values())
    if len(files) > 1:
        return 'many', files
    if files:
        return ('one' if files[0]['_can'] else 'locked'), files
    sees_folder = folder_id and any(s.get('full') and get_file(s['http'], folder_id) for s in sessions)
    return ('none' if sees_folder else 'blind'), []


# ---------- what to write ----------

def clean(text):
    return ' '.join((text or '').replace('\u2014', ', ').split()).replace(' ,', ',')


def votes_text(q):
    o = q['outcome']
    counted = o.get('counted') or o
    if 'yes' in counted:
        text = f"{counted['yes']} Yes, {counted['no']} No"
    else:
        opts = sorted(q.get('options') or counted.get('options') or [], key=lambda x: -x['votes'])
        text = ', '.join(f"{clean(x['label'])} {x['votes']}" for x in opts if x.get('key') != 'abstain')
    if q.get('abstain'):
        text += f", {q['abstain']} abstain"
    return text


def result_text(q):
    """One question's published outcome in a line, from the ballot API's own verdict. Nothing is worked out here."""
    o = q['outcome']
    kind = o['result']
    if kind == 'no_votes' or (kind == 'below_quorum' and (o.get('counted') or {}).get('result') == 'no_votes'):
        return 'No votes'
    if kind == 'below_quorum':
        return f'Below quorum, carries on to next week ({votes_text(q)})'
    if kind in ('passed', 'not_passed', 'open_for_review'):
        word = {'passed': 'Passed', 'not_passed': 'Did not pass', 'open_for_review': 'Kept open for review'}[kind]
        return f'{word}, {votes_text(q)}'
    if kind == 'winner':
        return f"{clean(o['label'])} ({votes_text(q)})"
    if kind == 'tie':
        return f"Tie: {' and '.join(clean(x) for x in o.get('labels') or [])} ({votes_text(q)})"
    if kind == 'approval':
        groups = [('Passed', 'passed'), ('Kept open for review', 'open_for_review'), ('Did not pass', 'not_passed')]
        parts = []
        for word, key in groups:
            hit = [x for x in o['options'] if x['result'] == key]
            if hit:
                parts.append(f"{word}: " + ', '.join(f"{clean(x['label'])} {x['votes']}" for x in
                                                     sorted(hit, key=lambda x: -x['votes'])))
        return f"{'; '.join(parts)} (of {o['answered']} answers)"
    raise ValueError(f'unknown outcome {kind!r}')


def turnout_text(results):
    n = results['voters']
    text = f"{n} {'person' if n == 1 else 'people'} voted"
    q = results.get('quorum')
    if q:
        text += ', quorum met' if q['met'] else ', quorum not met'
    return text


# ---------- where to write it ----------

def u16(text):
    return len(text.encode('utf-16-le')) // 2


def text_boxes(elements):
    """(objectId, cellLocation or None, text body) for every text on a slide, groups and tables included."""
    for el in elements or []:
        if 'elementGroup' in el:
            yield from text_boxes(el['elementGroup'].get('children'))
        elif 'table' in el:
            for i, row in enumerate(el['table'].get('tableRows') or []):
                for j, cell in enumerate(row.get('tableCells') or []):
                    if cell.get('text'):
                        loc = cell.get('location') or {}
                        yield (el['objectId'], {'rowIndex': loc.get('rowIndex', i), 'columnIndex': loc.get('columnIndex', j)},
                               cell['text'])
        elif (el.get('shape') or {}).get('text'):
            yield el['objectId'], None, el['shape']['text']


def lines_of(body):
    """[(text, [index of each character])], one per line. Indexes are the Slides API's (UTF-16 units)."""
    lines, text, at = [], '', []
    for el in body.get('textElements') or []:
        run = el.get('textRun')
        if not run:
            continue
        i = el.get('startIndex', 0)
        for ch in run.get('content') or '':
            if ch in '\n\x0b':
                lines.append((text, at))
                text, at = '', []
            else:
                text += ch
                at.append(i)
            i += u16(ch)
    if text:
        lines.append((text, at))
    return lines


def norm(text):
    return re.sub(r'[^a-z0-9 ]+', '', clean(text).lower()).strip()


def same_question(shown, question):
    """The slide's wording against the ballot's. A shortened start or end of the question counts too."""
    a, b = norm(shown), norm(question)
    if not a or not b:
        return False
    if len(a) >= 25 and (a in b or b in a):
        return True
    return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio() >= SAME_QUESTION


def names_date(text, date):
    mon, full, d = date.strftime('%b'), date.strftime('%B'), date.day
    return bool(re.search(rf'\b(?:{mon}|{full})\.? {d}(?!\d)|(?<!\d){d} (?:{mon}|{full})\b', text, re.I))


def match_question(line, head, before, slide_lines, questions, on_topic):
    """The ballot question that a result belongs to, or None. `head` is the line up to the blank, `before` the line
    above it in the same box."""
    m = RESULT_LINE.match(line)
    if m:
        n = int(m.group(1))
        q = next((q for q in questions if q.get('n') == n), None)
        if not q:
            return None
        shown = [re.sub(rf'^\s*Q\s?{n}\s*[.:)]\s*', '', t, flags=re.I) for t in slide_lines
                 if re.match(rf'\s*Q\s?{n}\s*[.:)]', t, re.I)]
        if shown:
            return q if any(same_question(t, q['question']) for t in shown) else None
        return q if on_topic else None
    head = re.split(r'\b(?:result|winner)\s*:\s*$', head, flags=re.I)[0]
    for text in (head, before or ''):
        text = re.sub(r'^\s*(?:Q\s?)?\d+\s*[.:)]\s*', '', text, flags=re.I)
        hits = [q for q in questions if same_question(text, q['question'])]
        if len(hits) == 1:
            return hits[0]
        if text.strip():
            return None
    return None


def place_questions(rows, questions):
    """{(row, start of the blank): question} for a slide's "[PLACEHOLDER: question]" blanks, in slide order. The number
    comes from the line itself ("Q2. [...]", "2) [...]"), else from the "Q2 result:" line that follows it. With no
    numbers at all, blanks and questions pair up in order, and only when there are as many of one as of the other.
    A question is placed once; anything unsure is left out."""
    by_n = {q.get('n'): q for q in questions}
    blanks = [(i, m) for i, line in enumerate(rows) for m in QUESTION_HOLE.finditer(line)]
    numbers = []
    for k, (i, m) in enumerate(blanks):
        own = re.search(r'(?:^|\s)(?:Q\s?)?(\d+)\s*[.:)]\s*$', rows[i][:m.start()], re.I)
        stop = blanks[k + 1][0] if k + 1 < len(blanks) else len(rows)
        after = next((r for r in map(RESULT_LINE.match, rows[i + 1:stop]) if r), None)
        numbers.append(int(own.group(1)) if own else int(after.group(1)) if after else None)
    if blanks and not any(numbers) and len(blanks) == len(questions):
        numbers = [q.get('n') for q in questions]
    return {(i, m.start()): by_n[n] for (i, m), n in zip(blanks, numbers) if n in by_n and numbers.count(n) == 1}


def plan_edits(deck, results, prev_date):
    """(edits, left). An edit is one blank and its replacement; `left` are the ballot's blanks not matched. Pure."""
    edits, left = [], []
    questions = results.get('questions') or []
    for number, slide in enumerate(deck.get('slides') or [], 1):
        rows = [(oid, cell, k, line, at) for oid, cell, body in text_boxes(slide.get('pageElements'))
                for k, (line, at) in enumerate(lines_of(body))]
        on_topic = names_date(' \n '.join(r[3] for r in rows), prev_date)
        placed = place_questions([r[3] for r in rows], questions) if on_topic else {}

        def with_questions(i, line):
            """The line as it reads once its questions are in, to match results against."""
            for m in reversed(list(QUESTION_HOLE.finditer(line))):
                q = placed.get((i, m.start()))
                if q:
                    line = line[:m.start()] + clean(q['question']) + line[m.end():]
            return line
        reads = [with_questions(i, r[3]) for i, r in enumerate(rows)]
        found, turnouts = [], []
        for i, (oid, cell, k, line, at) in enumerate(rows):
            for h in PLACEHOLDER.finditer(line):
                edit = {'slide': number, 'objectId': oid, 'cell': cell, 'line': line,
                        'start': at[h.start()], 'end': at[h.end() - 1] + 1}
                if QUESTION_HOLE.fullmatch(h.group()):
                    q = placed.get((i, h.start()))
                    if q:
                        found.append(dict(edit, text=clean(q['question']), what=f"Q{q.get('n')} question"))
                    else:
                        left.append(edit)
                elif re.match(r'\s*turnout\b', line, re.I):
                    turnouts.append(dict(edit, text=turnout_text(results), what='Turnout'))
                elif re.search(r'\b(?:result|winner)\s*:\s*$', line[:h.start()], re.I):
                    head = reads[i][:len(reads[i]) - len(line[h.start():])]
                    q = match_question(line, head, reads[i - 1] if k else None, reads, questions, on_topic)
                    if q:
                        found.append(dict(edit, text=result_text(q), what=f"Q{q.get('n')}"))
                    else:
                        left.append(edit)
                # another kind of placeholder (topic, reading) isn't ours
        edits += found
        (edits if on_topic or found else left).extend(turnouts)
    return edits, left


def not_shown(deck, results, edits):
    """The ballot questions that no slide has a result for once the edits are in. Pure."""
    filled = {e['what'] for e in edits}
    if not filled:
        return []
    texts = [t for s in deck.get('slides') or [] for _, _, body in text_boxes(s.get('pageElements')) for t, _ in lines_of(body)]
    return [q for q in results.get('questions') or [] if f"Q{q.get('n')}" not in filled
            and not any(same_question(re.sub(r'^\s*(?:Q\s?)?\d+\s*[.:)]\s*', '', t, flags=re.I), q['question']) for t in texts)]


def requests_for(edits):
    """Slides batchUpdate requests, last position first so earlier indexes stay right. The new text goes in just after
    the first character of the placeholder, which gives it the placeholder's style; then the placeholder goes."""
    out = []
    for e in sorted(edits, key=lambda e: (e['objectId'], str(e['cell']), -e['start'])):
        base = {'objectId': e['objectId']}
        if e['cell']:
            base['cellLocation'] = e['cell']
        s, end, n = e['start'], e['end'], u16(e['text'])

        def cut(a, b):
            return {'deleteText': {**base, 'textRange': {'type': 'FIXED_RANGE', 'startIndex': a, 'endIndex': b}}}
        out += [{'insertText': {**base, 'insertionIndex': s + 1, 'text': e['text']}}, cut(s + 1 + n, end + n), cut(s, s + 1)]
    return out


def all_text(deck):
    return {(s['objectId'], oid, str(cell)): '\n'.join(t for t, _ in lines_of(body))
            for s in deck.get('slides') or [] for oid, cell, body in text_boxes(s.get('pageElements'))}


def expected_text(deck, edits):
    """The text of every box once the edits are in, to compare with what the deck holds afterwards."""
    want = {}
    for s in deck.get('slides') or []:
        for oid, cell, body in text_boxes(s.get('pageElements')):
            mine = {e['start']: e for e in edits if e['objectId'] == oid and e['cell'] == cell}
            rows = []
            for t, at in lines_of(body):
                for m in reversed(list(PLACEHOLDER.finditer(t))):
                    e = mine.get(at[m.start()])
                    if e:
                        t = t[:m.start()] + e['text'] + t[m.end():]
                rows.append(t)
            want[(s['objectId'], oid, str(cell))] = '\n'.join(rows)
    return want


def read_deck(s, file_id):
    r = s.get(f'{SLIDES}/{file_id}', params={'fields': 'presentationId,title,revisionId,slides(objectId,pageElements)'})
    r.raise_for_status()
    return r.json()


def fill(s, file_id, results, prev_date, dry_run=False):
    """Fill one deck. Returns {'filled': [...], 'left': [...], 'missing': [...]}. With nothing waiting it writes nothing. The write is
    tied to the revision that was read, so an edit Daveed makes at the same moment stops it and the next run tries
    again. Raises if the deck afterwards isn't exactly the old text plus the results."""
    deck = read_deck(s, file_id)
    edits, left = plan_edits(deck, results, prev_date)
    out = {'filled': [f"{e['what']}: {e['text']}" for e in edits],
           'missing': [f"Q{q.get('n')}: {result_text(q)}" for q in not_shown(deck, results, edits)],
           'left': [f"slide {e['slide']}: {e['line'].strip()[:120]}" for e in left]}
    if not edits or dry_run:
        return out
    if not deck.get('revisionId'):
        raise RuntimeError('Google gave no revision for the deck, so nothing was written')
    r = s.post(f'{SLIDES}/{file_id}:batchUpdate',
               json={'requests': requests_for(edits), 'writeControl': {'requiredRevisionId': deck['revisionId']}})
    r.raise_for_status()
    if all_text(read_deck(s, file_id)) != expected_text(deck, edits):
        raise ReadBackError('the deck does not read as expected after filling; check it in version history')
    return out
