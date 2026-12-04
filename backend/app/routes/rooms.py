"""Room lookup and routing routes: /find-room, /route, /api/buildings."""

from fastapi import APIRouter, HTTPException, Query

from app.data import loaders
from app.services import room_matcher
from app.services.room_matcher import WP_NODES

router = APIRouter(tags=["rooms"])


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
    """Graph-based route when both endpoints are waypoint nodes (or resolvable to
    them); falls back to straight-line estimate otherwise."""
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
