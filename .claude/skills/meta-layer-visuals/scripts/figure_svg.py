#!/usr/bin/env python3
"""Standalone meta-layer figures as SVG cards, in a named style (default: food-1).

One figure spec, the same JSON a session pad visual uses (challenge-site/src/lib/sessions/session-record.ts,
ConceptFigure), so a figure can move between the pad, the Monday deck and a stand-alone card unchanged:

    {"id": "gateway-tomato", "eyebrow": "...", "heading": "...", "caption": "...", "alt": "...",
     "figure": {"form": "flow", "steps": ["Heirloom tomato", "Basil", "..."]}}

Usage:
    python3 figure_svg.py SPEC.json OUT_DIR [--theme dark|light] [--style food-1]

SPEC.json holds one spec or a list. Writes OUT_DIR/<id>.svg per figure and refuses the whole run if any spec has a
problem (unknown form, wrong sizes, em dash, missing alt). Render PNGs and check overlaps with render_png.js.

Grown from the DP book diagram generator (gen.py / gen2.py, 5 Dec 2026, 53 figures).
"""
import html
import json
import math
import os
import re
import sys

# ------------------------------------------------------------------------------------------------- styles
# Each style is a set of tokens. Add a style here and in styles/<name>.md; forms only use token names.
STYLES = {
    'food-1': {
        'font': "'Bricolage Grotesque', 'Inter', system-ui, sans-serif",
        'dark': dict(surface='#1c241a', band='#1a2218', ink='#e7ecdf', muted='#a3ad9b', line='#334030',
                     leaf='#8cc47f', leafsoft='#25371f', seed='#ddb25e', seedsoft='#3a2f17', soil='#c79a6f',
                     soilsoft='#33261a', tomato='#e57a62', tomsoft='#3a221c', sky='#86b6d4', skysoft='#1f2f38',
                     onfill='#1f2a1c'),
        'light': dict(surface='#ffffff', band='#e6ebdc', ink='#1f2a1c', muted='#5b6656', line='#cfd6c3',
                      leaf='#3f7a3a', leafsoft='#d9e8cf', seed='#b8862b', seedsoft='#f2e4c4', soil='#6b4a2e',
                      soilsoft='#eadfd2', tomato='#c0462f', tomsoft='#f5dcd5', sky='#3c6f8f', skysoft='#d8e6ef',
                      onfill='#ffffff'),
    },
}

C = {}
FONT = ''
W = 1200
SOFT = {}
PAL = []


def use(style='food-1', theme='dark'):
    global FONT, PAL
    s = STYLES[style]
    C.clear()
    C.update(s[theme])
    FONT = s['font']
    SOFT.clear()
    SOFT.update({C['sky']: C['skysoft'], C['seed']: C['seedsoft'], C['leaf']: C['leafsoft'],
                 C['tomato']: C['tomsoft'], C['soil']: C['soilsoft'], C['muted']: C['band']})
    PAL[:] = [C['leaf'], C['seed'], C['sky'], C['soil'], C['tomato']]


use()


# ------------------------------------------------------------------------------------------------- primitives
def esc(s):
    return html.escape(str(s), quote=True)


def wrap(text, size, width, weight=500):
    k = 0.56 if weight >= 700 else 0.52
    maxc = max(4, int(width / (size * k)))
    out, cur = [], ''
    for w in str(text).split():
        if len(cur) + len(w) + (1 if cur else 0) <= maxc:
            cur = (cur + ' ' + w).strip()
        else:
            out.append(cur)
            cur = w
    if cur:
        out.append(cur)
    return out or ['']


def T(x, y, s, size=18, fill=None, weight=500, anchor='start', width=None, lh=1.25, italic=False):
    """Text, wrapped to width. Returns (svg, height)."""
    fill = fill or C['ink']
    lines = wrap(s, size, width, weight) if width else [str(s)]
    st = ' font-style="italic"' if italic else ''
    spans = ''.join(f'<tspan x="{x}" dy="{0 if i == 0 else size * lh:.1f}">{esc(l)}</tspan>' for i, l in enumerate(lines))
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" '
            f'text-anchor="{anchor}"{st}>{spans}</text>'), len(lines) * size * lh


def box(x, y, w, h, fill, stroke=None, r=16, sw=2, dash=None):
    s = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{r}" fill="{fill}"{s}{d}/>'


