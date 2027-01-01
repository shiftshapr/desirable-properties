#!/usr/bin/env python3
"""Article images: briefs in, pictures out, made by ChatGPT through Baton.

    python3 article_images.py BRIEFS.json OUT --check            # check the briefs and write the prompts, make nothing
    python3 article_images.py BRIEFS.json OUT [--only id,id]     # make the pictures
    python3 article_images.py BRIEFS.json OUT --only id --retry "the door has letters on it"

BRIEFS.json holds {"article", "images": [...]} as in assets/article-images.json. Kinds:
  scene, personal, diagram   ChatGPT makes it (the matching lock from the private style file is added to the prompt)
  existing                   a real photo, a screenshot or a picture that exists already: placed, never made

Needs Baton on this machine, with ChatGPT signed in on a ChatGPT plan. When that isn't so, nothing is made and the exit
code is 3: the pictures wait, and the lines printed go into the draft. There is no other image maker here on purpose.
Exit codes: 0 done, 1 a picture failed, 2 the briefs need fixing, 3 waiting for Baton or ChatGPT.
"""
import argparse
import datetime
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
STYLES = ('$META_LAYER_ARTICLE_STYLE', os.path.join(HERE, '..', 'styles', 'luminous-civic.private.md'),
          '~/.claude/skills/meta-layer-visuals/SKILL.md')
MADE = ('scene', 'personal', 'diagram')
KINDS = MADE + ('existing',)
DASH = '\u2014'
PICTURES = ('.png', '.jpg', '.jpeg', '.webp')
LIMIT = re.compile(r'usage limit|rate limit|out of credits|credits? (are |is )?(exhausted|used up)|quota|daily budget', re.I)


def locks():
    """The style's own words. They are the owner's private guide, so the repo never holds them (styles/luminous-civic.md)."""
    for path in STYLES:
        path = os.path.expanduser(os.path.expandvars(path))
        if os.path.isfile(path):
            with open(path, encoding='utf-8') as fh:
                found = re.findall(r'^(Scene|Personal|Diagram) lock: (.+)$', fh.read(), re.M)
            return {k.lower(): v.strip() for k, v in found}
    return {}


def problems(doc):
    out, seen = [], set()
    images = doc.get('images') or []
    if not images:
        out.append('no images')
    if sum(bool(i.get('header')) for i in images) != 1:
        out.append('exactly one image must be the header')
    for n, i in enumerate(images, 1):
        who = i.get('id') or f'image {n}'
        if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', i.get('id') or ''):
            out.append(f'{who}: id must be lowercase letters, digits and hyphens')
        if i.get('id') in seen:
            out.append(f'{who}: id used twice')
        seen.add(i.get('id'))
        kind = i.get('kind')
        if kind not in KINDS:
            out.append(f'{who}: kind must be one of {", ".join(KINDS)}')
        for f in ('place', 'caption', 'alt') + (('scene',) if kind in MADE else ('source',)):
            if not str(i.get(f) or '').strip():
                out.append(f'{who}: missing {f}')
        if DASH in json.dumps(i, ensure_ascii=False):
            out.append(f'{who}: has an em dash')
        labels = i.get('labels') or []
        if kind == 'diagram' and not labels:
            out.append(f'{who}: a diagram needs its labels')
        if kind != 'diagram' and labels:
            out.append(f'{who}: only a diagram has labels')
        for label in labels:
            if len(label.split()) > 4:
                out.append(f'{who}: label "{label}" is over four words')
    return out


def prompt(image, lock, retry=''):
    name = image['id'] + '.png'
    wide = 'landscape 16:9 (about 1456 x 816)'
    lines = [f'Use your built-in image generation tool to make exactly one {wide} image, and save it as {name} in the '
             'current folder. Do not draw it with code, SVG, HTML or a plotting library. If you have no image '
             'generation tool, say so and stop.', '', f'Picture: {image["scene"].rstrip(".")}.']
    if image.get('layer'):
        lines.append(f'The luminous layer: {image["layer"].rstrip(".")}.')
    if image.get('camera'):
        lines.append(f'Light and camera: {image["camera"].rstrip(".")}.')
    if image['kind'] == 'diagram':
        lines.append('The only words in the picture are these labels, spelled exactly, each once, in this order: '
                     + '; '.join(f'"{x}"' for x in image['labels']) + '.')
        avoid = 'any other words, letters or numbers, logos, people'
    else:
        avoid = ('words, letters, numbers, logos, flags or brand marks anywhere, the likeness of any real person, '
                 'weapons, surveillance cameras, crypto symbols')
    lines.append('Leave out: ' + avoid + (', ' + image['avoid'].rstrip('.') if image.get('avoid') else '') + '.')
    lines += ['', 'Style lock: ' + lock]
    if retry:
        lines += ['', f'An earlier try had this problem, so fix it: {retry.rstrip(".")}.']
    return '\n'.join(lines)


def find_baton():
    for c in (os.environ.get('BATON_BIN'), shutil.which('baton'), '~/.local/bin/baton', '~/code/baton/.venv/bin/baton'):
        if c and os.access(os.path.expanduser(c), os.X_OK):
            return os.path.expanduser(c)
    return None


