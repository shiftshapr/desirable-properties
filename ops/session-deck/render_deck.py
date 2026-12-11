#!/usr/bin/env python3
"""Render a DP session deck spec (JSON) into a .pptx built only from native, editable shapes.

Daveed's rules (7 Dec 2026): deck visuals are always native Slides components (shapes, text boxes, connectors), never
flattened images; every slide has speaker notes; the look is the food-1 (RegenWorld Catalysis 1) lexicon that the
session pads use (challenge-site/src/components/sessions/ConceptVisual.tsx). The .pptx is uploaded to Google Drive
with conversion, so it opens as an editable Google Slides deck.

Usage: render_deck.py spec.json out.pptx      (exit 2 and a list of problems if the spec is invalid)
"""
from __future__ import annotations

import json
import math
import sys

from lxml import etree
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Pt

# Food-1 dark tokens (ConceptVisual.module.css).
C = {
    'bg': '141b13', 'surface': '1c241a', 'band': '1a2218', 'ink': 'e7ecdf', 'muted': 'a3ad9b', 'line': '334030',
    'leaf': '8cc47f', 'leaf_soft': '25371f', 'seed': 'ddb25e', 'seed_soft': '3a2f17', 'soil': 'c79a6f',
    'tomato': 'e57a62', 'sky': '86b6d4', 'dark_ink': '1f2a1c',
}
DISPLAY = 'Bricolage Grotesque'
BODY = 'Inter'
W, H = 1600, 900
SCALE = 12192000 / W

SLIDE_TYPES = {'title', 'section', 'bullets', 'statement', 'results', 'visual', 'agenda'}
FORMS = {'growth', 'rings', 'ladder', 'flow', 'timeline', 'contrast'}
STATES = {'done', 'now', 'next', 'later'}
OUTCOMES = {'adopted', 'not adopted', 'open for review', 'below quorum', 'tie'}


# ---------------------------------------------------------------------------------------------------- validation
def _strings(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, dict):
        for v in o.values():
            yield from _strings(v)
    elif isinstance(o, list):
        for v in o:
            yield from _strings(v)


def figure_problems(f, where):
    p = []
    form = f.get('form')
    if form not in FORMS:
        return [f'{where}: unknown figure form {form!r}']
    if form == 'growth':
        st = f.get('stages') or []
        if not 2 <= len(st) <= 4:
            p.append(f'{where}: growth needs 2-4 stages')
        for s in st:
            if not isinstance(s.get('count'), (int, float)) or not s.get('label'):
                p.append(f'{where}: growth stage needs count and label')
    elif form == 'rings':
        r = f.get('rings') or []
        if not 2 <= len(r) <= 5:
            p.append(f'{where}: rings needs 2-5 rings')
        for ring in r:
            if len(ring.get('label', '')) > 30 or len(ring.get('note', '')) > 30:
                p.append(f'{where}: ring label/note over 30 characters')
    elif form == 'ladder':
        r = f.get('rungs') or []
        if not 2 <= len(r) <= 5:
            p.append(f'{where}: ladder needs 2-5 rungs')
        if sum(1 for x in r if x.get('start')) != 1:
            p.append(f'{where}: ladder needs exactly one start rung')
        for x in r:
            if x.get('bars') not in (1, 2, 3):
                p.append(f'{where}: ladder bars must be 1-3')
    elif form == 'flow':
        if not 2 <= len(f.get('steps') or []) <= 9:
            p.append(f'{where}: flow needs 2-9 steps')
    elif form == 'timeline':
        st = f.get('steps') or []
        if not 2 <= len(st) <= 6:
            p.append(f'{where}: timeline needs 2-6 steps')
        for s in st:
            if s.get('state') not in STATES:
                p.append(f'{where}: timeline state must be one of {sorted(STATES)}')
    elif form == 'contrast':
        for side in ('left', 'right'):
            items = (f.get(side) or {}).get('items') or []
            if not (f.get(side) or {}).get('title') or not 1 <= len(items) <= 5:
                p.append(f'{where}: contrast {side} needs a title and 1-5 items')
    return p


