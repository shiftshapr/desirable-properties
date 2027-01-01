#!/usr/bin/env python3
"""The Kindle/e-reader file (EPUB 3) of The Layered Web, from the same book.html the PDF is made of.

  python3 epub.py --html <out>/book.html --cover <cover.jpg> --out <book.epub> --version 1.1 [--isbn 978...] [--date 2026-12-31]

One file per part, linked contents, and the source's words unchanged: the run stops if any part's words differ.
Check the result with `epubcheck`.
"""
import argparse, datetime, html, io, json, os, pathlib, re, sys, urllib.parse, uuid, zipfile
from bs4 import BeautifulSoup, Doctype
from PIL import Image

TITLE, SUBTITLE = 'The Layered Web', 'The Desirable Properties of a Meta-Layer'
CSS = """
body { margin: 0 4%; line-height: 1.5; }
h1, h2, h3, h4, .dp-label, .tp-title, .tp-sub { font-family: sans-serif; line-height: 1.25; }
h1 { font-size: 1.7em; margin: 1em 0 0.6em; } h2 { font-size: 1.3em; margin: 1.5em 0 0.5em; }
h3 { font-size: 1.1em; margin: 1.2em 0 0.4em; } h4 { font-size: 1em; margin: 1em 0 0.3em; }
h1, h2, h3, h4 { page-break-after: avoid; break-after: avoid; }
p { margin: 0 0 0.7em; } li { margin: 0.2em 0; } a { color: inherit; }
.dp-num { display: block; font-size: 1.5em; } .dp-label { font-size: 0.8em; text-transform: uppercase; margin-top: 1.5em; }
.chapter-sub { font-style: italic; } .caption, .rebuilt { font-size: 0.85em; }
figure { margin: 1em 0; text-align: center; } img { max-width: 100%; height: auto; }
blockquote { margin: 1em 0 1em 1em; padding-left: 0.8em; border-left: 2px solid #999; font-style: italic; }
table { border-collapse: collapse; width: 100%; font-size: 0.85em; } th, td { border-bottom: 1px solid #999; padding: 0.3em; text-align: left; vertical-align: top; }
pre { white-space: pre-wrap; font-size: 0.8em; } .signature { text-align: right; font-style: italic; }
.titlepage { text-align: center; padding-top: 20%; } .tp-title { font-size: 2em; font-weight: bold; } .tp-sub { font-size: 1.1em; margin: 0.5em 0 2em; }
.tp-edition { margin-top: 3em; } .toc ol, nav ol { list-style: none; padding: 0; } nav ol ol { padding-left: 1.2em; } .toc-id { display: inline-block; min-width: 3.2em; font-weight: bold; } .front .toc-id, .noid .toc-id { display: none; } .toc-part { font-weight: bold; margin-top: 1em; }
"""


ALT = json.loads(pathlib.Path(__file__).with_name('image-alt.json').read_text(encoding='utf-8'))


def describe(alt):
    """What the picture shows. The book's own alt text names only the chapter or the diagram; image-alt.json has the rest."""
    dp = re.match(r'Illustration for Desirable Property (DP\d+)\b', alt)
    if dp and dp[1] not in ALT:
        sys.exit(f'STOP: image-alt.json has no description for the {dp[1]} picture')
    text = ALT.get(dp[1] if dp else alt, alt)
    if not text.strip():
        sys.exit('STOP: a picture has no alternative text')
    return text


def words(text):
    return re.findall(r'\S+', text)


def page(title, body, kind=''):
    return ('<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" '
            'xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">\n<head><meta charset="utf-8"/>'
            f'<title>{html.escape(title)}</title><link rel="stylesheet" type="text/css" href="book.css"/></head>\n<body{kind}>\n{body}\n</body>\n</html>\n')