def not_ready(baton):
    """Why ChatGPT can't be asked from here, or '' when it can."""
    if not baton:
        return 'Baton is not on this machine'
    try:
        out = subprocess.run([baton, 'doctor'], capture_output=True, text=True, timeout=120, stdin=subprocess.DEVNULL).stdout
    except (OSError, subprocess.SubprocessError) as e:
        return f'Baton did not answer ({e})'
    line = next((x for x in out.splitlines() if x.startswith('- chatgpt')), '')
    if 'API key' in line:
        return 'ChatGPT is signed in with an API key, which is billed separately'
    if 'ready' not in line or 'ChatGPT plan' not in line:
        return 'ChatGPT is not signed in for Baton (' + (line[2:].strip() or 'no chatgpt line in baton doctor') + ')'
    return ''


def waiting(images, why):
    day = datetime.date.today().isoformat()
    print(f'WAITING: {why}. Nothing was made. Put these lines in the draft where the pictures belong:')
    for i in images:
        print(f'[IMAGE WAITING FOR CHATGPT THROUGH BATON, {day}: {i["id"]}. Caption: {i["caption"]}]')
    return 3


def save(path, text):
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(text)


def make(baton, image, text, out):
    """Ask once. Returns (file or None, ledger id, error)."""
    os.makedirs(os.path.join(out, 'work'), exist_ok=True)
    work = tempfile.mkdtemp(prefix=image['id'] + '-', dir=os.path.join(out, 'work'))
    p = subprocess.run([baton, 'ask', 'chatgpt', '-', '--out', work, '--channel', 'article-images', '--json'],
                       input=text, capture_output=True, text=True)
    try:
        rec = json.loads(p.stdout)
    except ValueError:
        return None, '', (p.stderr or p.stdout or f'exit {p.returncode}').strip()[-300:]
    if rec.get('status') != 'ok':
        return None, rec.get('id', ''), rec.get('reason') or rec.get('status') or 'unknown'
    files = [f for f in rec.get('output_files', []) if f.lower().endswith(PICTURES) and os.path.isfile(f)]
    if not files:
        return None, rec.get('id', ''), 'ChatGPT saved no picture: ' + (rec.get('output') or '')[:300]
    best = next((f for f in files if os.path.basename(f) == image['id'] + '.png'), files[0])
    final = os.path.join(out, image['id'] + os.path.splitext(best)[1].lower())
    if os.path.exists(final):  # keep the earlier try
        old = os.path.splitext(final)
        n = 1
        while os.path.exists(f'{old[0]}-try{n}{old[1]}'):
            n += 1
        os.replace(final, f'{old[0]}-try{n}{old[1]}')
    shutil.copyfile(best, final)
    return final, rec['id'], ''


def main(argv=None):
    a = argparse.ArgumentParser(description='Make article images with ChatGPT through Baton.')
    a.add_argument('briefs')
    a.add_argument('out')
    a.add_argument('--only', help='comma-separated ids')
    a.add_argument('--check', action='store_true', help='check the briefs and write the prompts, make nothing')
    a.add_argument('--retry', default='', help='what was wrong with the last try (use with --only and one id)')
    a = a.parse_args(argv)
    with open(a.briefs, encoding='utf-8') as fh:
        doc = json.load(fh)
    bad = problems(doc)
    only = [x for x in (a.only or '').split(',') if x]
    bad += [f'--only {x}: no such image' for x in only if x not in [i.get('id') for i in doc.get('images') or []]]
    if a.retry and len(only) != 1:
        bad.append('--retry needs --only with one id')
    lock = locks()
    if sorted(lock) != sorted(MADE):
        bad.append('the private style file is missing or has no Scene, Personal and Diagram lock: see styles/luminous-civic.md')
    if bad:
        print('Fix the briefs first:\n- ' + '\n- '.join(bad), file=sys.stderr)
        return 2
    todo = [i for i in doc['images'] if i['kind'] in MADE and (not only or i['id'] in only)]
    os.makedirs(a.out, exist_ok=True)
    for i in todo:
        save(os.path.join(a.out, i['id'] + '.prompt.txt'), prompt(i, lock[i['kind']], a.retry) + '\n')
    if a.check:
        print(f'{len(doc["images"])} briefs are fine, {len(todo)} to make. Prompts are in {a.out}.')
        return 0
    baton = find_baton()
    why = not_ready(baton)
    if why:
        return waiting(todo, why)
    path = os.path.join(a.out, 'manifest.json')
    manifest = {}
    if os.path.exists(path):
        with open(path, encoding='utf-8') as fh:
            manifest = json.load(fh)
    failed = 0
    for n, i in enumerate(todo):
        print(f'{i["id"]}: asking ChatGPT through Baton', flush=True)
        file, ledger, err = make(baton, i, prompt(i, lock[i['kind']], a.retry), a.out)
        manifest[i['id']] = {
            'file': os.path.basename(file) if file else '', 'status': 'look at it' if file else 'failed', 'error': err,
            'made_by': 'ChatGPT through Baton', 'baton_id': ledger, 'kind': i['kind'], 'header': bool(i.get('header')),
            'place': i['place'], 'caption': i['caption'], 'alt': i['alt'], 'labels': i.get('labels') or []}
        save(path, json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')
        print(f'  {file}' if file else f'  failed: {err}', flush=True)
        if err and LIMIT.search(err):
            return waiting(todo[n:], 'ChatGPT or Baton has reached its limit for now')
        failed += not file
    print('Now open every picture and look at it before it goes into a draft.')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
