#!/usr/bin/env python3
"""Upload a rendered .pptx to a Google shared drive as an editable Google Slides deck.

Runs on box2 with the existing service account key (dp-tracker@canopi-dp-tracker.iam.gserviceaccount.com). A service
account has no Drive storage of its own, so the target must be a shared drive (or a folder inside one) where that
account is a Content manager. Daveed chose this route on 7 Dec 2026.

Usage: upload_deck.py --key KEY.json --parent SHARED_DRIVE_OR_FOLDER_ID --name "DP Listening Session Dec 14 (draft)" deck.pptx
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
API = 'https://www.googleapis.com/drive/v3/files'
UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'


def session(key_path):
    from google.auth.transport.requests import AuthorizedSession
    from google.oauth2 import service_account
    creds = service_account.Credentials.from_service_account_file(key_path, scopes=SCOPES)
    return AuthorizedSession(creds)


def existing_names(s, parent, name):
    q = f"name = '{name.replace(chr(39), chr(92) + chr(39))}' and '{parent}' in parents and trashed = false"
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
    ap.add_argument('--key', required=True)
    ap.add_argument('--parent', required=True)
    ap.add_argument('--name', required=True)
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('pptx')
    a = ap.parse_args(argv)
    s = session(a.key)
    name = final_name(a.name, existing_names(s, a.parent, a.name))
    if a.dry_run:
        print(json.dumps({'would_upload': a.pptx, 'as': name, 'parent': a.parent}))
        return 0
    f = upload(s, a.pptx, a.parent, name)
    print(json.dumps(f))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
