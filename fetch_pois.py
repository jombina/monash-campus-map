import json
import time
import urllib.request

BASE = 'https://api.mazemap.com/api/campus/415/pois/?srid=4326&fromid={}'
UA = {'User-Agent': 'Mozilla/5.0'}

all_pois = []
seen = set()
fromid = 0
pages = 0
while True:
    req = urllib.request.Request(BASE.format(fromid), headers=UA)
    d = json.load(urllib.request.urlopen(req, timeout=60))
    pois = d.get('pois', [])
    pages += 1
    if not pois:
        break
    new = 0
    for p in pois:
        if p['poiId'] in seen:
            continue
        seen.add(p['poiId'])
        all_pois.append(p)
        new += 1
    last = pois[-1]['poiId']
    print(f'page {pages}: got {len(pois)}, new {new}, last id {last}')
    if new == 0:
        break
    fromid = last
    time.sleep(0.2)

kinds = {}
for p in all_pois:
    kinds[p['kind']] = kinds.get(p['kind'], 0) + 1
print('TOTAL', len(all_pois), kinds)
json.dump({'campusId': 415, 'pois': all_pois}, open('pois_all.json', 'w', encoding='utf8'))
import os
print('size', os.path.getsize('pois_all.json'))