def _mid(color):
    return 'ah-' + color.lstrip('#')


def arrow(x1, y1, x2, y2, color=None, sw=3, dash=None):
    color = color or C['muted']
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return (f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="{sw}" '
            f'stroke-linecap="round"{d} marker-end="url(#{_mid(color)})"/>')


def arc(d, color=None, sw=3):
    color = color or C['muted']
    return (f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{sw}" stroke-linecap="round" '
            f'marker-end="url(#{_mid(color)})"/>')


def markers():
    out = []
    for c in ['muted', 'leaf', 'seed', 'tomato', 'sky', 'soil', 'ink']:
        col = C[c]
        out.append(f'<marker id="{_mid(col)}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" '
                   f'orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{col}"/></marker>')
    return '<defs>' + ''.join(out) + '</defs>'


def label(x):
    """A step may be a string or {label, sub}."""
    if isinstance(x, str):
        return x, ''
    return x.get('label', ''), x.get('sub', '')


# ------------------------------------------------------------------------------------------------- forms
# Each form takes the figure dict and returns (svg body, height). Bodies are drawn from y=0, x 56..W-56.

def f_growth(f):
    """1 -> ~100 -> ~10,000: one big seed, a grid, a dense field; optional contrast that does not multiply."""
    st = f['stages']
    con = f.get('contrast')
    n = len(st)
    area_w = (W - 112) - (220 if con else 0)
    cw = area_w / n
    b, cy, top = '', 150, 40
    for i, s in enumerate(st):
        x0 = 56 + i * cw
        cx = x0 + cw / 2
        cnt = s['count']
        if cnt <= 1:
            b += f'<ellipse cx="{cx:.1f}" cy="{cy}" rx="34" ry="25" fill="{C["seed"]}"/>'
        elif cnt <= 100:
            k = max(2, round(math.sqrt(cnt)))
            step = min(22, (cw - 80) / k, 200 / k)
            gx, gy = cx - step * (k - 1) / 2, cy - step * (k - 1) / 2
            for a in range(k):
                for c in range(k):
                    b += (f'<ellipse cx="{gx + a * step:.1f}" cy="{gy + c * step:.1f}" rx="{step * .37:.1f}" '
                          f'ry="{step * .27:.1f}" fill="{C["seed"]}"/>')
        else:
            k, step = 40, min(5.2, (cw - 60) / 40)
            gx, gy = cx - step * 20, cy - step * 20
            for a in range(k):
                for c in range(k):
                    op = 0.55 + ((a * 7 + c * 13) % 10) / 22
                    b += (f'<rect x="{gx + a * step:.1f}" y="{gy + c * step:.1f}" width="{step * .72:.1f}" '
                          f'height="{step * .72:.1f}" fill="{C["seed"]}" opacity="{op:.2f}"/>')
        b += T(cx, cy + 150, s['label'], 22, C['ink'], 800, 'middle')[0]
        if i < n - 1:
            b += arrow(x0 + cw - 26, cy, x0 + cw + 18, cy, C['muted'], 3)
    if con:
        xd = 56 + area_w + 20
        b += f'<line x1="{xd}" x2="{xd}" y1="{top}" y2="{cy + 120}" stroke="{C["line"]}" stroke-width="2" stroke-dasharray="6 6"/>'
        cx = xd + 110
        b += box(cx - 22, cy - 40, 44, 80, C['muted'], r=8)
        b += T(cx, cy + 150, con['label'], 20, C['muted'], 700, 'middle', width=190)[0]
    return b, cy + 170


