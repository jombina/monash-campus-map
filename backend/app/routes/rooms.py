"""Room lookup and routing routes: /find-room, /route, /api/buildings."""

import json
from pathlib import Path

from fastapi import APIRouter, HTTPException, Query

from app.clients import mazemap
from app.data import loaders
from app.services import room_matcher, route_planner
from app.services.room_matcher import WP_NODES

router = APIRouter(tags=["rooms"])

FALLBACK_DIR = Path(__file__).resolve().parent.parent / "fallbacks"

# Prepared fallback routes for when MazeMap is unreachable, keyed by
# (fromPlaceId, toPlaceId). Library = its Level 3 POI (1000774330).
PREPARED_ROUTES = {
    ("1000776049", "1000776134"): FALLBACK_DIR / "route_aud2_to_6307.json",
    ("1000776049", "1000774330"): FALLBACK_DIR / "route_aud2_to_library.json",
}


def _level(poi: dict):
    """MazeMap's routing floor. floorName is only the sign label (ground "0"
    can be z=-1 in several buildings), so it is the fallback."""
    z = poi.get("z")
    if z is None:
        return poi.get("floorName")
    return int(z) if float(z).is_integer() else z


def _place(place_id: str) -> dict:
    poi = loaders.POIS_BY_ID.get(place_id)
    if not poi or not poi.get("point"):
        raise HTTPException(404, {"error": "place not found", "placeId": place_id})
    lon, lat = poi["point"]["coordinates"]
    return {"placeId": place_id, "name": poi.get("title") or place_id,
            "lat": lat, "lon": lon, "z": _level(poi)}


@router.get("/find-room")
def get_find_room(code: str = Query(..., min_length=1, max_length=200)):
    room, score, quality, alts = room_matcher.find_room(code)
    if not room:
        raise HTTPException(404, {"error": "room not found", "code": code,
                                  "alternatives": alts})
    room = dict(room)
    room["score"] = score
    room["matchQuality"] = quality
    if alts:
        room["alternatives"] = alts
    return room


@router.get("/route")
def get_route(from_: str = Query(None, alias="from"), to: str = "",
              fromLat: float = None, fromLng: float = None,
              fromNode: str = None):
    """Place-id request -> MazeMap indoor routing (fastest + covered options).

    Otherwise graph-based route when both endpoints are waypoint nodes (or
    resolvable to them); falls back to straight-line estimate otherwise.
    """
    if from_ and to and from_.isdigit() and to.isdigit():
        src = _place(from_)
        dst = _place(to)
        try:
            result = route_planner.plan(src, dst)
        except Exception as exc:
            fallback_path = PREPARED_ROUTES.get((from_, to))
            if fallback_path:
                result = json.loads(fallback_path.read_text(encoding="utf-8"))
                result["fallback"] = True
                result.pop("preparedFor", None)
            elif isinstance(exc, mazemap.NoPath):
                result = route_planner.estimate(src, dst)
            else:
                raise HTTPException(502, {"error": "mazemap routing failed",
                                          "detail": str(exc)[:200]}) from exc
        result["from"] = src
        result["to"] = dst
        return result

    trace = []
    # resolve 'to' -> waypoint node or room coordinates
    dst_node = to if to in WP_NODES else None
    dest = None
    if not dst_node:
        dest, score, quality, alts = room_matcher.find_room(to)
        if not dest:
            raise HTTPException(404, {"error": "destination not found", "to": to})
        dst_node = room_matcher.nearest_building_room(dest)

    # resolve 'from' -> waypoint node
    src_node = fromNode if fromNode in WP_NODES else None
    if not src_node and fromLat is not None:
        src_node = min(WP_NODES, key=lambda n:
            (WP_NODES[n]["lat"] - fromLat) ** 2 + (WP_NODES[n]["lng"] - (fromLng or 0)) ** 2)

    if src_node and dst_node:
        gr = room_matcher.graph_route(src_node, dst_node)
        if gr:
            gr["source"] = "waypoint-graph"
            return gr
    # fallback: straight line
    if dest is None:
        raise HTTPException(404, {"error": "no route", "to": to})
    if fromLat is None and from_:
        try:
            fromLat, fromLng = map(float, from_.split(","))
        except ValueError:
            raise HTTPException(400, {"error": "invalid 'from', expected 'lat,lng'",
                                      "from": from_})
    if fromLat is None:
        fromLat, fromLng = 3.0652, 101.6071
    return room_matcher.route_between(fromLat, fromLng, dest["lat"], dest["lng"],
                                      dest["roomId"])


@router.get("/api/buildings")
def buildings():
    """Building list for autocomplete: id, name, and entrance coordinates."""
    return [
        {
            "id": b["id"],
            "name": b["name"],
            "entrance": b.get("entrance", {"lat": b["lat"], "lng": b["lng"]}),
        }
        for b in loaders.CAMPUS["buildings"]
    ]
