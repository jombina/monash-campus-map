"""Room code / title matching against the room index.

Resolves codes like '6-3-04', '6304', verbose Allocate+ names, and building/level
landmarks to a room record. Quality tiers: exact > decoded > digit > nearest > fuzzy.
"""

import re

from app.data import loaders, loaders as data

ROOMS = data.ROOMS
WP_NODES = data.WP_NODES


def _search_variants(code: str):
    """'6-3-04' / '6304' -> building '6', level 3, number '04' variants."""
    out = {code.strip().upper()}
    m = re.match(r"^(\w+)-(\d+)-(\d+)$", code.strip())
    if m:
        b, lvl, num = m.groups()
        out.add(f"{b}{lvl}{num}")            # 6304
        out.add(f"{b}{lvl}{num.lstrip('0') or '0'}")
    m = re.match(r"^(\w)(\d)(\d{2})$", code.strip())
    if m:
        b, lvl, num = m.groups()
        out.add(f"{b}-{lvl}-{num}")          # 6-3-04
    return out


def _alternates(cands, n=3):
    return [{"roomId": r["roomId"], "title": r["title"], "building": r["building"],
             "level": r["level"]} for r in cands[:n]]


def find_room(code: str):
    """Resolve a room code/title -> (room|None, score, quality, alternates).

    Stages: exact -> decoded 4-digit from verbose names -> digit-prefix match
    -> nearest numbered room in the decoded building/level -> name substring.
    """
    q = code.strip()
    if not q:
        return None, 0.0, "none", []
    ql = q.lower()

    # 4-digit room number, from '9501' or trailing digits of verbose names
    m4 = None
    if len(q) > 6:
        m4 = re.search(r"(\d{4})(?!.*\d)", q)
    digits = (m4.group(1) if m4 else (q if re.fullmatch(r"\d{4}", q) else "")).lower()

    # 1. exact: roomId, full title, or base code before ' | '
    variants = {v.upper() for v in _search_variants(q)}
    # shorthand: 'Aud 2' / 'Aud2' / 'audi 2' -> Auditorium 2
    m_aud = re.fullmatch(r"aud(?:i)?\s*2", q.strip(), re.I)
    if m_aud:
        variants.add("AUDITORIUM 2")
    # MazeMap prefixes Link Deck rooms with M: 'LD31' <-> 'MLD31'
    mld = re.fullmatch(r"M?LD(\d)", q.strip(), re.I) or re.fullmatch(r"M?LD(\d{2})", q.strip(), re.I)
    if mld:
        variants.add(("MLD" + mld.group(1)).upper())
        variants.add(("LD" + mld.group(1)).upper())
    for r in ROOMS:
        base = r["title"].split(" | ")[0].strip().upper()
        if r["title"].upper() in variants or r["roomId"].upper() in variants or base in variants:
            return r, 1.0, "exact", []
    for r in ROOMS:
        if ql == r["title"].lower() or ql in (a.lower() for a in r["aliases"]):
            return r, 0.95, "exact", []

    # 2. decoded 4-digit from verbose Allocate+ names
    if m4:
        r, s, quality, _ = find_room(m4.group(1))
        if r and s >= 0.9:
            return r, s, "decoded", []

    # 3. digit-prefix: titles starting with the room number (6117 -> 6117A/6117B)
    if digits:
        cands = [r for r in ROOMS if r["title"].lower().startswith(digits)]
        if cands:
            bnum, lvl = digits[0], digits[1]
            def rank(r):
                s = 0.85
                if not r["title"].lower().startswith("m"):   # M-codes are MazeMap internals
                    s += 0.02
                if r["buildingNum"].lower().startswith(bnum) or bnum in r["buildingNum"].lower():
                    s += 0.01
                if str(r["level"]) == lvl:
                    s += 0.01
                return min(s, 0.89)
            cands.sort(key=rank, reverse=True)
            return cands[0], rank(cands[0]), "digit", _alternates(cands)
        # Some rooms exist only under their MazeMap M-code: '6307' -> 'M6307'
        for r in ROOMS:
            if r["title"].lower() == "m" + digits:
                return r, 0.9, "mcode", []

    # 4. number not in index: nearest numbered room in the same building+level
    if digits:
        bnum, lvl = digits[0], int(digits[1])
        pat = re.compile(rf"^{bnum}{lvl}\d{{2}}")
        same = [r for r in ROOMS if pat.match(r["title"].lower())]
        if same:
            same.sort(key=lambda r: abs(int(pat.match(r["title"].lower()).group(0)[2:]) - int(digits[2:])))
            return same[0], 0.6, "nearest", _alternates(same)

    # 5. name substring (only when no room number was present)
    if not digits:
        scored = []
        for r in ROOMS:
            t = r["title"].lower()
            if ql in t or t in ql:
                scored.append((0.8, r))
        if scored:
            scored.sort(key=lambda x: -x[0])
            return scored[0][1], 0.8, "fuzzy", _alternates([r for _, r in scored])

    # 6. unresolved; offer same-building guesses if we can decode anything
    alts = []
    if digits:
        alts = _alternates([r for r in ROOMS if r["buildingNum"].lower().startswith(digits[0])][:3])
    return None, 0.0, "none", alts