def build(args):
    soup = BeautifulSoup(open(args.html, encoding='utf-8').read(), 'html.parser')
    files, images, nav, where = {}, {}, [], {}
    sections = [s for s in soup.body.find_all('section', recursive=False) if 'cover' not in (s.get('class') or [])]
    for i, s in enumerate(sections):
        key = s.get('id') or (s.get('class') or ['part'])[0]
        s['data-file'] = f'{i + 1:02d}-{key}.xhtml'
        for el in [s, *s.find_all(id=True)]:
            if el.get('id'):
                if el['id'] in where:
                    sys.exit(f"STOP: the id {el['id']} is used twice")
                where[el['id']] = s['data-file']
    for s in sections:
        fname, key = s['data-file'], s.get('id') or 'titlepage'
        running = s.find(class_='running')
        for el in s.find_all(class_='toc-id'):
            if el.get_text(strip=True): el.insert_after('\u00a0 ')  # a real space: Kindle drops the CSS gap between number and title
        for el in s.find_all(class_=['running', 'tp-rule', 'toc-pg']):
            el.decompose()
        if key == 'edition-notice':
            for p in s.find_all('p'):
                if p.get_text().startswith('Paperback ISBN '):
                    p.decompose()  # the Kindle book names only its own ISBN
        before = words(s.get_text(' '))
        h1 = s.find('h1')
        num = h1.find(class_='dp-num') if h1 else None
        name = {'titlepage': 'Title page', 'edition-notice': 'About this edition'}.get(key)
        if not name:
            label = num.get_text() if num else ''
            rest = h1.get_text(' ').strip()[len(label):].strip()
            name = 'Introduction' if key == 'introduction' else (f'{label}: {rest}' if label else rest)
        subs = []
        for n, h in enumerate(s.find_all('h2')):
            h['id'] = h.get('id') or f'{key}-s{n + 1}'
            subs.append((h['id'], h.get_text(' ', strip=True)))
        for img in s.find_all('img'):
            src = urllib.parse.unquote(urllib.parse.urlparse(img['src']).path)
            if src not in images:
                im = Image.open(src)
                flat = Image.new('RGB', im.size, 'white')
                im = im.convert('RGBA'); flat.paste(im, mask=im.split()[3]); flat.thumbnail((1400, 1400))
                buf = io.BytesIO(); flat.save(buf, 'JPEG', quality=85)
                images[src] = (f'img{len(images) + 1:02d}.jpg', buf.getvalue())
            img['src'] = images[src][0]
            img['alt'] = describe(img.get('alt', ''))
        for a in s.find_all('a', href=True):
            if a['href'].startswith('#'):
                target = a['href'][1:]
                if target not in where:
                    sys.exit(f'STOP: {fname} links to #{target}, which is not in the book')
                a['href'] = where[target] + '#' + target
        del s['data-file']
        for el in [s, *s.find_all(True)]:
            for attr in [k for k in el.attrs if k.startswith('data-') or k in ('align', 'target')]:
                align = el.attrs.pop(attr)
                if attr == 'align':
                    el['style'] = f'text-align: {align}'
        body = s.decode(formatter='minimal')
        after = words(BeautifulSoup(body, 'html.parser').get_text(' '))
        if before != after:
            sys.exit(f'STOP: the words of {fname} changed')
        files[fname] = page(name, body)
        nav.append((fname, name, subs if key not in ('titlepage', 'edition-notice', 'contents') else [], key))
    ident = f'urn:isbn:{re.sub("[^0-9X]", "", args.isbn)}' if args.isbn else f'urn:uuid:{uuid.uuid5(uuid.NAMESPACE_URL, "https://desirableproperties.org/book/" + args.version)}'
    esc = html.escape
    li = lambda f, n, sub: (f'<li><a href="{f}">{esc(n)}</a>' + ('<ol>' + ''.join(f'<li><a href="{f}#{i}">{esc(t)}</a></li>' for i, t in sub) + '</ol>' if sub else '') + '</li>')
    contents = next(f for f, _, _, k in nav if k == 'contents')
    start = next(f for f, _, _, k in nav if k == 'introduction')
    files['nav.xhtml'] = page('Contents', '<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>' + ''.join(li(f, n, sub) for f, n, sub, _ in nav)
        + '</ol></nav>\n<nav epub:type="landmarks" hidden="hidden"><ol><li><a epub:type="cover" href="cover.xhtml">Cover</a></li>'
        + f'<li><a epub:type="toc" href="{contents}">Contents</a></li><li><a epub:type="bodymatter" href="{start}">Start</a></li></ol></nav>')
    files['cover.xhtml'] = page('Cover', f'<div style="text-align:center"><img src="cover.jpg" alt="Cover of {TITLE}: {SUBTITLE}"/></div>')
    points = ''.join(f'<navPoint id="n{i}" playOrder="{i}"><navLabel><text>{esc(n)}</text></navLabel><content src="{f}"/></navPoint>' for i, (f, n, _, _) in enumerate(nav, 1))
    files['toc.ncx'] = ('<?xml version="1.0" encoding="utf-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head>'
        f'<meta name="dtb:uid" content="{ident}"/></head><docTitle><text>{TITLE}</text></docTitle><navMap>{points}</navMap></ncx>')
    ids = {f: 'f' + re.sub(r'\W', '-', f) for f in files}
    items = ''.join(f'<item id="{ids[f]}" href="{f}" media-type="{"application/x-dtbncx+xml" if f.endswith("ncx") else "application/xhtml+xml"}"{" properties=" + chr(34) + "nav" + chr(34) if f == "nav.xhtml" else ""}/>\n' for f in files)
    items += ''.join(f'<item id="{n[:-4]}" href="{n}" media-type="image/jpeg"/>\n' for n, _ in images.values())
    now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    opf = f'''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">{ident}</dc:identifier>
<dc:title id="t1">{TITLE}: {SUBTITLE}</dc:title>
<dc:language>en</dc:language><dc:creator>{esc(args.author)}</dc:creator><dc:publisher>{esc(args.publisher)}</dc:publisher>
{f"<dc:date>{args.date}</dc:date>" if args.date else ""}
<dc:rights>Creative Commons Attribution 4.0 International (CC BY 4.0)</dc:rights>
<dc:description>Version {esc(args.version)} of {TITLE}: {SUBTITLE}.</dc:description>
<meta property="dcterms:modified">{now}</meta><meta name="cover" content="cover-image"/>
</metadata>
<manifest>
{items}<item id="cover-image" href="cover.jpg" media-type="image/jpeg" properties="cover-image"/>
<item id="css" href="book.css" media-type="text/css"/>
</manifest>
<spine toc="{ids['toc.ncx']}"><itemref idref="{ids['cover.xhtml']}" linear="no"/>{''.join(f'<itemref idref="{ids[f]}"/>' for f, *_ in nav)}</spine>
</package>
'''
    with zipfile.ZipFile(args.out, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('mimetype', 'application/epub+zip', zipfile.ZIP_STORED)
        z.writestr('META-INF/container.xml', '<?xml version="1.0"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
        z.writestr('OEBPS/content.opf', opf)
        z.writestr('OEBPS/book.css', CSS)
        z.write(args.cover, 'OEBPS/cover.jpg')
        for f, text in files.items():
            z.writestr('OEBPS/' + f, text)
        for n, data in images.values():
            z.writestr('OEBPS/' + n, data)
    print(f'Wrote {args.out}: {len(nav)} parts, {len(images)} pictures, {os.path.getsize(args.out) / 1e6:.1f} MB')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--html', required=True); p.add_argument('--cover', required=True); p.add_argument('--out', required=True)
    p.add_argument('--version', required=True); p.add_argument('--isbn', default=''); p.add_argument('--date', default='')
    p.add_argument('--author', default='Meta-Layer Initiative'); p.add_argument('--publisher', default='Bridgit DAO')
    build(p.parse_args())