def spec_problems(spec):
    p = []
    slides = spec.get('slides')
    if not isinstance(slides, list) or not slides:
        return ['spec has no slides']
    for i, s in enumerate(slides, 1):
        where = f'slide {i}'
        t = s.get('type')
        if t not in SLIDE_TYPES:
            p.append(f'{where}: unknown type {t!r}')
            continue
        if not str(s.get('notes', '')).strip():
            p.append(f'{where}: speaker notes are required on every slide')
        if t in ('title', 'section', 'bullets', 'results', 'visual', 'agenda') and not s.get('title'):
            p.append(f'{where}: title is required')
        if t == 'bullets' and not 1 <= len(s.get('bullets') or []) <= 6:
            p.append(f'{where}: bullets needs 1-6 bullets')
        if t == 'agenda' and not 1 <= len(s.get('items') or []) <= 7:
            p.append(f'{where}: agenda needs 1-7 items')
        if t == 'statement' and not s.get('quote'):
            p.append(f'{where}: statement needs a quote')
        if t == 'results':
            qs = s.get('questions') or []
            if not 1 <= len(qs) <= 8:
                p.append(f'{where}: results needs 1-8 questions')
            for q in qs:
                if q.get('outcome') not in OUTCOMES:
                    p.append(f'{where}: outcome must be one of {sorted(OUTCOMES)}')
                for k in ('yes', 'no', 'abstain'):
                    if not isinstance(q.get(k, 0), int) or q.get(k, 0) < 0:
                        p.append(f'{where}: {k} must be a whole number')
        if t == 'visual':
            p += figure_problems(s.get('figure') or {}, where)
        for text in _strings(s):
            if '—' in text:
                p.append(f'{where}: no em dashes ({text[:40]!r})')
            if '[PLACEHOLDER' in text.upper():
                p.append(f'{where}: placeholder text left in ({text[:40]!r})')
    return p


# ---------------------------------------------------------------------------------------------------- drawing
def e(v):
    return Emu(int(v * SCALE))


def rgb(h):
    return RGBColor.from_string(h.upper())


class Canvas:
    def __init__(self, slide):
        self.s = slide

    def text(self, x, y, w, h, t, size=24, color='ink', bold=False, font=BODY, align=PP_ALIGN.LEFT,
             anchor=MSO_ANCHOR.TOP, upper=False, spacing=None, lines=None):
        tb = self.s.shapes.add_textbox(e(x), e(y), e(w), e(h))
        tf = tb.text_frame
        tf.word_wrap = True
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
        tf.vertical_anchor = anchor
        for k, line in enumerate(lines if lines is not None else [t]):
            p = tf.paragraphs[0] if k == 0 else tf.add_paragraph()
            p.alignment = align
            r = p.add_run()
            r.text = line.upper() if upper else line
            r.font.size = Pt(size * 0.75)
            r.font.color.rgb = rgb(C.get(color, color))
            r.font.bold = bold
            r.font.name = font
            if spacing:
                r._r.get_or_add_rPr().set('spc', str(spacing))
        return tb

    def shape(self, kind, x, y, w, h, fill=None, line=None, lw=2, txt=None, size=22, tcolor='ink', bold=True,
              font=DISPLAY, radius=None, dash=False):
        sh = self.s.shapes.add_shape(kind, e(x), e(y), e(w), e(h))
        if fill:
            sh.fill.solid()
            sh.fill.fore_color.rgb = rgb(C.get(fill, fill))
        else:
            sh.fill.background()
        if line:
            sh.line.color.rgb = rgb(C.get(line, line))
            sh.line.width = Pt(lw * 0.75)
            if dash:
                sh.line.dash_style = 7
        else:
            sh.line.fill.background()
        if radius is not None and kind == MSO_SHAPE.ROUNDED_RECTANGLE:
            sh.adjustments[0] = radius
        sh.shadow.inherit = False
        if txt is not None:
            tf = sh.text_frame
            tf.word_wrap = True
            tf.margin_left = tf.margin_right = e(10)
            tf.margin_top = tf.margin_bottom = e(4)
            tf.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = tf.paragraphs[0]
            p.alignment = PP_ALIGN.CENTER
            r = p.add_run()
            r.text = txt
            r.font.size = Pt(size * 0.75)
            r.font.color.rgb = rgb(C.get(tcolor, tcolor))
            r.font.bold = bold
            r.font.name = font
        return sh

    def line(self, x1, y1, x2, y2, color='muted', lw=3, arrow=False, dash=False):
        c = self.s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, e(x1), e(y1), e(x2), e(y2))
        c.line.color.rgb = rgb(C.get(color, color))
        c.line.width = Pt(lw * 0.75)
        if dash:
            c.line.dash_style = 4
        if arrow:
            ln = c.line._get_or_add_ln()
            t = etree.SubElement(ln, qn('a:tailEnd'))
            t.set('type', 'triangle')
            t.set('w', 'med')
            t.set('len', 'med')
        return c