def f_rings(f):
    """Concentric rings, innermost first; legend with notes on the right."""
    rs = f['rings']
    n = len(rs)
    cx, rmax, rmin = 300, 230, 62
    cy = rmax + 6
    b = ''
    radius = [rmin + (rmax - rmin) * i / max(1, n - 1) for i in range(n)]
    for i in reversed(range(n)):
        op = 1 if i == 0 else 0.35 + 0.5 * (n - i) / n
        fill = C['leaf'] if i == 0 else C['leafsoft']
        b += (f'<circle cx="{cx}" cy="{cy}" r="{radius[i]:.1f}" fill="{fill}" fill-opacity="{op:.2f}" '
              f'stroke="{C["leaf"]}" stroke-width="2"/>')
    for i, r in enumerate(rs):
        if i == 0:
            lines = wrap(r['label'], 20, 2 * rmin - 20, 800)
            for k, l in enumerate(lines):
                b += T(cx, cy + 7 - (len(lines) - 1) * 12 + k * 24, l, 20, C['onfill'], 800, 'middle')[0]
        else:
            y = cy - (radius[i] + radius[i - 1]) / 2 + 7
            b += T(cx, y, r['label'], 18, C['ink'], 800, 'middle')[0]
    y = 36
    lx = 640
    for i, r in enumerate(reversed(rs)):
        col = C['leaf'] if i == n - 1 else C['leafsoft']
        b += f'<circle cx="{lx}" cy="{y - 7}" r="10" fill="{col}" stroke="{C["leaf"]}" stroke-width="2"/>'
        t, h = T(lx + 24, y, r['label'], 20, C['ink'], 800, width=W - 56 - lx - 24)
        b += t
        if r.get('note'):
            t, h2 = T(lx + 24, y + h + 2, r['note'], 16, C['muted'], 600, width=W - 56 - lx - 24, lh=1.3)
            b += t
            h += h2 + 2
        y += h + 22
    return b, max(2 * rmax + 12, y)


def f_ladder(f):
    """Rungs from hardest (top) to easiest (bottom); bars 1-3; one rung marked start."""
    bar_col = {1: C['leaf'], 2: C['seed'], 3: C['tomato']}
    b, y = '', 0
    for r in f['rungs']:
        items = r.get('items') or []
        # chips flow right of the level column
        cx0, cmax = 56 + 250, W - 56 - (170 if r.get('start') else 24)
        rows, x, chips = 0, cx0, []
        for it in items:
            w = len(it) * 15 * 0.56 + 30
            if x + w > cmax and x > cx0:
                rows, x = rows + 1, cx0
            chips.append((x, rows, w, it))
            x += w + 8
        nh = (T(0, 0, r['note'], 15, width=cmax - cx0)[1] + 6) if r.get('note') else 0
        rh = 28 + (rows + 1) * 40 + nh + 4
        b += box(56, y, W - 112, rh, C['surface'] if C['surface'] != C['band'] else C['band'],
                 stroke=C['seed'] if r.get('start') else C['line'], r=14, sw=2.5 if r.get('start') else 1.5)
        for k in range(3):
            on = k < r['bars']
            b += box(80 + k * 13, y + rh / 2 - 13, 8, 26, bar_col[r['bars']] if on else C['line'], r=2)
        b += T(130, y + rh / 2 + 8, r['level'], 22, C['ink'], 800, width=170)[0]
        for (cx, row, w, it) in chips:
            cy = y + 18 + row * 40
            b += box(cx, cy, w, 32, C['leafsoft'], r=16)
            b += T(cx + w / 2, cy + 22, it, 15, C['ink'], 600, 'middle')[0]
        if r.get('note'):
            b += T(cx0, y + 18 + (rows + 1) * 40 + 14, r['note'], 15, C['muted'], 600, width=cmax - cx0, lh=1.3)[0]
        if r.get('start'):
            b += box(W - 56 - 160, y + rh / 2 - 17, 140, 34, C['leaf'], r=17)
            b += T(W - 56 - 90, y + rh / 2 + 6, 'START HERE', 14, C['onfill'], 800, 'middle')[0]
        y += rh + 12
    return b, y - 12


