"""A small stand-in for the Drive and Slides APIs, so the tests run the job's real requests with no network."""
import copy
import re

SLIDES_MIME = 'application/vnd.google-apps.presentation'


def u16(t):
    return len(t.encode('utf-16-le')) // 2


def body(*runs):
    """A text body from styled runs: ('text', 'style')."""
    chars = [(c, st) for text, st in runs for c in text]
    if not chars or chars[-1][0] != '\n':
        chars.append(('\n', chars[-1][1] if chars else ''))
    return {'chars': chars}


def shape(oid, *runs):
    return {'objectId': oid, 'shape': {'text': body(*[(r, 'plain') if isinstance(r, str) else r for r in runs])}}


def slide(oid, *elements):
    return {'objectId': oid, 'pageElements': list(elements)}


def _render_body(b):
    """The API's shape: textElements with start and end indexes in UTF-16 units; the first start index is left out."""
    els, i = [{'endIndex': 1, 'paragraphMarker': {}}], 0
    run, st = '', None
    for c, s in b['chars'] + [(None, None)]:
        if run and (s != st or c is None or run.endswith('\n')):
            el = {'endIndex': i + u16(run), 'textRun': {'content': run, 'style': {'name': st}}}
            if i:
                el['startIndex'] = i
            els.append(el)
            i += u16(run)
            run = ''
        if c is not None:
            run, st = run + c, s
    return {'textElements': els}


def _render(node):
    if isinstance(node, dict):
        return _render_body(node) if 'chars' in node else {k: _render(v) for k, v in node.items()}
    return [_render(x) for x in node] if isinstance(node, list) else node


class Response:
    def __init__(self, status, data):
        self.status_code, self._data = status, data

    def json(self):
        return self._data

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError(f'HTTP {self.status_code}: {self._data}')


class Google:
    """Files and decks, shared by every sign-in."""

    def __init__(self):
        self.files, self.decks, self.revision, self.writes = {}, {}, 1, []

    def add(self, fid, name, slides=None, made_by='claude', parent='folder', created='2026-12-21T20:06:00Z', mime=SLIDES_MIME):
        self.files[fid] = {'id': fid, 'name': name, 'mimeType': mime, 'createdTime': created, 'trashed': False,
                           'webViewLink': f'https://docs.google.com/presentation/d/{fid}/edit', 'made_by': made_by, 'parent': parent}
        if slides is not None:
            self.decks[fid] = {'presentationId': fid, 'title': name, 'slides': slides}

    def find_body(self, fid, oid, cell):
        def walk(els):
            for el in els:
                if el['objectId'] == oid:
                    if cell:
                        return el['table']['tableRows'][cell['rowIndex']]['tableCells'][cell['columnIndex']]['text']
                    return el['shape']['text']
                hit = walk(el.get('elementGroup', {}).get('children', []))
                if hit:
                    return hit
        for s in self.decks[fid]['slides']:
            hit = walk(s['pageElements'])
            if hit:
                return hit
        raise KeyError(oid)

    @staticmethod
    def at(chars, index):
        i = 0
        for k, (c, _) in enumerate(chars):
            if i == index:
                return k
            i += u16(c)
        if i == index:
            return len(chars)
        raise RuntimeError(f'index {index} is not between two characters')

    def apply(self, fid, req):
        (kind, r), = req.items()
        b = self.find_body(fid, r['objectId'], r.get('cellLocation'))
        if kind == 'insertText':
            k = self.at(b['chars'], r['insertionIndex'])
            style = b['chars'][k - 1][1] if k else b['chars'][0][1]
            b['chars'][k:k] = [(c, style) for c in r['text']]
        elif kind == 'deleteText':
            t = r['textRange']
            a, z = self.at(b['chars'], t['startIndex']), self.at(b['chars'], t['endIndex'])
            assert z < len(b['chars']), 'the last newline of a box cannot be deleted'
            del b['chars'][a:z]
        else:
            raise RuntimeError(f'unexpected request {kind}')


class Session:
    """One sign-in. who='box2' with everything=False is drive.file: only the files box2 made."""

    def __init__(self, google, who, everything=False, can_edit=True, folder_shared=True):
        self.g, self.who, self.everything, self.can_edit, self.folder_shared = google, who, everything, can_edit, folder_shared

    def sees(self, f):
        if self.everything:
            return self.folder_shared and (f['parent'] == 'folder' or f['id'] == 'folder')
        return f['made_by'] == self.who

    def public(self, f):
        return {**{k: v for k, v in f.items() if k not in ('made_by', 'parent')}, 'capabilities': {'canEdit': self.can_edit}}

    def get(self, url, params=None):
        fid = url.rsplit('/', 1)[-1]
        if 'slides.googleapis.com' in url:
            if not self.sees(self.g.files[fid]):
                return Response(403, 'no access')
            deck = _render(copy.deepcopy(self.g.decks[fid]))
            return Response(200, {**deck, 'revisionId': f'r{self.g.revision}'})
        if fid != 'files':
            f = self.g.files.get(fid)
            return Response(200, self.public(f)) if f and self.sees(f) else Response(404, 'not found')
        mime = re.search(r"mimeType = '([^']+)'", params['q']).group(1)
        return Response(200, {'files': [self.public(f) for f in self.g.files.values() if self.sees(f) and f['mimeType'] == mime]})

    def post(self, url, params=None, json=None, data=None, headers=None):
        assert url.endswith(':batchUpdate'), f'unexpected write to {url}'
        fid = url.rsplit('/', 1)[-1].split(':')[0]
        if json['writeControl']['requiredRevisionId'] != f'r{self.g.revision}':
            return Response(400, 'revision mismatch')
        for req in json['requests']:
            self.g.apply(fid, req)
        self.g.revision += 1
        self.g.writes.append(fid)
        return Response(200, {})


def texts(google, fid):
    """{objectId: text} of a whole deck, for comparisons."""
    out = {}

    def walk(els):
        for el in els:
            if 'shape' in el and 'text' in el['shape']:
                out[el['objectId']] = ''.join(c for c, _ in el['shape']['text']['chars']).rstrip('\n')
            for i, row in enumerate(el.get('table', {}).get('tableRows', [])):
                for j, cell in enumerate(row['tableCells']):
                    out[f"{el['objectId']}.{i}.{j}"] = ''.join(c for c, _ in cell['text']['chars']).rstrip('\n')
            walk(el.get('elementGroup', {}).get('children', []))
    for s in google.decks[fid]['slides']:
        walk(s['pageElements'])
    return out