def background(slide):
    f = slide.background.fill
    f.solid()
    f.fore_color.rgb = rgb(C['bg'])


def header(cv, kicker, title, top=56):
    if kicker:
        cv.text(80, top, 1440, 30, kicker, size=20, color='leaf', bold=True, upper=True, spacing=300)
    cv.text(80, top + 38, 1440, 90, title, size=48, color='ink', bold=True, font=DISPLAY)


def footer(cv, s):
    if s.get('footer'):
        cv.text(80, 810, 1440, 60, s['footer'], size=22, color='muted')


# ---------------------------------------------------------------------------------------------------- figures
def fig_flow(cv, f, box):
    x0, y0, w, h = box
    steps = f['steps']
    n = len(steps)
    gap = 44
    bw = (w - gap * (n - 1)) / n
    bh = min(170, h)
    y = y0 + (h - bh) / 2
    size = 26 if n <= 4 else 22 if n <= 6 else 18
    for i, st in enumerate(steps):
        x = x0 + i * (bw + gap)
        edge = i in (0, n - 1)
        cv.shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y, bw, bh, fill='leaf' if edge else 'surface',
                 line='leaf', lw=2, txt=st, size=size, tcolor='dark_ink' if edge else 'ink', radius=0.16)
        if i:
            cv.line(x - gap + 6, y + bh / 2, x - 6, y + bh / 2, color='seed', lw=4, arrow=True)