def f_flow(f):
    """2-9 steps joined by arrows, snaking into rows; first and last highlighted."""
    steps = [label(s) for s in f['steps']]
    n = len(steps)
    per_row = f.get('perRow') or min(n, 5 if n != 6 else 3)
    gap = 44
    bw = (W - 112 - gap * (per_row - 1)) / per_row
    hs = []
    for lab, sub in steps:
        h = 26 + len(wrap(lab, 19, bw - 32, 800)) * 23 + (len(wrap(sub, 15.5, bw - 32, 600)) * 20.2 + 8 if sub else 0) + 14
        hs.append(h)
    bh = max(hs)
    rows = math.ceil(n / per_row)
    b = ''
    for i, (lab, sub) in enumerate(steps):
        r, c = divmod(i, per_row)
        if r % 2 == 1:
            c = per_row - 1 - c
        x, y = 56 + c * (bw + gap), r * (bh + 56)
        edge = i in (0, n - 1)
        col = C['tomato'] if i == 0 else C['seed'] if i == n - 1 else C['leaf']
        b += box(x, y, bw, bh, SOFT[col] if edge else C['band'], stroke=col, r=18, sw=2.5)
        oy = (bh - hs[i]) / 2  # centre the text block in the box
        t, h = T(x + 16, y + oy + 36, lab, 19, col if edge else C['ink'], 800, width=bw - 32, lh=1.2)
        b += t
        if sub:
            b += T(x + 16, y + oy + 36 + h + 2, sub, 15.5, C['muted'], 600, width=bw - 32, lh=1.3)[0]
        if i < n - 1:
            r2, c2 = divmod(i + 1, per_row)
            if r2 % 2 == 1:
                c2 = per_row - 1 - c2
            if r2 == r:
                if c2 > c:
                    b += arrow(x + bw + 6, y + bh / 2, x + bw + gap - 8, y + bh / 2)
                else:
                    b += arrow(x - 6, y + bh / 2, x - gap + 8, y + bh / 2)
            else:
                b += arrow(x + bw / 2, y + bh + 6, x + bw / 2, y + bh + 48)
    return b, rows * bh + (rows - 1) * 56


def f_timeline(f):
    """2-6 dated steps; state done / now / next / later."""
    st = f['steps']
    n = len(st)
    x0, x1, y = 130, W - 130, 74
    sp = (x1 - x0) / (n - 1)
    b = f'<line x1="{x0}" x2="{x1}" y1="{y}" y2="{y}" stroke="{C["line"]}" stroke-width="6" stroke-linecap="round"/>'
    hmax = 0
    for i, s in enumerate(st):
        x = x0 + i * sp
        state = s['state']
        col = {'done': C['leaf'], 'now': C['seed'], 'next': C['sky'], 'later': C['muted']}[state]
        filled = state in ('done', 'now')
        b += (f'<circle cx="{x:.1f}" cy="{y}" r="{20 if state == "now" else 16}" fill="{col if filled else C["surface"]}" '
              f'stroke="{col}" stroke-width="4"/>')
        mark = {'done': '✓', 'now': '●'}.get(state, '')
        if mark:
            b += T(x, y + 7, mark, 18 if state == 'done' else 12, C['onfill'], 800, 'middle')[0]
        b += T(x, y - 36, s['when'].upper(), 15, col, 800, 'middle')[0]
        t, h = T(x, y + 52, s['title'], 19, C['ink'], 800, 'middle', width=sp - 20, lh=1.2)
        b += t
        if s.get('text'):
            t2, h2 = T(x, y + 52 + h + 2, s['text'], 14.5, C['muted'], 600, 'middle', width=sp - 20, lh=1.3)
            b += t2
            h += h2
        hmax = max(hmax, y + 52 + h)
    return b, hmax


def f_contrast(f):
    """Two panels (today vs proposed, before vs after), 1-5 items each."""
    pw, gap = (W - 112 - 56) / 2, 56
    b, panels, hmax = '', [], 0
    sides = ((f['left'], C['tomato'] if f.get('tone') == 'warn' else C['muted'], '×'), (f['right'], C['leaf'], '✓'))
    for k, (side, col, m) in enumerate(sides):
        x = 56 + k * (pw + gap)
        th, thh = T(x + 28, 46, side['title'], 24, col if col != C['muted'] else C['ink'], 800, width=pw - 56, lh=1.15)
        y = 46 + thh + (T(0, 0, side['sub'], 15)[1] + 4 if side.get('sub') else 0) + 26
        ts = T(x + 28, 46 + thh, side['sub'], 15, C['muted'], 700, width=pw - 56)[0] if side.get('sub') else ''
        rows = []
        for it in side['items']:
            t, h = T(x + 76, y, it, 18, C['ink'], 600, width=pw - 104, lh=1.25)
            rows.append(f'<circle cx="{x + 44}" cy="{y - 6}" r="14" fill="{col}"/>'
                        + T(x + 44, y, m, 16, C['surface'], 800, 'middle')[0] + t)
            y += h + 20
        panels.append((x, SOFT.get(col, C['band']), th + ts + ''.join(rows)))
        hmax = max(hmax, y)
    for x, soft, inner in panels:
        b += box(x, 0, pw, hmax, soft, stroke=C['line'] if soft == C['band'] else None, r=20, sw=1.5) + inner
    b += arrow(56 + pw + 10, hmax / 2, 56 + pw + gap - 10, hmax / 2, C['seed'], 4)
    return b, hmax