def walk_minutes(from_lat, from_lng, to_lat, to_lng):
    """Straight-line with detour factor, matching the map's own ETA heuristic."""
    dist = ((from_lat - to_lat) ** 2 + (from_lng - to_lng) ** 2) ** 0.5 * 111320
    return max(1, round(dist * 1.3 / 80))    # 80 m/min ≈ 4.8 km/h


def route_between(from_lat, from_lng, to_lat, to_lng, to_room=None):
    """Straight-line fallback route when no waypoint graph path exists."""
    mins = walk_minutes(from_lat, from_lng, to_lat, to_lng)
    dist = round(mins * 80 / 1.3)
    return {
        "totalMinutes": mins,
        "distanceMeters": dist,
        "segments": [{"type": "walk", "instruction":
                      f"Walk to {to_room or 'destination'}", "minutes": mins}],
    }


def _graph_adj():
    adj = {n: [] for n in WP_NODES}
    for a, b, mins in WP_EDGES:
        adj[a].append((b, float(mins)))
        adj[b].append((a, float(mins)))
    return adj


def graph_route(src: str, dst: str):
    """Dijkstra over the waypoint graph. Returns route dict or None."""
    if src not in WP_NODES or dst not in WP_NODES:
        return None
    import heapq
    adj = _graph_adj()
    dist = {src: 0.0}
    prev = {}
    pq = [(0.0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, 1e9):
            continue
        if u == dst:
            break
        for v, w in adj[u]:
            nd = d + w
            if nd < dist.get(v, 1e9):
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))
    if dst not in prev and src != dst:
        return None
    # walk back the path
    path = [dst]
    while path[-1] != src:
        path.append(prev[path[-1]])
    path.reverse()

    def node_info(n):
        p = WP_NODES[n]
        return {"id": n, "desc": p.get("desc", n), "building": p.get("building"),
                "level": p.get("level"), "lat": p["lat"], "lng": p["lng"]}

    segments, seg_id = [], 1
    for a, b in zip(path, path[1:]):
        pa, pb = WP_NODES[a], WP_NODES[b]
        if pa["type"] == "lift" or pb["type"] == "lift":
            t = "lift"
        elif pa.get("level") != pb.get("level"):
            t = "stairs"
        else:
            t = "walk"
        mins = next(w for x, y, w in WP_EDGES if {x, y} == {a, b})
        if t == "stairs":
            direction = "up" if (pb.get("level") or 0) > (pa.get("level") or 0) else "down"
            inst = f"Take the stairs {direction} to Level {pb.get('level')}"
        elif t == "lift":
            inst = f"Take the lift to Level {pb.get('level')}"
        else:
            inst = f"Walk from {pa.get('desc', a)} to {pb.get('desc', b)}"
        segments.append({"id": f"s{seg_id}", "instruction": inst, "type": t,
                         "from": node_info(a), "to": node_info(b), "minutes": round(mins, 1)})
        seg_id += 1
    # merge consecutive lift segments into one (lift shafts chain across levels)
    merged = []
    for s in segments:
        if merged and s["type"] == "lift" and merged[-1]["type"] == "lift":
            m = merged[-1]
            m["to"] = s["to"]
            m["minutes"] = round(m["minutes"] + s["minutes"], 1)
            m["instruction"] = f"Take the lift from Level {m['from']['level']} to Level {s['to']['level']}"
        else:
            merged.append(s)

    # renumber so IDs are consecutive (s1, s2, ...) for the tick-list feature
    for i, s in enumerate(merged, 1):
        s["id"] = f"s{i}"

    return {"segments": merged,
            "totalMinutes": round(sum(s["minutes"] for s in merged), 1),
            "nodes": [node_info(n) for n in path]}


def _nearest_level_node(room):
    """Nearest waypoint node on the room's level, in its building."""
    lvl = room["level"]
    return min((n for n, p in WP_NODES.items()
                if p.get("level") == lvl and p.get("building") == room["buildingNum"]),
               key=lambda n: (WP_NODES[n]["lat"] - room["lat"]) ** 2 +
                             (WP_NODES[n]["lng"] - room["lng"]) ** 2, default=None)


def _clues_room(clues: str):
    """Last resort for snap: slide word windows over the clues text through
    find_room; accept only exact or decoded matches (no digit/nearest/fuzzy)."""
    words = clues.split()
    for n in (4, 3, 2, 1):
        for i in range(len(words) - n + 1):
            room, _, quality, _ = find_room(" ".join(words[i:i + n]))
            if room and quality in ("exact", "decoded"):
                return room
    return None


# Display names for landmark nodes; waypoint `desc` stays the longer line.
_NODE_NAMES = {"canteen": "Canteen", "maybank": "Maybank", "eiHub": "Monash EI Hub",
               "owl": "O.W.L Study Area", "prayerRoom": "Prayer Room", "6117": "Auditorium 2"}
_LEVELLED = {"toilet": "Toilets", "lift": "Lift", "libEntrance": "Library Entrance"}


