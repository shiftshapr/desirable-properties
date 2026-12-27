#!/usr/bin/env python3
"""Upload a rendered .pptx to Google Drive as an editable Google Slides deck.

Default route (11 Dec 2026): box2's own OAuth sign-in to Drive (scope drive.file, made with
~/handoff/dp-google/auth.py --scope drive). That scope only sees files box2 created itself, so the deck goes into a
folder box2 makes and owns, "DP decks" by default; Daveed can share or move that folder. The older service account
route (--key) stays for a shared drive, but a service account has no storage of its own, so it can't write to My Drive.

Usage: upload_deck.py --token ~/.config/dp-google/token-drive.json --client ~/.config/dp-google/oauth-client.json \
                      [--folder-name "DP decks" | --parent FOLDER_ID] --name "DP Listening Session Dec 14 (draft)" deck.pptx
       upload_deck.py --key SA.json --parent SHARED_DRIVE_OR_FOLDER_ID --name ... deck.pptx
Prints the new file's id and URL. Never deletes or overwrites: if a file of that name already exists in the parent,
the new one gets " (rebuilt <UTC time>)" appended and both are kept for Daveed to compare.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sys

PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
SLIDES = 'application/vnd.google-apps.presentation'
SCOPES = ['https://www.googleapis.com/auth/drive']
OAUTH_SCOPES = ['https://www.googleapis.com/auth/drive.file']
FOLDER = 'application/vnd.google-apps.folder'
TOKEN_URI = 'https://oauth2.googleapis.com/token'
API = 'https://www.googleapis.com/drive/v3/files'
UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'


def session(key_path):
    from google.auth.transport.requests import AuthorizedSession
    from google.oauth2 import service_account
    creds = service_account.Credentials.from_service_account_file(key_path, scopes=SCOPES)
    return AuthorizedSession(creds)


def client_fields(client):
    """Client id and secret from a Google client file ({"installed": {...}}, {"web": {...}} or flat)."""
    c = client.get('installed') or client.get('web') or client
    return {'client_id': c.get('client_id'), 'client_secret': c.get('client_secret'),
            'token_uri': c.get('token_uri') or TOKEN_URI}


def oauth_info(token, client):
    """Merge a saved device-flow token with the client file into google-auth's authorized-user shape."""
    info = client_fields(client or {})
    for k in ('client_id', 'client_secret', 'token_uri'):
        if token.get(k):
            info[k] = token[k]
    info['refresh_token'] = token.get('refresh_token')
    if not info['refresh_token']:
        raise SystemExit('token file has no refresh_token; run auth.py --scope drive again')
    if not info.get('client_id') or not info.get('client_secret'):
        raise SystemExit('no client_id/client_secret in the token or the client file')
    return info


def oauth_session(token_path, client_path=None):
    from google.auth.transport.requests import AuthorizedSession, Request
    from google.oauth2.credentials import Credentials
    token = json.load(open(token_path))
    client = json.load(open(client_path)) if client_path else {}
    creds = Credentials.from_authorized_user_info(oauth_info(token, client), scopes=token.get('scope', '').split() or OAUTH_SCOPES)
    creds.refresh(Request())
    return AuthorizedSession(creds)


def quote(name):
    return name.replace('\\', '\\\\').replace("'", "\\'")


def find_folder(s, name):
    """The id of box2's own folder of that name in My Drive, or None. drive.file only lists box2's own files."""
    q = f"name = '{quote(name)}' and mimeType = '{FOLDER}' and 'root' in parents and trashed = false"
    r = s.get(API, params={'q': q, 'fields': 'files(id,name)', 'spaces': 'drive'})
    r.raise_for_status()
    found = r.json().get('files', [])
    return found[0]['id'] if found else None


def ensure_folder(s, name):
    """find_folder(), made once if it isn't there."""
    found = find_folder(s, name)
    if found:
        return found
    r = s.post(API, params={'fields': 'id'}, json={'name': name, 'mimeType': FOLDER})
    r.raise_for_status()
    return r.json()['id']


def existing_names(s, parent, name):
    q = f"name = '{quote(name)}' and '{parent}' in parents and trashed = false"
    r = s.get(API, params={'q': q, 'fields': 'files(id,name)', 'supportsAllDrives': 'true',
                           'includeItemsFromAllDrives': 'true', 'corpora': 'allDrives'})
    r.raise_for_status()
    return r.json().get('files', [])


def final_name(name, taken, now=None):
    if not taken:
        return name
    now = now or dt.datetime.now(dt.timezone.utc)
    return f"{name} (rebuilt {now.strftime('%Y-%m-%d %H:%M')} UTC)"


def upload(s, path, parent, name):
    meta = {'name': name, 'mimeType': SLIDES, 'parents': [parent]}
    boundary = 'dpdeckboundary'
    body = (f'--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{json.dumps(meta)}\r\n'
            f'--{boundary}\r\nContent-Type: {PPTX}\r\n\r\n').encode() + open(path, 'rb').read() + \
        f'\r\n--{boundary}--\r\n'.encode()
    r = s.post(UPLOAD, params={'uploadType': 'multipart', 'supportsAllDrives': 'true', 'fields': 'id,name,webViewLink'},
               data=body, headers={'Content-Type': f'multipart/related; boundary={boundary}'})
    r.raise_for_status()
    return r.json()


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--key', help='service account key (shared drive only)')
    ap.add_argument('--token', help='OAuth token from auth.py --scope drive')
    ap.add_argument('--client', help='OAuth client file (if the token lacks client_id/secret)')
    ap.add_argument('--parent', help='folder id; default: box2\'s own --folder-name folder')
    ap.add_argument('--folder-name', default='DP decks')
    ap.add_argument('--name', required=True)
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('pptx')
    a = ap.parse_args(argv)
    if bool(a.key) == bool(a.token):
        ap.error('give exactly one of --key or --token')
    if a.key and not a.parent:
        ap.error('--key needs --parent (a shared drive or a folder in one)')
    s = session(a.key) if a.key else oauth_session(a.token, a.client)
    if not a.parent:
        a.parent = ensure_folder(s, a.folder_name)
    name = final_name(a.name, existing_names(s, a.parent, a.name))
    if a.dry_run:
        print(json.dumps({'would_upload': a.pptx, 'as': name, 'parent': a.parent}))
        return 0
    f = upload(s, a.pptx, a.parent, name)
    print(json.dumps(f))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