def f_loop(f):
    """A cycle of 3-6 steps around a circle, optional centre text."""
    steps = [label(s) for s in f['steps']]
    R = 200
    cx, cy = W / 2, R + 50
    b = f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="none" stroke="{C["line"]}" stroke-width="3"/>'
    n = len(steps)
    ga = 0.62 if n <= 4 else 0.5
    for i in range(n):
        a1 = -math.pi / 2 + i * 2 * math.pi / n + ga
        a2 = -math.pi / 2 + (i + 1) * 2 * math.pi / n - ga
        b += arc(f'M{cx + R * math.cos(a1):.1f},{cy + R * math.sin(a1):.1f} A{R},{R} 0 0 1 '
                 f'{cx + R * math.cos(a2):.1f},{cy + R * math.sin(a2):.1f}', C['muted'], 4)
    for i, (name, sub) in enumerate(steps):
        a = -math.pi / 2 + i * 2 * math.pi / n
        x, y = cx + R * math.cos(a), cy + R * math.sin(a)
        col = PAL[i % 5]
        bw = 244 if sub else 190
        b += box(x - bw / 2, y - 36, bw, 72, C['band'], stroke=col, r=36, sw=3)
        b += T(x, y - 4 if sub else y + 7, name, 20, col, 800, 'middle')[0]
        if sub:
            b += T(x, y + 19, sub, 13.5, C['muted'], 600, 'middle')[0]
    if f.get('center'):
        lines = wrap(f['center'], 18, 2 * R - 230, 700)
        for k, l in enumerate(lines):
            b += T(cx, cy - (len(lines) - 1) * 12 + k * 24 + 6, l, 18, C['ink'], 700, 'middle')[0]
    return b, 2 * R + 100


def f_columns(f):
    """2-4 columns of items, optionally joined left to right by arrows."""
    cols = f['columns']
    n = len(cols)
    arrows = f.get('arrows')
    gap = 36 if arrows else 20
    cw = (W - 112 - gap * (n - 1)) / n
    hmax, parts = 0, []
    for i, col in enumerate(cols):
        c = C[col.get('color') or ['seed', 'leaf', 'sky', 'soil'][i % 4]]
        x = 56 + i * (cw + gap)
        t, th = T(x + 18, 44, col['title'], 21, c, 800, width=cw - 36, lh=1.1)
        y = 44 + th + 8
        chips = ''
        for it in col['items']:
            lines = wrap(it, 16, cw - 56, 600)
            h = 18 + len(lines) * 20
            chips += box(x + 14, y, cw - 28, h, C['band'], stroke=C['line'], r=10, sw=1.5)
            chips += T(x + 28, y + 23, it, 16, C['ink'], 600, width=cw - 56)[0]
            y += h + 8
        hmax = max(hmax, y + 8)
        parts.append((x, c, t + chips))
    b = ''
    for x, c, inner in parts:
        b += box(x, 0, cw, hmax, SOFT.get(c, C['band']), r=18) + box(x, 0, cw, 6, c, r=3) + inner
    if arrows:
        for i in range(n - 1):
            ax = 56 + (i + 1) * (cw + gap) - gap + 4
            b += arrow(ax, hmax / 2, ax + gap - 10, hmax / 2)
    return b, hmax


def f_spec(f):
    """An object card: what a thing holds. title + fields [{name, desc}] in 1-2 columns."""
    col = C[f.get('color') or 'seed']
    fields = f['fields']
    ncol = 2 if len(fields) > 3 else 1
    cw = (W - 112 - 40 - 24 * (ncol - 1)) / ncol
    per = math.ceil(len(fields) / ncol)
    b = T(76, 48, f['title'], 22, col, 800)[0]
    ymax = 0
    for c in range(ncol):
        y = 88
        for fd in fields[c * per:(c + 1) * per]:
            x = 76 + c * (cw + 24)
            t, h = T(x + 16, y + 4, fd['name'], 17, C['ink'], 800, width=cw - 24)
            if fd.get('desc'):
                t2, h2 = T(x + 16, y + 4 + h, fd['desc'], 15.5, C['muted'], 600, width=cw - 24, lh=1.3)
                t += t2
                h += h2
            b += box(x, y - 14, 4, h + 2, col, r=2) + t
            y += h + 18
        ymax = max(ymax, y)
    body = box(56, 0, W - 112, ymax + 4, SOFT.get(col, C['band']), stroke=col, r=22, sw=2.5) + b
    return body, ymax + 4


