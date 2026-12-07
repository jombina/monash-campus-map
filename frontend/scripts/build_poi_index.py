"""Writes src/data/poiIndex.json (every named, routable point) from ../pois_all.json.

Rows are [poiId, name, building, level, lat, lng, extra search words].

Every space that carries a sign code on campus is searchable: lecture rooms
(M-codes), plant/riser/void service spaces (NN-PS/RS/VD/IS codes), toilets
(their room code too), kiosks and named shops. Names come from the MazeMap
titles, so they match what the Monash Study app and door signs show.
"""
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CODE = re.compile(r'^[A-Z]{0,3}\d{3,5}[A-Z]?$')
# Service/plant/void spaces: meaningless as names to a visitor, but their code
# is what a timetable or a sign shows — so keep them, named "Room <code>".
JUNK = re.compile(r'^(\d{2}-[A-Z]{2}.*|[A-Z0-9]+-(PS|EX|VD|IS|WA|SC|LF|ST|PL)\d+|KL\d.*|Label.*|Void)$')
SERVICE_TYPE = {
    'PS': 'plant or service space', 'RS': 'riser or service space', 'VD': 'void',
    'IS': 'duct or service space', 'WA': 'service area', 'SC': 'service space',
    'EX': 'service shaft', 'LF': 'service space', 'ST': 'service space', 'PL': 'plant space',
}
ALIASES = {'Toilet': 'toilet washroom wc restroom', 'F&B': 'cafe food canteen',
           'Prayer Room': 'surau prayer', 'Maybank': 'atm bank', 'KK Concept Store': 'kk mart shop',
           'O.W.L': 'owl'}


def readable(title):
    lines = [s.strip() for s in title.replace('_', ' ').splitlines() if s.strip()]
    kiosk = re.search(r'Kiosk \d+ - (.+)', lines[-1])
    if kiosk:
        return kiosk[1]
    code, bar, label = (s.strip() for s in lines[0].partition('|'))
    if bar:
        return label if code in label else f'{label} {code}'
    return f'Room {code}' if CODE.match(code) else code


def entry(p):
    types = [t['name'].strip() for t in p.get('types') or []]
    if p['kind'] == 'elevator':
        return 'Lift', 'elevator'
    title = (p.get('title') or '').strip()
    if p['kind'] not in ('room', 'generic') or not title:
        return None
    if JUNK.match(title):
        # NN-PS01 style sign codes stay searchable, typed by their suffix.
        sfx = re.search(r'-([A-Z]{2})', title)
        return f'Room {title}', SERVICE_TYPE.get(sfx.group(1), 'service space') if sfx else 'service space'
    toilet = next((t for t in types if t.startswith('Toilet')), None)
    if toilet:
        # Keep the room code ("Room M2308") alongside the amenity name.
        code = title
        return f"Toilet ({toilet.split(' - ')[-1]}) {code}" if CODE.match(code) else f"Toilet ({toilet.split(' - ')[-1]})", ALIASES['Toilet']
    name = readable(title)
    words = [ALIASES[k] for k in [name, *types] if k in ALIASES]
    code = sign_code(p, types)
    if code:
        # A shared title ("Active Learning Classroom") needs the code to stay one
        # row per room; a unique one ("Plenary") just becomes findable by it.
        words.append(code)
        if SHARED[title] > 1:
            name = f'{name} {code}'
    return name, ' '.join(words + (['cafe food'] if 'Kiosk' in title else []))


TEACHING = {'Teaching Space', 'Formal Teaching', 'Wet Lab', 'Dry Lab', 'Computer Lab', 'Lecture Theatre'}


def sign_code(p, types):
    # Some classrooms carry a generic MazeMap title; their door-sign code only
    # lives in the identifier, KL006A036307 -> 6307.
    if not TEACHING.intersection(types) or re.search(r'\d{4}', p.get('title') or ''):
        return None
    m = re.search(r'(\d{4}[A-Z]?)$', p.get('identifier') or '')
    return m[1] if m else None


pois = json.loads((ROOT.parent / 'pois_all.json').read_text(encoding='utf-8'))['pois']
SHARED = Counter((p.get('title') or '').strip() for p in pois if not p.get('deleted'))
rows = {}
for p in pois:
    found = None if p.get('deleted') or not p.get('point') else entry(p)
    floor = str(p.get('floorName') or '1')
    if not found or not floor.lstrip('-').isdigit():
        continue
    name, extra = found
    building = (p.get('buildingName') or '').replace('Building ', 'B') or 'Outdoor'
    lng, lat = p['point']['coordinates']
    # One entry per name, building and floor: a floor's many lift shafts are one choice.
    rows.setdefault((name, building, int(floor)), [str(p['poiId']), name, building, int(floor), round(lat, 6), round(lng, 6), extra])

out = sorted(rows.values(), key=lambda r: (r[1], r[2], r[3]))
(ROOT / 'src/data/poiIndex.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
print(len(out), 'places')
