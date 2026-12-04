"""Route planning on top of the MazeMap routing client.

plan(from, to) returns two options:
- "fastest": direct MazeMap path between the two points.
- "covered": start -> nearest roofed bridge door -> straight line across the
  bridge -> other door -> end. MazeMap has no bridge edges, so the crossing
  itself is drawn as a straight line counted as coveredMetres (~1.3 s per
  metre); only the approach legs use MazeMap. Every bridge is tried in both
  door orders, and the option with the least openMetres wins — or covered is
  None when no bridge beats the fastest route's open-air metres. "Covered"
  metres also include outdoor approach segments passing within 15 m of a
  bridge door; indoor metres stay indoor, other outdoor metres stay open.

Each option carries total metres, minutes, openMetres, indoorMetres and floors.
"""

import math

from app.clients import mazemap
from app.data.loaders import COVERED

SOURCE = "Indoor routes: MazeMap"

# Outdoor metres within this distance of a bridge door count as covered.
COVERED_PROXIMITY_M = 15.0

# Seconds per metre walking the straight bridge line between the two doors.
BRIDGE_SECONDS_PER_M = 1.3

# Rough metre length of one degree at this latitude (proximity test only; the
# reported distances come from MazeMap).
_M_PER_DEG_LAT = 111320.0
_M_PER_DEG_LNG = 111320.0 * math.cos(math.radians(3.064))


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


def _plan_covered(from_place: dict, to_place: dict, fastest_open_m: float) -> dict | None:
    """Try every bridge (both door orders); keep the least-openMetres option.

    MazeMap legs: start -> endA, endB -> target; the endA->endB crossing is a
    straight line. Returns None when no bridge beats the fastest route's
    open-air metres. Raises on MazeMap failure.
    """
    best = None
    for bridge in COVERED:
        for enter, exit_ in ((bridge["endA"], bridge["endB"]),
                             (bridge["endB"], bridge["endA"])):
            segs_a = mazemap.getPath(from_place["lat"], from_place["lon"],
                                     from_place["z"], enter["lat"], enter["lon"],
                                     enter["z"])
            segs_b = mazemap.getPath(exit_["lat"], exit_["lon"], exit_["z"],
                                     to_place["lat"], to_place["lon"], to_place["z"])
            all_segments = segs_a + segs_b
            line_m = _bridge_line_m(bridge)
            summary = _summarise(all_segments, bridge=bridge, bridge_line_m=line_m)
            candidate = {
                "type": "covered",
                "via": {"id": bridge["id"], "name": bridge["name"]},
                "segments": all_segments,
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
            if best is None or candidate["openMetres"] < best["openMetres"]:
                best = candidate

    if best is None or best["openMetres"] >= fastest_open_m:
        return None
    return best


def plan(from_place: dict, to_place: dict) -> dict:
    """Two route options between MazeMap-style points.

    Each place: {lat, lon, z} (z = MazeMap floor). covered is None when no
    bridge option beats the fastest route. Raises RuntimeError if MazeMap is
    unreachable — callers fall back.
    """
    fastest_segments = mazemap.getPath(from_place["lat"], from_place["lon"],
                                       from_place["z"],
                                       to_place["lat"], to_place["lon"], to_place["z"])
    fastest = {"type": "fastest", "segments": fastest_segments,
               **_summarise(fastest_segments)}

    covered = _plan_covered(from_place, to_place, fastest["openMetres"])
    if covered:
        # re-summarise the fastest path with covered attribution so both
        # options share the same openMetres definition
        bridge = next(b for b in COVERED if b["id"] == covered["via"]["id"])
        fastest = {"type": "fastest", "segments": fastest_segments,
                   **_summarise(fastest_segments, bridge=bridge)}
    return {"source": SOURCE, "fastest": fastest, "covered": covered}