def fig_rings(cv, f, box):
    x0, y0, w, h = box
    rings = f['rings']
    n = len(rings)
    cx, cy = x0 + w / 2, y0 + h / 2
    outer = min(w, h) / 2
    inner = outer * 0.3
    rad = [inner + (outer - inner) * i / (n - 1) for i in range(n)]
    for i in reversed(range(n)):
        r = rad[i]
        cv.shape(MSO_SHAPE.OVAL, cx - r, cy - r, 2 * r, 2 * r, fill='leaf' if i == 0 else 'leaf_soft',
                 line=None if i == 0 else 'leaf', lw=1.5)
    cv.text(cx - inner, cy - 24, 2 * inner, 48, rings[0]['label'], size=24, color='dark_ink', bold=True,
            font=DISPLAY, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    for i in range(1, n):
        band = (rad[i] + rad[i - 1]) / 2
        cv.text(cx - 220, cy - band - 16, 440, 30, rings[i]['label'], size=22, bold=True, font=DISPLAY,
                align=PP_ALIGN.CENTER)
        if rings[i].get('note'):
            cv.text(cx - 220, cy + band - 14, 440, 28, rings[i]['note'], size=17, color='muted',
                    align=PP_ALIGN.CENTER)


def fig_growth(cv, f, box):
    x0, y0, w, h = box
    stages = f['stages']
    n = len(stages)
    area = w - (220 if f.get('contrast') else 0)
    col = area / n
    cy = y0 + (h - 60) / 2
    for i, st in enumerate(stages):
        cx = x0 + col * i + col / 2
        cnt = st['count']
        if cnt <= 1:
            cv.shape(MSO_SHAPE.OVAL, cx - 34, cy - 24, 68, 48, fill='seed')
        else:
            side = 10 if cnt <= 100 else 16
            step = min(22 if cnt <= 100 else 15, (col - 40) / side)
            for a in range(side):
                for b in range(side):
                    cv.shape(MSO_SHAPE.OVAL if cnt <= 100 else MSO_SHAPE.RECTANGLE,
                             cx - side * step / 2 + a * step, cy - side * step / 2 + b * step,
                             step * 0.72, step * 0.55 if cnt <= 100 else step * 0.72, fill='seed')
        if i:
            cv.line(x0 + col * i - 20, cy, x0 + col * i + 20, cy, color='muted', lw=3, arrow=True)
        cv.text(cx - col / 2, y0 + h - 50, col, 40, st['label'], size=22, color='muted', bold=True, font=DISPLAY,
                align=PP_ALIGN.CENTER)
    if f.get('contrast'):
        cxx = x0 + area + 110
        cv.line(x0 + area + 10, y0, x0 + area + 10, y0 + h - 60, color='line', lw=2, dash=True)
        cv.shape(MSO_SHAPE.ROUNDED_RECTANGLE, cxx - 22, cy - 34, 44, 68, fill='muted', radius=0.2)
        cv.text(cxx - 100, y0 + h - 50, 200, 40, f['contrast']['label'], size=22, color='muted', bold=True,
                font=DISPLAY, align=PP_ALIGN.CENTER)


def fig_ladder(cv, f, box):
    x0, y0, w, h = box
    rungs = f['rungs']
    n = len(rungs)
    gap = 14
    rh = (h - gap * (n - 1)) / n
    bar_col = {1: 'leaf', 2: 'seed', 3: 'tomato'}
    for i, r in enumerate(rungs):
        y = y0 + i * (rh + gap)
        cv.shape(MSO_SHAPE.ROUNDED_RECTANGLE, x0, y, w, rh, fill='surface', line='seed' if r.get('start') else 'line',
                 lw=3 if r.get('start') else 1.5, radius=0.12)
        for b in range(3):
            cv.shape(MSO_SHAPE.ROUNDED_RECTANGLE, x0 + 24 + b * 22, y + rh / 2 - 14, 14, 28,
                     fill=bar_col[r['bars']] if b < r['bars'] else 'line', radius=0.3)
        cv.text(x0 + 110, y, 330, rh, r['level'], size=26, bold=True, font=DISPLAY, anchor=MSO_ANCHOR.MIDDLE)
        ix = x0 + 450
        for it in r.get('items', [])[:4]:
            iw = 48 + len(it) * 13
            cv.shape(MSO_SHAPE.ROUNDED_RECTANGLE, ix, y + rh / 2 - 22, iw, 44, fill='leaf_soft', txt=it, size=18,
                     tcolor='ink', bold=False, font=BODY, radius=0.5)
            ix += iw + 12
        if r.get('start'):
            cv.shape(MSO_SHAPE.ROUNDED_RECTANGLE, x0 + w - 190, y + rh / 2 - 22, 170, 44, fill='seed',
                     txt='Start here', size=18, tcolor='dark_ink', radius=0.5)


def fig_timeline(cv, f, box):
    x0, y0, w, h = box
    steps = f['steps']
    n = len(steps)
    col = w / n
    ly = y0 + 70
    cv.line(x0 + col / 2, ly, x0 + w - col / 2, ly, color='line', lw=4)
    fill = {'done': 'leaf', 'now': 'seed', 'next': 'surface', 'later': 'surface'}
    mark = {'done': '✓', 'now': '●', 'next': '', 'later': '→'}
    for i, st in enumerate(steps):
        cx = x0 + col * i + col / 2
        state = st['state']
        cv.shape(MSO_SHAPE.OVAL, cx - 30, ly - 30, 60, 60, fill=fill[state],
                 line='seed' if state == 'next' else 'line', lw=3, txt=mark[state] or str(i + 1), size=24,
                 tcolor='dark_ink' if state in ('done', 'now') else 'ink')
        cv.text(cx - col / 2 + 10, ly + 50, col - 20, 30, st['when'], size=18, color='seed', bold=True,
                align=PP_ALIGN.CENTER, upper=True, spacing=100)
        cv.text(cx - col / 2 + 10, ly + 84, col - 20, 70, st['title'], size=24, bold=True, font=DISPLAY,
                align=PP_ALIGN.CENTER)
        if st.get('text'):
            cv.text(cx - col / 2 + 10, ly + 160, col - 20, h - 240, st['text'], size=18, color='muted',
                    align=PP_ALIGN.CENTER)


def fig_contrast(cv, f, box):
    x0, y0, w, h = box
    gap = 40
    pw = (w - gap) / 2
    for k, (side, col) in enumerate(((f['left'], 'muted'), (f['right'], 'leaf'))):
        x = x0 + k * (pw + gap)
        cv.shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y0, pw, h, fill='surface', line=col, lw=3 if k else 1.5,
                 radius=0.06)
        cv.text(x + 32, y0 + 26, pw - 64, 50, side['title'], size=32, color=col if k else 'ink', bold=True,
                font=DISPLAY)
        cv.text(x + 32, y0 + 96, pw - 64, h - 120, '', size=28, lines=['•  ' + it for it in side['items']])
    cv.shape(MSO_SHAPE.RIGHT_ARROW, x0 + pw + 4, y0 + h / 2 - 18, gap - 8, 36, fill='seed')


