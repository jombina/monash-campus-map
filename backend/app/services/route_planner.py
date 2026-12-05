"""Route planning on top of the MazeMap routing client.

plan(from, to) returns two options:
- "fastest": direct MazeMap path between the two points.
- "covered": start -> nearest roofed bridge door -> straight line across the
  bridge -> other door -> target. MazeMap has no bridge edges, so the crossing
  itself is drawn as a straight line counted as coveredMetres (~1.3 s per
  metre); only the approach legs use MazeMap. Every bridge is tried in both
  door orders, and the option with the least openMetres wins — or covered is
  None when no bridge beats the fastest route's open-air metres. "Covered"
  metres also include outdoor approach segments passing within 15 m of a
  bridge door; indoor metres stay indoor, other outdoor metres stay open.

Each option carries total metres, minutes, openMetres, indoorMetres and floors.

The fastest path and all bridge legs are fetched from MazeMap in parallel (a
cold plan is 17 calls; at ~0.5 s each that keeps plan() under ~3 s). Results
are cached per (from, to) pair in memory and mirrored to a small JSON file so
a restart starts warm — cached pairs return instantly without network calls.
"""

import copy
import json
import math
import threading
from concurrent.futures import ThreadPoolExecutor

from app.clients import mazemap
from app.data.loaders import BACKEND_DIR, COVERED

SOURCE = "Indoor routes: MazeMap"

# Outdoor metres within this distance of a bridge door count as covered.
COVERED_PROXIMITY_M = 15.0

# Seconds per metre walking the straight bridge line between the two doors.
BRIDGE_SECONDS_PER_M = 1.3

# Rough metre length of one degree at this latitude (proximity test only; the
# reported distances come from MazeMap).
_M_PER_DEG_LAT = 111320.0
_M_PER_DEG_LNG = 111320.0 * math.cos(math.radians(3.064))

# Walking pace for the straight-line estimate.
ESTIMATE_WALK_M_PER_S = 1.2

# MazeMap calls issued concurrently per plan(): one worker per call (fastest +
# 16 bridge legs), so a cold plan takes as long as the slowest single call.
_MAX_WORKERS = 17

# plan() result cache: memory dict mirrored to this file (key "from|to").
CACHE_FILE = BACKEND_DIR / "route_cache.json"

_cache_lock = threading.Lock()


