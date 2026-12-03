import json, os

d = os.path.dirname(os.path.abspath(__file__))
gj = json.load(open(os.path.join(d, 'buildings.geojson'), encoding='utf-8'))

def center(f):
    xs = [c[0] for c in f['geometry']['coordinates'][0]]
    ys = [c[1] for c in f['geometry']['coordinates'][0]]
    return ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)

def levels_of(p):
    try:
        lv = int(p.get('building:levels'))
    except (TypeError, ValueError):
        lv = 4
    return lv if lv > 0 else 4

def cat_of(p):
    n = (p.get('name') or '').lower()
    if p.get('amenity') == 'library': return 'library'
    if p.get('amenity') == 'bus_station' or p.get('public_transport'): return 'transport'
    if p.get('building') == 'dormitory' or 'residence' in n: return 'residential'
    if 'sport' in n: return 'sports'
    if p.get('building') == 'university': return 'academic'
    return 'other'

for f in gj['features']:
    p = f['properties']
    p['id'] = p.get('@id')
    p['center'] = list(center(f))
    p['levels'] = levels_of(p)
    p['cat'] = cat_of(p)

tpl = open(os.path.join(d, '_campus2d_template.html'), encoding='utf-8').read()
out = tpl.replace('__BUILDINGS__', json.dumps(gj, separators=(',', ':')))
floors = open(os.path.join(d, 'floors.geojson'), encoding='utf-8').read()
out = out.replace('__FLOORS__', floors)
with open(os.path.join(d, 'campus-map.html'), 'w', encoding='utf-8') as fh:
    fh.write(out)
print('written', len(out), 'bytes')
