#!/usr/bin/env python3
"""cover-print.png (print-cover.mjs) as a one-page CMYK PDF at 600 dpi (or --dpi), exact to the inch.

  python3 cover_cmyk.py <dir> [--dpi 450]     (450 keeps the file under 10 MB; the printers ask for 300 or more)

Full grey replacement: the dark ground is mostly black ink, so no spot carries more than about 200% ink.
"""
import json, pathlib, sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
d = pathlib.Path(sys.argv[1])
size = json.loads((d / 'cover-print.json').read_text())
rgb = np.asarray(Image.open(d / 'cover-print.png').convert('RGB'), dtype=np.float32) / 255
light = rgb.max(axis=2, keepdims=True)
cmy = np.where(light > 0, (light - rgb) / np.maximum(light, 1e-6), 0)
cmyk = np.concatenate([cmy, 1 - light], axis=2)
ink = float(cmyk.sum(axis=2).max())
im = Image.fromarray((cmyk * 255 + 0.5).astype('uint8'), 'CMYK')
w, h = round(size['width'] * 600), round(size['height'] * 600)
if abs(im.width - w) > 6 or abs(im.height - h) > 6:
    sys.exit(f'STOP: the picture is {im.size}, expected about {(w, h)}')
dpi = int(sys.argv[sys.argv.index('--dpi') + 1]) if '--dpi' in sys.argv else 600
if dpi != 600:
    im = im.resize((round(im.width * dpi / 600), round(im.height * dpi / 600)), Image.LANCZOS)
jpg = d / 'cover-print.cmyk.jpg'
im.save(jpg, 'JPEG', quality=95 if dpi == 600 else 88, subsampling=0)
data = jpg.read_bytes()
W, H = size['width'] * 72, size['height'] * 72
draw = f'q {W:.4f} 0 0 {H:.4f} 0 0 cm /I Do Q'.encode()
invert = b'/Decode [1 0 1 0 1 0 1 0] ' if b'Adobe' in data[:400] else b''
objs = [b'<< /Type /Catalog /Pages 2 0 R >>', b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {W:.4f} {H:.4f}] /TrimBox [9 9 {W - 9:.4f} {H - 9:.4f}] /Contents 4 0 R /Resources << /XObject << /I 5 0 R >> >> >>'.encode(),
        b'<< /Length %d >>\nstream\n' % len(draw) + draw + b'\nendstream',
        b'<< /Type /XObject /Subtype /Image /Width %d /Height %d /ColorSpace /DeviceCMYK /BitsPerComponent 8 ' % im.size + invert
        + b'/Filter /DCTDecode /Length %d >>\nstream\n' % len(data) + data + b'\nendstream']
pdf, at = bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'), []
for i, o in enumerate(objs, 1):
    at.append(len(pdf)); pdf += b'%d 0 obj\n' % i + o + b'\nendobj\n'
x = len(pdf)
pdf += b'xref\n0 6\n0000000000 65535 f \n' + b''.join(b'%010d 00000 n \n' % a for a in at) + b'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % x
(d / 'cover-print.pdf').write_bytes(pdf)
jpg.unlink()
print(f"cover-print.pdf: {size['width']:.4f} x {size['height']} in, {len(pdf) / 1e6:.1f} MB, heaviest ink {ink * 100:.0f}%")
