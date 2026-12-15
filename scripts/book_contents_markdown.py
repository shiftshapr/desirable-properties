#!/usr/bin/env python3
"""Print the book's Contents page as Markdown, built the way viewer.htm builds /viewer/contents.

Rules (viewer.htm, contentsGroups / contentsTitle): every rail in json/sources-sat.json except the cover, in
manifest order; front matter is everything before the first DP chapter, then the Desirable Properties, then
anything after them. DP lines carry the one-line tagline from assets/data/desirable-properties.json.

This Markdown is the text of the Contents document on Gov Hub, where the Version 1.1 steering committee (the DP
council) reviews and edits proposals for it like any other front-matter document (owner, 11 Dec 2026). An
accepted change to the Contents is carried into sources-sat.json (order, titles, rails) by hand.

    python3 scripts/book_contents_markdown.py > /tmp/contents.md
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

BOOK = Path(__file__).resolve().parent.parent / 'desirableproperties-book'

FIXED_TITLES = {
    'book_cover': 'Cover',
    'foreword': 'Foreword by Vint Cerf',
    'about': 'About This Digital Monument',
    'ml-draft-026': 'Introduction',
}


def rail_title(rail: dict) -> str:
    key = rail.get('railKey') or ''
    if key in FIXED_TITLES:
        return FIXED_TITLES[key]
    return re.sub(r'^DP\d+\s*[–\-:]\s*', '', rail.get('label') or key, flags=re.I)


def taglines(book: Path) -> dict:
    path = book / 'assets' / 'data' / 'desirable-properties.json'
    try:
        data = json.loads(path.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {}
    return {str(x.get('id', '')).upper(): str(x.get('landing_title') or '')
            for x in data.get('desirable_properties') or [] if isinstance(x, dict)}


def groups(rails: list) -> list:
    rails = [r for r in rails if r.get('railKey') != 'book_cover']
    dp_idx = [i for i, r in enumerate(rails) if r.get('dp')]
    if not dp_idx:
        return [('', rails)]
    first, last = dp_idx[0], dp_idx[-1]
    out = [('Front matter', rails[:first]), ('The Desirable Properties', rails[first:last + 1]),
           ('Back matter', rails[last + 1:])]
    return [(h, rs) for h, rs in out if rs]


def contents_markdown(book: Path = BOOK) -> str:
    sources = json.loads((book / 'json' / 'sources-sat.json').read_text(encoding='utf-8'))
    rails = [r for r in sources.get('sources') or [] if isinstance(r, dict) and r.get('railKey')]
    tags = taglines(book)
    dp_count = sum(1 for r in rails if r.get('dp'))
    lines = ['# Contents', '',
             f'{dp_count} Desirable Properties, with the front matter that introduces them. '
             'Pick any chapter; each one stands on its own.', '']
    for heading, rs in groups(rails):
        if heading:
            lines += [f'## {heading}', '']
        for r in rs:
            dp = r.get('dp')
            title = rail_title(r)
            tag = tags.get(str(dp).upper(), '') if dp else ''
            item = f'- {dp}: {title}' if dp else f'- {title}'
            if tag:
                item += f' ({tag})'
            lines += [item, '']
    return '\n'.join(lines).rstrip() + '\n'


if __name__ == '__main__':
    sys.stdout.write(contents_markdown(Path(sys.argv[1]) if len(sys.argv) > 1 else BOOK))