FIGS = {'flow': fig_flow, 'rings': fig_rings, 'growth': fig_growth, 'ladder': fig_ladder,
        'timeline': fig_timeline, 'contrast': fig_contrast}


# ---------------------------------------------------------------------------------------------------- slides
def slide_title(cv, s):
    cv.shape(MSO_SHAPE.RECTANGLE, 0, 0, 24, H, fill='leaf')
    cv.text(110, 220, 1400, 34, s.get('kicker', ''), size=24, color='leaf', bold=True, upper=True, spacing=300)
    cv.text(110, 270, 1380, 260, s['title'], size=72, bold=True, font=DISPLAY)
    if s.get('subtitle'):
        cv.text(110, 560, 1380, 120, s['subtitle'], size=30, color='muted')
    footer(cv, s)


def slide_section(cv, s):
    cv.shape(MSO_SHAPE.OVAL, 1000, 190, 520, 520, fill='leaf_soft')
    cv.shape(MSO_SHAPE.OVAL, 1140, 330, 240, 240, fill='leaf')
    cv.text(110, 300, 1000, 34, s.get('kicker', ''), size=24, color='seed', bold=True, upper=True, spacing=300)
    cv.text(110, 350, 860, 200, s['title'], size=64, bold=True, font=DISPLAY)
    footer(cv, s)


def slide_bullets(cv, s):
    header(cv, s.get('kicker'), s['title'])
    y = 230
    bullets = s['bullets']
    bh = min(110, 540 / len(bullets))
    for b in bullets:
        cv.shape(MSO_SHAPE.OVAL, 90, y + 14, 18, 18, fill='seed')
        cv.text(130, y, 1380, bh - 8, b, size=28 if len(bullets) <= 4 else 24)
        y += bh
    footer(cv, s)


def slide_agenda(cv, s):
    header(cv, s.get('kicker'), s['title'])
    items = s['items']
    rh = min(80, 540 / len(items))
    for i, it in enumerate(items):
        y = 220 + i * rh
        label, when = (it.get('label'), it.get('when', '')) if isinstance(it, dict) else (it, '')
        cv.shape(MSO_SHAPE.OVAL, 90, y + 6, 46, 46, fill='leaf' if i == 0 else 'surface', line='leaf', lw=2,
                 txt=str(i + 1), size=20, tcolor='dark_ink' if i == 0 else 'ink')
        cv.text(160, y + 10, 1050, rh - 10, label, size=28)
        if when:
            cv.text(1240, y + 14, 280, rh - 10, when, size=22, color='seed', bold=True, align=PP_ALIGN.RIGHT)
    footer(cv, s)


