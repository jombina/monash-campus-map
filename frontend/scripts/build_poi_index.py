"""Writes src/data/poiIndex.json (every named, routable point) from ../pois_all.json.

Rows are [poiId, name, building, level, lat, lng, extra search words].
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CODE = re.compile(r'^[A-Z]{0,3}\d{3,5}[A-Z]?$')
# Plant, riser, lift-shaft and placeholder labels that mean nothing to a visitor.
JUNK = re.compile(r'^(\d{2}-[A-Z]{2}.*|[A-Z0-9]+-(PS|EX|VD)\d+|KL\d.*|Label.*|Void)$')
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
    toilet = next((t for t in types if t.startswith('Toilet')), None)
    if toilet:
        return f"Toilet ({toilet.split(' - ')[-1]})", ALIASES['Toilet']
    if p['kind'] == 'elevator':
        return 'Lift', 'elevator'
    title = (p.get('title') or '').strip()
    if p['kind'] not in ('room', 'generic') or not title or JUNK.match(title):
        return None
    name = readable(title)
    words = [ALIASES[k] for k in [name, *types] if k in ALIASES]
    return name, ' '.join(words + (['cafe food'] if 'Kiosk' in title else []))


pois = json.loads((ROOT.parent / 'pois_all.json').read_text(encoding='utf-8'))['pois']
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