def landmark_name(node: str, landmark: str = "", level=None) -> str:
    """Formal place name for a snapped landmark node, e.g. 'Lift, Level 2'."""
    text = (landmark or "").lower()
    if node == "maybank" and ("kk" in text and "maybank" not in text):
        return "KK Mart"
    if node in _NODE_NAMES:
        return _NODE_NAMES[node]
    lvl = level if level in (1, 2, 3) else WP_NODES.get(node, {}).get("level")
    for prefix, name in _LEVELLED.items():
        if node.startswith(prefix):
            return f"{name}, Level {lvl}" if lvl else name
    if node in ("L1", "L2", "L3"):
        return f"Level {node[1]} Corridor"
    return WP_NODES.get(node, {}).get("desc", node)


def room_phrase(title: str) -> str:
    """"room 6307" for a room code; a named place ("Auditorium 2") stands alone."""
    return f"room {title}" if re.match(r"[A-Za-z]?\d", title) else title


def snap_position(seen: dict):
    """Turn a vision-model sighting {roomId, landmark, level} into candidates."""
    candidates = []
    room_id = str(seen.get("roomId", "")).strip()
    if room_id:
        room, score, quality, alts = find_room(room_id)
        if room:
            # nearest waypoint node on that level
            node = _nearest_level_node(room)
            lvl = room["level"]
            candidates.append({"source": "room-sign", "read": room_id, "confidence": 0.9,
                               "node": node or "L" + str(lvl), "roomId": room["roomId"],
                               "building": room["building"], "level": lvl,
                               "lat": room["lat"], "lng": room["lng"],
                               "name": room["title"],
                               "description": f"Outside {room_phrase(room['title'])}"})
    landmark = str(seen.get("landmark", "")).strip().lower()
    level = seen.get("level")
    if landmark:
        alias = {"canteen": "canteen", "lift": "liftL1", "stairs": "L1",
                 "toilets": "toiletL1", "toilet": "toiletL1",
                 "water dispenser": "toiletL1", "maybank": "maybank",
                 "kk mart": "maybank", "kkmart": "maybank",
                 "ei hub": "eiHub", "owl": "owl", "prayer room": "prayerRoom",
                 "library entrance": "libEntranceL1", "corridor": "L1"}
        for key, node in alias.items():
            if key in landmark:
                p = WP_NODES[node]
                lvl = level if level in (1, 2, 3) else p.get("level")
                nnode = node
                if node.startswith("lift") and lvl in (1, 2, 3):
                    nnode = {"1": "liftL1", "2": "liftL2", "3": "liftL3"}[str(lvl)]
                if node == "toiletL1" and lvl in (1, 2, 3):
                    nnode = {"1": "toiletL1", "2": "toiletL2", "3": "toiletL3"}[str(lvl)]
                if node == "libEntranceL1" and lvl in (1, 2, 3):
                    nnode = {"1": "libEntranceL1", "2": "libEntranceL2",
                             "3": "libEntranceL3"}[str(lvl)]
                pp = WP_NODES[nnode]
                candidates.append({"source": "landmark", "read": landmark, "confidence": 0.7,
                                   "node": nnode, "roomId": None, "building": pp["building"],
                                   "level": lvl, "lat": pp["lat"], "lng": pp["lng"],
                                   "name": landmark_name(nnode, landmark, lvl),
                                   "description": pp["desc"]})
                break
        else:
            if "auditorium" in landmark:
                room, _, quality, _ = find_room("Auditorium 2")
                if room and not any(c.get("roomId") == room["roomId"] for c in candidates):
                    node = _nearest_level_node(room)
                    lvl = room["level"]
                    candidates.append({"source": "landmark", "read": landmark, "confidence": 0.7,
                                       "node": node or "L" + str(lvl), "roomId": room["roomId"],
                                       "building": room["building"], "level": lvl,
                                       "lat": room["lat"], "lng": room["lng"],
                                       "name": "Auditorium 2",
                                       "description": "At Auditorium 2"})
    if not candidates:
        clues = str(seen.get("clues", "")).strip()
        if clues:
            room = _clues_room(clues)
            if room:
                node = _nearest_level_node(room)
                lvl = room["level"]
                candidates.append({"source": "clues", "read": clues, "confidence": 0.6,
                                   "node": node or "L" + str(lvl), "roomId": room["roomId"],
                                   "building": room["building"], "level": lvl,
                                   "lat": room["lat"], "lng": room["lng"],
                                   "name": room["title"],
                                   "description": f"Near {room_phrase(room['title'])}"})
    candidates.sort(key=lambda c: -c["confidence"])
    return candidates


def nearest_building_room(dest: dict):
    """Nearest waypoint node to a room, on the same building+level."""
    return min(
        (n for n, p in WP_NODES.items()
         if p.get("building") == dest.get("buildingNum") and p.get("level") == dest.get("level")),
        key=lambda n: (WP_NODES[n]["lat"] - dest["lat"]) ** 2 + (WP_NODES[n]["lng"] - dest["lng"]) ** 2,
        default=None)