def _load_cache() -> dict:
    """Read the on-disk cache; missing or corrupt file means empty cache."""
    try:
        return json.loads(CACHE_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


_cache: dict = _load_cache()


def _cache_key(place: dict) -> str:
    """Stable per-place key: POI id when known, else rounded coordinates."""
    if place.get("placeId"):
        return str(place["placeId"])
    return f"{round(place['lat'], 6)},{round(place['lon'], 6)},{place.get('z')}"


def _cache_get(key: str) -> dict | None:
    with _cache_lock:
        return _cache.get(key)


def _cache_put(key: str, result: dict) -> None:
    with _cache_lock:
        _cache[key] = copy.deepcopy(result)
        data = dict(_cache)
    try:
        CACHE_FILE.write_text(json.dumps(data, indent=1), encoding="utf-8")
    except OSError:
        pass  # memory cache still serves; disk mirror is best-effort


def _point_dist_m(lat1, lon1, lat2, lon2) -> float:
    return math.hypot((lat2 - lat1) * _M_PER_DEG_LAT,
                      (lon2 - lon1) * _M_PER_DEG_LNG)


def _segment_near_door(segment: dict, door: dict) -> bool:
    """True if an outdoor segment's coords pass within COVERED_PROXIMITY_M of
    the door point on the same floor."""
    if segment["indoor"] or segment["floor"] != door["z"]:
        return False
    return any(_point_dist_m(lat, lon, door["lat"], door["lon"])
               <= COVERED_PROXIMITY_M for lon, lat in segment["coords"])


def _bridge_line_m(bridge: dict) -> float:
    return _point_dist_m(bridge["endA"]["lat"], bridge["endA"]["lon"],
                         bridge["endB"]["lat"], bridge["endB"]["lon"])


def _summarise(segments: list, bridge: dict | None = None,
               bridge_line_m: float = 0.0) -> dict:
    metres = sum(s["metres"] for s in segments) + bridge_line_m
    seconds = sum(s["seconds"] for s in segments) \
        + bridge_line_m * BRIDGE_SECONDS_PER_M
    covered_m = bridge_line_m
    if bridge:
        covered_m += sum(s["metres"] for s in segments
                         if _segment_near_door(s, bridge["endA"])
                         or _segment_near_door(s, bridge["endB"]))
    open_m = sum(s["metres"] for s in segments if not s["indoor"]) \
        + bridge_line_m - covered_m
    indoor_m = sum(s["metres"] for s in segments if s["indoor"])
    # floors may mix types (POI floorName is a string, bridge z an int)
    floors = sorted({int(s["floor"]) for s in segments if s["floor"] is not None})
    if bridge_line_m:
        floors.append(int(bridge["endA"]["z"]))
    return {
        "totalMetres": round(metres, 1),
        "minutes": max(1, round(seconds / 60)),
        "openMetres": round(open_m, 1),
        "indoorMetres": round(indoor_m, 1),
        "coveredMetres": round(covered_m, 1),
        "floors": sorted(set(floors)),
    }


def _covered_candidate(bridge: dict, enter: dict, exit_: dict,
                       segments: list) -> dict:
    """One covered option: MazeMap approach legs + straight bridge crossing."""
    line_m = _bridge_line_m(bridge)
    summary = _summarise(segments, bridge=bridge, bridge_line_m=line_m)
    return {
        "type": "covered",
        "via": {"id": bridge["id"], "name": bridge["name"]},
        "segments": segments,
        "bridgeLine": {
            "coords": [[enter["lon"], enter["lat"]],
                       [exit_["lon"], exit_["lat"]]],
            "metres": round(line_m, 1),
            "seconds": round(line_m * BRIDGE_SECONDS_PER_M, 1),
            "floor": enter["z"],
            "indoor": False,
            "covered": True,
        },
        **summary,
    }


def _bridge_candidates(jobs: list) -> tuple[list, bool]:
    """Covered options from the bridge legs that routed; one unroutable leg
    only drops its own bridge. Also says whether any failure was temporary."""
    candidates, transient = [], False
    for bridge, enter, exit_, segs_a, segs_b in jobs:
        try:
            segments = segs_a.result() + segs_b.result()
        except mazemap.NoPath:
            continue
        except Exception:
            transient = True
            continue
        candidates.append(_covered_candidate(bridge, enter, exit_, segments))
    return candidates, transient


def estimate(from_place: dict, to_place: dict) -> dict:
    """Straight open-air walk for a pair MazeMap cannot route. Never cached."""
    metres = round(_point_dist_m(from_place["lat"], from_place["lon"],
                                 to_place["lat"], to_place["lon"]), 1)
    segments = [{
        "coords": [[from_place["lon"], from_place["lat"]],
                   [to_place["lon"], to_place["lat"]]],
        "metres": metres,
        "seconds": round(metres / ESTIMATE_WALK_M_PER_S, 1),
        "floor": from_place["z"],
        "indoor": False,
    }]
    return {"source": "Estimated walk", "estimated": True, "covered": None,
            "fastest": {"type": "fastest", "segments": segments,
                        **_summarise(segments)}}


def plan(from_place: dict, to_place: dict) -> dict:
    """Two route options between MazeMap-style points.

    Each place: {lat, lon, z} (z = MazeMap floor). covered is None when no
    bridge option beats the fastest route. Raises RuntimeError if MazeMap is
    unreachable — callers fall back (a cached result still wins over failure).

    All MazeMap calls (fastest + every bridge leg, both door orders) run in
    parallel. Cached per (from, to) pair; cached results are deep copies, so
    callers may mutate them freely.
    """
    key = f"{_cache_key(from_place)}|{_cache_key(to_place)}"
    cached = _cache_get(key)
    if cached is not None:
        return copy.deepcopy(cached)

    with ThreadPoolExecutor(max_workers=_MAX_WORKERS) as pool:
        fastest_future = pool.submit(
            mazemap.getPath, from_place["lat"], from_place["lon"],
            from_place["z"], to_place["lat"], to_place["lon"], to_place["z"])
        bridge_jobs = []
        for bridge in COVERED:
            for enter, exit_ in ((bridge["endA"], bridge["endB"]),
                                 (bridge["endB"], bridge["endA"])):
                segs_a = pool.submit(mazemap.getPath,
                                     from_place["lat"], from_place["lon"],
                                     from_place["z"],
                                     enter["lat"], enter["lon"], enter["z"])
                segs_b = pool.submit(mazemap.getPath,
                                     exit_["lat"], exit_["lon"], exit_["z"],
                                     to_place["lat"], to_place["lon"],
                                     to_place["z"])
                bridge_jobs.append((bridge, enter, exit_, segs_a, segs_b))

        fastest_segments = fastest_future.result()
        candidates, transient = _bridge_candidates(bridge_jobs)

    fastest = {"type": "fastest", "segments": fastest_segments,
               **_summarise(fastest_segments)}

    best = min(candidates, key=lambda c: c["openMetres"], default=None)
    covered = None
    if best is not None and best["openMetres"] < fastest["openMetres"]:
        covered = best
        # re-summarise the fastest path with covered attribution so both
        # options share the same openMetres definition
        bridge = next(b for b in COVERED if b["id"] == covered["via"]["id"])
        fastest = {"type": "fastest", "segments": fastest_segments,
                   **_summarise(fastest_segments, bridge=bridge)}

    result = {"source": SOURCE, "fastest": fastest, "covered": covered}
    # a timed-out bridge leg may work next time, so don't freeze that answer
    if not transient:
        _cache_put(key, result)
    return copy.deepcopy(result)
