"""Static data loading: room index, waypoint graph, campus buildings, event store."""

import json
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = APP_DIR.parent
DATA_DIR = APP_DIR / "data"

EVENTS_FILE = BACKEND_DIR / "events.json"
AUDIO_CACHE_DIR = BACKEND_DIR / "audio_cache"


def load_json(path: Path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


ROOMS = load_json(DATA_DIR / "rooms.json")
WP = load_json(DATA_DIR / "waypoints.json")
WP_NODES = WP["nodes"]
WP_EDGES = WP["edges"]
WALK_SPEED = WP["meta"]["walkSpeedMPerMin"]

CAMPUS = load_json(DATA_DIR / "campus.json")

# Hand-tagged roofed bridge segments (rain-safe but not haze-safe).
COVERED = load_json(DATA_DIR / "covered.json")

# MazeMap POI export: place ids -> lat/lon/floor for routing endpoints.
POIS = load_json(APP_DIR.parent.parent / "pois_all.json")["pois"]
POIS_BY_ID = {str(p["poiId"]): p for p in POIS if p.get("poiId") is not None}


def load_events() -> list:
    if not EVENTS_FILE.exists():
        return []
    try:
        return json.loads(EVENTS_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []


def save_events(store: list) -> None:
    EVENTS_FILE.write_text(json.dumps(store, indent=1), encoding="utf-8")
