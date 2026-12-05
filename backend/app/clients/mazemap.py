"""MazeMap routing API client: real indoor/outdoor walking paths for campus 415.

Docs: routing.mazemap.com/routing/path — send source/target lat/lon/z (floor),
get back one LineString per segment with metres, seconds, floor (z) and
buildingId (set = indoors, null = outdoors).
"""

import math

import requests

from app.config import MAZEMAP_TIMEOUT_S

ROUTING_URL = "https://routing.mazemap.com/routing/path/"

# Rough metre length of one degree at this latitude (used for detour-free
# nearest-bridge comparisons only, not for reported distances).
_M_PER_DEG_LAT = 111320.0
_M_PER_DEG_LNG = 111320.0 * math.cos(math.radians(3.064))


class NoPath(RuntimeError):
    """MazeMap answered, but it has no path for this pair (retrying won't help)."""


def _distance_m(lat1, lon1, lat2, lon2) -> float:
    """Planar approximation in metres — fine at campus scale (couple hundred m)."""
    return math.hypot((lat2 - lat1) * _M_PER_DEG_LAT,
                      (lon2 - lon1) * _M_PER_DEG_LNG)


def _segment(feature: dict) -> dict:
    props = feature.get("properties", {})
    coords = feature.get("geometry", {}).get("coordinates", [])
    return {
        "coords": coords,
        "metres": round(props.get("m", 0.0), 1),
        "seconds": round(props.get("timeEstimateSeconds", 0.0), 1),
        "floor": props.get("z"),
        "indoor": props.get("buildingId") is not None,
    }


def getPath(source_lat: float, source_lon: float, source_z,
            target_lat: float, target_lon: float, target_z) -> list:
    """MazeMap path source -> target as a list of segments.

    Each segment: {coords, metres, seconds, floor, indoor}. indoor is True when
    the segment's buildingId is set. Raises RuntimeError on HTTP/parse failure so
    callers can fall back.
    """
    params = {
        "srid": 4326,
        "hc": "false",
        "sourcelat": source_lat,
        "sourcelon": source_lon,
        "sourcez": source_z,
        "targetlat": target_lat,
        "targetlon": target_lon,
        "targetz": target_z,
        "lang": "en",
        "distanceunitstype": "metric",
        "mode": "PEDESTRIAN",
    }
    resp = requests.get(ROUTING_URL, params=params, timeout=MAZEMAP_TIMEOUT_S)
    if 400 <= resp.status_code < 500 and resp.status_code != 429:
        raise NoPath(f"mazemap has no path (HTTP {resp.status_code})")
    resp.raise_for_status()
    data = resp.json()
    path = data.get("path") or {}
    segments = [_segment(f) for f in path.get("features", []) if f.get("geometry")]
    if not segments:
        raise NoPath("mazemap returned no path segments")
    return segments


def nearest_covered(lat: float, lon: float, covered: list) -> dict:
    """Closest roofed bridge entry to a point (planar metres)."""
    return min(covered, key=lambda c: _distance_m(lat, lon, c["lat"], c["lon"]))
