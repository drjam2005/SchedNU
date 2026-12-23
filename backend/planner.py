"""One JSON request per process. No network or portal access."""
import csv
import hashlib
import io
import json
import sqlite3
import sys
from contextlib import closing
from dataclasses import asdict
from pathlib import Path

from .offerings import read_offerings
from .scheduler import replacements, solve

ROOT = Path(__file__).resolve().parents[1]


def demo():
    rows = []
    for s in json.loads((ROOT/'frontend/src/demo.json').read_text(encoding='utf8')):
        meetings = [dict(day=d, start=m['start'], end=m['end'], room=m['room'],
                         instructor=s['instructor']) for m in s['meetings'] for d in m['days']]
        if s['status'] == 'TBA':
            meetings.append(dict(day=None, start=None, end=None, room=None, instructor=None))
        rows.append(dict(code=s['code'].replace(' ', ''), title=s['title'], units=s['units'],
                         slots=s['slots'], section=s['id'].split('-')[-1], meetings=meetings,
                         bracketed=False, sample=s['selected']))
    return rows


def snapshot(root, expected=None):
    data = (root/'offerings.csv').read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if expected is not None and digest != expected:
        raise ValueError('Offerings changed. Reload before generating from the new CSV.')
    with closing(sqlite3.connect(root/'private-offerings.sqlite', timeout=5)) as db, db:
        db.execute('CREATE TABLE IF NOT EXISTS catalog(id INTEGER PRIMARY KEY, digest TEXT, body TEXT)')
        old = db.execute('SELECT body FROM catalog WHERE id=1 AND digest=?', (digest,)).fetchone()
        if old:
            return json.loads(old[0]), digest
        rows = [dict(asdict(item), units=float(item.units)) for item in
                read_offerings(io.StringIO(data.decode('utf-8-sig'), newline=''))]
        db.execute('INSERT OR REPLACE INTO catalog VALUES(1,?,?)', (digest, json.dumps(rows)))
        return rows, digest


def main(request):
    local = (ROOT/'offerings.csv').is_file()
    use_demo = request.get('demo', not local)
    rows, revision = (demo(), 'demo') if use_demo else snapshot(ROOT, request.get('revision'))
    catalog = {}
    for row in rows:
        catalog.setdefault(row['code'], []).append(row)
    if 'replace' in request:
        return dict(options=replacements(catalog, request['plan'], request['replace'], request['picks']))
    if 'plan' in request:
        return solve(catalog, request['plan'], 12 if request.get('extended') else 3)
    return dict(catalog=catalog, demo=use_demo, local=local, revision=revision)


if __name__ == '__main__':
    try:
        response = main(json.loads(sys.stdin.buffer.read()))
    except (ValueError, csv.Error) as exc:
        response = dict(error=str(exc))
    except (KeyError, TypeError, AttributeError):
        response = dict(error='Invalid plan. Check the selected settings.')
    except (OSError, sqlite3.Error):
        response = dict(error='Could not open the local offerings file or its SQLite cache.')
    print(json.dumps(response, ensure_ascii=True))
