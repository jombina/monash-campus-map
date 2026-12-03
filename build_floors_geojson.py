import json, collections

SRC = r'C:\Users\ASUS\OneDrive\Documents\My Project ILMUcode\pois_all.json'
OUT = r'C:\Users\ASUS\OneDrive\Documents\ILMU HACKATHON\monash-3d-campus\floors.geojson'

d = json.load(open(SRC, encoding='utf-8'))
pois = d['pois']

# Room-type -> colour mapping (used by both 3D slices and floor plans)
COLOR = {
    'Office': '#94a3b8',
    'Store Room': '#64748b',
    'Circulation': '#475569',
    'Meeting Room': '#60a5fa',
    'Wet Lab': '#f472b6',
    'Dry Lab': '#fbbf24',
    'Ancillary': '#64748b',
    'Teaching Space': '#34d399',
    'Formal Teaching ': '#34d399',
    'Toilet - Female': '#22d3ee',
    'Toilet - Male': '#22d3ee',
    'Toilet - All Gender': '#22d3ee',
    'Toilet - Unisex Accessible': '#22d3ee',
    'Library Shelves ': '#a78bfa',
    'Study Space': '#7dd3fc',
    'Informal Study': '#7dd3fc',
    'Kitchen': '#fb923c',
    'Computer Lab': '#4ade80',
    'Staff Common Room': '#cbd5e1',
    'Group Study Room': '#818cf8',
    'Sports and Recreation': '#f97316',
    'Lounge / Seating': '#c4b5fd',
    'F&B': '#f59e0b',
    'Medical Centre': '#f87171',
    'Lecture Theatre': '#eab308',
    'Prayer Room': '#2dd4bf',
    'Student Services': '#facc15',
    'Lift': '#f97316',
    'Stairs': '#6b7280',
    'Shelf': '#a78bfa',
    'generic': '#94a3b8',
    'shelf': '#a78bfa',
}

def color_of(p):
    for t in (p.get('types') or []):
        n = t.get('name')
        if n in COLOR:
            return COLOR[n]
    k = p.get('kind')
    if k in COLOR:
        return COLOR[k]
    if k == 'room':
        return '#cbd5e1'   # unclassified room
    return '#334155'

def room_type(p):
    for t in (p.get('types') or []):
        n = t.get('name')
        if n and n.strip():
            return n.strip()
    k = p.get('kind')
    return {'elevator': 'Lift', 'stairs': 'Stairs', 'shelf': 'Library Shelves', 'generic': 'Area', 'zone': 'Zone'}.get(k, 'Room')

features = []
skipped = 0
for p in pois:
    if p.get('buildingId') is None or p.get('floorId') is None:
        skipped += 1
        continue
    g = p.get('geometry')
    if not g or not g.get('coordinates'):
        skipped += 1
        continue
    props = {
        'bId': p['buildingId'],
        'bName': p.get('buildingName') or '',
        'floorId': p['floorId'],
        'floorName': p.get('floorName'),
        'z': p.get('z'),
        'poiId': p['poiId'],
        'kind': p.get('kind'),
        'title': p.get('title') or '',
        'type': room_type(p),
        'color': color_of(p),
    }
    features.append({
        'type': 'Feature',
        'properties': props,
        'geometry': g,
    })

fc = {'type': 'FeatureCollection', 'features': features}
json.dump(fc, open(OUT, 'w', encoding='utf-8'))
print('features', len(features), 'skipped', skipped)
print('size', len(json.dumps(fc)) // 1024, 'KB')