def f_chain(f):
    """A vertical chain of links, each with what happens if it breaks."""
    head = f.get('head') or ['Link', 'If it breaks']
    b = T(96, 18, head[0], 15, C['muted'], 700)[0] + T(760, 18, head[1], 15, C['muted'], 700)[0]
    y, rows = 34, f['rows']
    for i, r in enumerate(rows):
        h = 62
        b += box(96, y, 620, h, C['band'], stroke=C['leaf'], r=14, sw=2)
        b += T(116, y + (26 if r.get('desc') else 37), r['name'], 18, C['ink'], 800)[0]
        if r.get('desc'):
            b += T(116, y + 47, r['desc'], 14, C['muted'], 600)[0]
        b += arrow(722, y + h / 2, 752, y + h / 2, C['tomato'], 2.5, dash='3 5')
        b += box(760, y + 8, 384, h - 16, C['tomsoft'], r=12)
        b += T(778, y + h / 2 + 6, r['failure'], 16, C['tomato'], 700)[0]
        if i < len(rows) - 1:
            b += f'<line x1="72" x2="72" y1="{y + h / 2}" y2="{y + h + 12 + h / 2}" stroke="{C["leaf"]}" stroke-width="4"/>'
        b += f'<circle cx="72" cy="{y + h / 2}" r="9" fill="{C["leaf"]}"/>'
        y += h + 12
    return b, y - 12


FORMS = {'growth': f_growth, 'rings': f_rings, 'ladder': f_ladder, 'flow': f_flow, 'timeline': f_timeline,
         'contrast': f_contrast, 'loop': f_loop, 'columns': f_columns, 'spec': f_spec, 'chain': f_chain}
# Forms the session pad (ConceptVisual.tsx) and the deck (render_deck.py) also draw. The rest are card-only.
SHARED_FORMS = {'growth', 'rings', 'ladder', 'flow', 'timeline', 'contrast'}


# ------------------------------------------------------------------------------------------------- checks
def _strings(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, dict):
        for v in o.values():
            yield from _strings(v)
    elif isinstance(o, list):
        for v in o:
            yield from _strings(v)


PLACEHOLDER = re.compile(r'\b(TODO|TBD|lorem|ipsum|XXX)\b|\?\?\?', re.I)


def problems(spec):
    p = []
    sid = spec.get('id', '?')
    if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', str(spec.get('id', ''))):
        p.append(f'{sid}: id must be a lowercase slug')
    for k in ('heading', 'alt', 'caption'):
        if not spec.get(k):
            p.append(f'{sid}: missing {k}')
    for s in _strings(spec):
        if '\u2014' in s:
            p.append(f'{sid}: em dash in {s[:40]!r}')
        if PLACEHOLDER.search(s):
            p.append(f'{sid}: placeholder text in {s[:40]!r}')
    f = spec.get('figure') or {}
    form = f.get('form')
    if form not in FORMS:
        return p + [f'{sid}: unknown form {form!r} (have {sorted(FORMS)})']

    def n_between(key, lo, hi, what=None):
        v = f.get(key) or []
        if not lo <= len(v) <= hi:
            p.append(f'{sid}: {form} needs {lo}-{hi} {what or key}')
        return v

    if form == 'growth':
        for s in n_between('stages', 2, 4):
            if not isinstance(s.get('count'), (int, float)) or not s.get('label'):
                p.append(f'{sid}: growth stage needs count and label')
    elif form == 'rings':
        for r in n_between('rings', 2, 5):
            if len(r.get('label', '')) > 30 or len(r.get('note', '')) > 40:
                p.append(f'{sid}: ring label over 30 or note over 40 characters')
    elif form == 'ladder':
        rungs = n_between('rungs', 2, 5)
        if sum(1 for r in rungs if r.get('start')) != 1:
            p.append(f'{sid}: ladder needs exactly one start rung')
        for r in rungs:
            if r.get('bars') not in (1, 2, 3) or not r.get('level'):
                p.append(f'{sid}: ladder rung needs level and bars 1-3')
    elif form == 'flow':
        n_between('steps', 2, 9)
    elif form == 'timeline':
        for s in n_between('steps', 2, 6):
            if s.get('state') not in ('done', 'now', 'next', 'later') or not s.get('when') or not s.get('title'):
                p.append(f'{sid}: timeline step needs when, title and state done/now/next/later')
    elif form == 'contrast':
        for side in ('left', 'right'):
            sd = f.get(side) or {}
            if not sd.get('title') or not 1 <= len(sd.get('items') or []) <= 5:
                p.append(f'{sid}: contrast {side} needs a title and 1-5 items')
    elif form == 'loop':
        n_between('steps', 3, 6)
    elif form == 'columns':
        for c in n_between('columns', 2, 4):
            if not c.get('title') or not 1 <= len(c.get('items') or []) <= 8:
                p.append(f'{sid}: column needs a title and 1-8 items')
    elif form == 'spec':
        if not f.get('title'):
            p.append(f'{sid}: spec needs a title')
        n_between('fields', 2, 10)
    elif form == 'chain':
        for r in n_between('rows', 2, 7):
            if not r.get('name') or not r.get('failure'):
                p.append(f'{sid}: chain row needs name and failure')
    return p


