"""Gives generic-named classrooms in backend/app/data/rooms.json their door-sign code.

MazeMap titles some teaching rooms "Active Learning Classroom", "Computer labs"
or "Plenary"; the code on the door (6307, 9405, 2101) only lives in the POI
identifier (KL006A036307). Without it, searching the code lands on a
neighbouring M-code twin (6405 -> a toilet) or a side room (2101 -> 2101A).
Existing rooms keep their roomId and title and gain the code as an alias;
missing ones are added as "6405 | Active Learning Classroom". Run from the repo root.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ROOMS = ROOT / 'backend/app/data/rooms.json'
TEACHING = ['Teaching Space', 'Formal Teaching', 'Wet Lab', 'Dry Lab', 'Computer Lab', 'Lecture Theatre']


def sign_code(p):
    types = [t['name'].strip() for t in p.get('types') or []]
    kind = next((t for t in types if t in TEACHING), None)
    title = (p.get('title') or '').strip()
    if not kind or not title or re.search(r'\d{4}', title):
        return None
    m = re.search(r'(\d{4}[A-Z]?)$', p.get('identifier') or '')
    return (m[1], title, kind) if m else None


pois = json.loads((ROOT / 'pois_all.json').read_text(encoding='utf-8'))['pois']
rooms = json.loads(ROOMS.read_text(encoding='utf-8'))
by_poi = {r['poiId']: r for r in rooms}
added = aliased = 0
for p in pois:
    found = None if p.get('deleted') or not p.get('point') else sign_code(p)
    if not found:
        continue
    code, title, kind = found
    room = by_poi.get(p['poiId'])
    if room:
        # Titles are shown and matched elsewhere (Auditorium 2), so only add the code.
        if code not in room['aliases']:
            room['aliases'] = [*room['aliases'], code]
            aliased += 1
        continue
    num = p['buildingName'].replace('Building ', '')
    floor = str(p['floorName'])
    lng, lat = p['point']['coordinates']
    rooms.append({
        'roomId': f'{num}-{floor}-{code}', 'title': f'{code} | {title}', 'aliases': [f'{num} {floor} {code}', title, code],
        'building': p['buildingName'], 'buildingNum': num, 'level': int(floor), 'floorName': floor,
        'type': kind, 'kind': 'room', 'bId': p['buildingId'], 'poiId': p['poiId'],
        'lat': round(lat, 8), 'lng': round(lng, 8),
    })
    added += 1

ROOMS.write_bytes(json.dumps(rooms, indent=1, ensure_ascii=False).replace('\n', '\r\n').encode('utf-8'))
print(f'{aliased} aliased, {added} added, {len(rooms)} rooms')