def slide_statement(cv, s):
    cv.text(110, 150, 160, 200, '“', size=220, color='seed', bold=True, font=DISPLAY)
    if s.get('kicker'):
        cv.text(300, 170, 1200, 34, s['kicker'], size=22, color='leaf', bold=True, upper=True, spacing=300)
    cv.text(300, 220, 1200, 420, s['quote'], size=44, bold=True, font=DISPLAY)
    if s.get('attribution'):
        cv.text(300, 680, 1200, 40, s['attribution'], size=24, color='muted')
    footer(cv, s)


OUT_COL = {'adopted': 'leaf', 'not adopted': 'tomato', 'open for review': 'seed', 'below quorum': 'muted',
           'tie': 'sky'}


def slide_results(cv, s):
    header(cv, s.get('kicker'), s['title'])
    qs = s['questions']
    rh = min(110, 560 / len(qs))
    lx, bx, bw = 80, 760, 520
    for i, q in enumerate(qs):
        y = 210 + i * rh
        cv.text(lx, y + 4, 660, rh - 8, q['label'], size=26 if len(qs) <= 4 else 22 if len(qs) <= 6 else 19, anchor=MSO_ANCHOR.MIDDLE)
        total = max(1, q.get('yes', 0) + q.get('no', 0) + q.get('abstain', 0))
        x = bx
        bar_h = min(44, rh - 30)
        by = y + (rh - bar_h) / 2
        for key, col in (('yes', 'leaf'), ('no', 'tomato'), ('abstain', 'line')):
            v = q.get(key, 0)
            if v:
                ww = bw * v / total
                cv.shape(MSO_SHAPE.RECTANGLE, x, by, ww, bar_h, fill=col,
                         txt=str(v) if ww > 34 else None, size=16, tcolor='dark_ink' if key != 'abstain' else 'ink')
                x += ww
        cv.shape(MSO_SHAPE.ROUNDED_RECTANGLE, 1310, by - 2, 210, bar_h + 4, fill=OUT_COL[q['outcome']],
                 txt=q['outcome'].capitalize(), size=16, tcolor='dark_ink', radius=0.5)
    # legend
    lgx = bx
    for key, col in (('Yes', 'leaf'), ('No', 'tomato'), ('Abstain', 'line')):
        cv.shape(MSO_SHAPE.RECTANGLE, lgx, 180, 16, 16, fill=col)
        cv.text(lgx + 24, 174, 120, 26, key, size=18, color='muted')
        lgx += 140
    footer(cv, s)


def slide_visual(cv, s):
    header(cv, s.get('kicker'), s['title'])
    box = (110, 220, 1380, 520 if s.get('caption') else 580)
    if s['figure']['form'] == 'rings':
        box = (500, 210, 600, 560)
    FIGS[s['figure']['form']](cv, s['figure'], box)
    if s.get('caption'):
        cv.text(80, 800, 1440, 70, s['caption'], size=22, color='muted')


RENDER = {'title': slide_title, 'section': slide_section, 'bullets': slide_bullets, 'agenda': slide_agenda,
          'statement': slide_statement, 'results': slide_results, 'visual': slide_visual}


def render(spec, out_path):
    problems = spec_problems(spec)
    if problems:
        raise ValueError('\n'.join(problems))
    prs = Presentation()
    prs.slide_width = Emu(12192000)
    prs.slide_height = Emu(6858000)
    layout = prs.slide_layouts[6]
    for s in spec['slides']:
        slide = prs.slides.add_slide(layout)
        background(slide)
        RENDER[s['type']](Canvas(slide), s)
        slide.notes_slide.notes_text_frame.text = s['notes'].strip()
    prs.core_properties.title = spec.get('title', 'DP session deck')
    prs.save(out_path)
    return len(spec['slides'])


def main(argv):
    if len(argv) != 3:
        print(__doc__)
        return 64
    spec = json.load(open(argv[1]))
    try:
        n = render(spec, argv[2])
    except ValueError as err:
        print('deck spec refused:\n' + str(err), file=sys.stderr)
        return 2
    print(f'wrote {argv[2]} ({n} slides)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
