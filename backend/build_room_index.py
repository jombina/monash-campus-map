"""Build rooms.json from floors.geojson.

Indexes every titled indoor room so findRoom() can resolve codes like
"6-3-04", "6304", "M2308" or names like "ALC 6002" without hand-authoring data.

Run:  python build_room_index.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(__file__).resolve().parent / "rooms.json"

def centroid(coords):
    # Polygon ring: average of exterior points (fine for a room-sized polygon)
    xs = [p[0] for p in coords]
    ys = [p[1] for p in coords]
    return round(sum(xs) / len(xs), 8), round(sum(ys) / len(ys), 8)

def level_of(p):
    return int(p.get("z", 0) or 0)

def normalize_code(title):
    """Turn '6002 | ALC 6002' style titles into searchable variants."""
    t = title.strip()
    m = re.match(r"^(\d{4})(?:\s*\|\s*(.+))?$", t)
    if m:
        code = m.group(1)
        extra = m.group(2).strip() if m.group(2) else ""
        return code, extra
    return t, ""

rooms = []
floors = json.load(open(ROOT / "floors.geojson"))
for f in floors["features"]:
    p = f["properties"]
    title = (p.get("title") or "").strip()
    if not title or p.get("kind") not in (None, "room", "generic"):
        continue
    bname = p.get("bName", "")            # e.g. "Building 6A"
    bmatch = re.match(r"Building\s+(\w+)", bname)
    bnum = bmatch.group(1) if bmatch else bname
    ring = f["geometry"]["coordinates"][0]
    lng, lat = centroid(ring)
    code, extra = normalize_code(title)
    rooms.append({
        "roomId": f"{bnum}-{level_of(p)}-{code}" if code else title,
        "title": title,
        "aliases": [a for a in (extra, f"{bnum} {level_of(p)} {title}") if a],
        "building": bname,
        "buildingNum": bnum,
        "level": level_of(p),
        "floorName": p.get("floorName"),
        "type": p.get("type"),
        "kind": p.get("kind"),
        "bId": p.get("bId"),
        "poiId": p.get("poiId"),
        "lat": lat,
        "lng": lng,
    })

# de-dup by roomId (some rooms appear per-floor)
seen, dedup = set(), []
for r in rooms:
    if r["roomId"] in seen:
        continue
    seen.add(r["roomId"])
    dedup.append(r)

OUT.write_text(json.dumps(dedup, indent=1))
print(f"wrote {OUT} with {len(dedup)} rooms")
b = {}
for r in dedup:
    b[r["building"]] = b.get(r["building"], 0) + 1
print(sorted(b.items(), key=lambda x: -x[1]))
