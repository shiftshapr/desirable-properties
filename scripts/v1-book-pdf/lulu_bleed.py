#!/usr/bin/env python3
"""Lulu's copy of the interior: the same pages, centered on paper 0.125 in larger on every side, so its bleed check passes.

  python3 lulu_bleed.py <interior.pdf> <interior-lulu.pdf>

Layout, page count and pictures are untouched; links are dropped, since this file is only for print.
"""
import sys
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, NameObject, RectangleObject, StreamObject

BLEED = 9  # points: 0.125 in
src, out = sys.argv[1:3]
w = PdfWriter(clone_from=PdfReader(src))
before, after = StreamObject(), StreamObject()
before.set_data(b'q 1 0 0 1 %d %d cm\n' % (BLEED, BLEED))
after.set_data(b'\nQ')
before, after = w._add_object(before), w._add_object(after)
for n, page in enumerate(w.pages, 1):
    box = page.mediabox
    if (float(box.left), float(box.bottom)) != (0, 0) or page.get('/Rotate'):
        sys.exit(f'STOP: page {n} does not start at 0,0')
    c = page.raw_get('/Contents')
    parts = list(c.get_object()) if isinstance(c.get_object(), ArrayObject) else [c]
    page[NameObject('/Contents')] = ArrayObject([before, *parts, after])
    width, height = float(box.width), float(box.height)
    full = RectangleObject((0, 0, width + 2 * BLEED, height + 2 * BLEED))
    trim = RectangleObject((BLEED, BLEED, width + BLEED, height + BLEED))
    for k in ('/MediaBox', '/CropBox', '/BleedBox'):
        page[NameObject(k)] = full
    for k in ('/TrimBox', '/ArtBox'):
        page[NameObject(k)] = trim
    page.pop('/Annots', None)
w.write(out)
print(f'{out}: {len(w.pages)} pages, {(width + 2 * BLEED) / 72} x {(height + 2 * BLEED) / 72} in')
