# Runs ON the Gov Hub box (piped over ssh by segment-reminders.js, with a PARAMS line prepended):
#   PARAMS = {"group": "dp", "days": 63}
# Read-only. Prints one line SEG_JSON={...}: every event day from yesterday to `days` ahead with the admin view
# (co-leads, requests and waitlist with their addresses), plus the reminder times for each day in the group's own
# time zone (9 AM local, 4 days and 1 day before). Prints {"live": false} when this Gov Hub has no segment
# sign-ups yet (released in Gov Hub PR 297), so the job waits quietly.
import json
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from app import app

P = globals().get('PARAMS') or {}


def emit(obj):
    print('SEG_JSON=' + json.dumps(obj))


with app.app_context():
    try:
        from services import event_segments as es
    except Exception as e:  # not released on this Gov Hub yet
        emit({'live': False, 'why': f'no segment service ({type(e).__name__})'})
        raise SystemExit(0)
    group = str(P.get('group') or 'dp')
    try:
        cfg = es.get_config(group)
        tz = ZoneInfo(cfg['schedule']['tz'])
        today = datetime.now(tz).date()
        view = es.range_view(group, (today - timedelta(days=1)).isoformat(),
                             (today + timedelta(days=int(P.get('days') or 63))).isoformat(), admin=True)
    except Exception as e:
        msg = str(e).lower()
        if 'no such table' in msg or 'does not exist' in msg:
            emit({'live': False, 'why': 'segment tables not created yet'})
            raise SystemExit(0)
        raise

    def at(d, hour):
        return datetime(d.year, d.month, d.day, hour, 0, tzinfo=tz).astimezone(ZoneInfo('UTC')).strftime('%Y-%m-%dT%H:%M:%SZ')

    for day in view['days']:
        d = date.fromisoformat(day['date'])
        day['reminders'] = {'thursday': at(d - timedelta(days=4), 9), 'sunday': at(d - timedelta(days=1), 9)}
    emit({'live': True, 'group': group, 'title': cfg['title'], 'tz': cfg['schedule']['tz'], 'days': view['days']})