# ------------------------------------------------------------------------------------------------- card
def card(spec):
    """Card frame: eyebrow, heading, figure body, rule, caption."""
    body, body_h = FORMS[spec['figure']['form']](spec['figure'])
    top = 56
    eb = T(56, top + 8, spec.get('eyebrow', '').upper(), 15, C['seed'], 700)[0] if spec.get('eyebrow') else ''
    hd, hh = T(56, top + 52, spec['heading'], 38, C['ink'], 800, width=W - 112, lh=1.12)
    by = top + 52 + hh - 4
    cap, ch = T(56, by + body_h + 40, spec['caption'], 17, C['muted'], 500, width=W - 112, lh=1.4)
    H = int(by + body_h + 40 + ch + 36)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" '
            f'aria-label="{esc(spec["alt"])}" font-family="{esc(FONT)}">'
            f'<title>{esc(spec["heading"])}</title><desc>{esc(spec["alt"])}</desc>{markers()}'
            f'{box(0, 0, W, H, C["surface"], r=28)}{eb}{hd}<g transform="translate(0,{by:.0f})">{body}</g>'
            f'<line x1="56" x2="{W - 56}" y1="{by + body_h + 14:.0f}" y2="{by + body_h + 14:.0f}" '
            f'stroke="{C["line"]}" stroke-width="2"/>{cap}</svg>')


def body_svg(spec, pad=24):
    """Only the figure, no eyebrow, heading or caption, for hosts that set those as HTML (Gov Hub pad sections).
    The viewBox is cropped to the drawn area so the figure fills the column it sits in."""
    body, body_h = FORMS[spec['figure']['form']](spec['figure'])
    x0, w, h = 56 - pad, W - 112 + 2 * pad, body_h + 2 * pad
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {-pad} {w} {h:.0f}" role="img" '
            f'aria-label="{esc(spec["alt"])}" font-family="{esc(FONT)}"><desc>{esc(spec["alt"])}</desc>{markers()}'
            f'<rect x="{x0}" y="{-pad}" width="{w}" height="{h:.0f}" rx="20" fill="{C["surface"]}"/>{body}</svg>')


def main(argv):
    args = [a for a in argv if not a.startswith('--')]
    opts = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '') for a in argv if a.startswith('--'))
    if len(args) < 2:
        print(__doc__)
        return 2
    # allow "--theme light" as two args too
    for k in ('theme', 'style'):
        if k in opts and not opts[k] and f'--{k}' in argv:
            i = argv.index(f'--{k}')
            opts[k] = argv[i + 1]
            if argv[i + 1] in args:
                args.remove(argv[i + 1])
    use(opts.get('style') or 'food-1', opts.get('theme') or 'dark')
    specs = json.load(open(args[0]))
    specs = specs if isinstance(specs, list) else [specs]
    errs = [e for s in specs for e in problems(s)]
    if errs:
        print('Refused:\n  ' + '\n  '.join(errs), file=sys.stderr)
        return 1
    os.makedirs(args[1], exist_ok=True)
    for s in specs:
        with open(os.path.join(args[1], s['id'] + '.svg'), 'w') as fh:
            fh.write(card(s))
        print(os.path.join(args[1], s['id'] + '.svg'))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
