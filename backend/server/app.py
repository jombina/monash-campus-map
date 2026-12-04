"""Campus Companion navigation server.

Serves the frontend and a JSON API:
  GET  /api/route?from=<building>&to=<building>   -> route with step-by-step instructions
  GET  /api/audio?text=<text>                     -> ILMU TTS audio (mp3, cached on disk)
  GET  /api/health                                -> basic status
"""

import hashlib
import json
import math
import os
import sys

from flask import Flask, jsonify, request, send_from_directory

# Allow running from the backend root (e.g. gunicorn server.app:app).
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import tts

app = Flask(__name__, static_folder="../../monash-campus-map", static_url_path="")


@app.after_request
def add_cors(resp):
    # Allow the GitHub Pages site to call this API cross-origin.
    resp.headers["Access-Control-Allow-Origin"] = "*"
    return resp

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO_DIR = os.path.join(BASE_DIR, "server", "audio_cache")
os.makedirs(AUDIO_DIR, exist_ok=True)

with open(os.path.join(BASE_DIR, "campus.json"), encoding="utf-8") as f:
    CAMPUS = json.load(f)
BUILDINGS = {b["id"]: b for b in CAMPUS["buildings"]}

# Placeholder route planner: hard-coded checkpoint sequence between buildings.
# A real one would compute a path from campus building coordinates.
CHECKPOINT_TEMPLATES = [
    ("Exit {origin} and head towards the main walkway.", "main walkway"),
    ("Follow the covered walkway past the library.", "library"),
    ("Continue straight past the cafeteria on your right.", "cafeteria"),
    ("Turn left at the fountain plaza.", "fountain plaza"),
    ("Walk towards the {destination} entrance.", "{destination} entrance"),
    ("You have arrived at {destination}.", "{destination}"),
]


def build_route(origin, destination):
    """Generate checkpoint steps between two buildings using campus.json coords."""
    steps = []
    src, dst = BUILDINGS.get(origin), BUILDINGS.get(destination)

    if src and dst and src is not dst:
        steps.append({
            "step": 1,
            "instruction": f"Exit {src['name']} via the main entrance and head towards the campus walkway.",
            "checkpoint": f"{src['id']} entrance",
            "arrived": False,
        })
        steps.append({
            "step": 2,
            "instruction": _heading_step(src, dst),
            "checkpoint": "campus walkway",
            "arrived": False,
        })
        steps.append({
            "step": 3,
            "instruction": (
                f"Walk approximately {int(haversine(src, dst))} metres towards "
                f"{dst['name']}; it has {dst.get('levels', '?')} levels."
            ),
            "checkpoint": f"{dst['id']} vicinity",
            "arrived": False,
        })
        steps.append({
            "step": 4,
            "instruction": f"You have arrived at {dst['name']}.",
            "checkpoint": f"{dst['id']} entrance",
            "arrived": True,
        })
    else:
        # Fallback for free-text names without matching buildings
        for i, (tmpl, checkpoint) in enumerate(CHECKPOINT_TEMPLATES, start=1):
            text = tmpl.format(origin=origin, destination=destination)
            is_final = i == len(CHECKPOINT_TEMPLATES)
            steps.append({
                "step": i,
                "instruction": text,
                "checkpoint": checkpoint.format(origin=origin, destination=destination),
                "arrived": is_final,
            })

    return {
        "origin": origin,
        "destination": destination,
        "steps": steps,
        "total_steps": len(steps),
    }


def haversine(a, b):
    lat1, lng1, lat2, lng2 = map(math.radians, (a["lat"], a["lng"], b["lat"], b["lng"]))
    dlat, dlng = lat2 - lat1, lng2 - lng1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def _heading_step(src, dst):
    """Cardinal direction from src to dst in campus coordinates."""
    bearing = math.degrees(math.atan2(dst["lng"] - src["lng"], dst["lat"] - src["lat"]))
    dirs = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"]
    return f"Head {dirs[int(((bearing % 360) + 22.5) // 45 % 8)]} along the main walkway."


@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "tts_ready": bool(os.environ.get("ILMU_API_KEY"))})


@app.get("/api/route")
def route():
    origin = request.args.get("from", "Building 2")
    destination = request.args.get("to", "Building 3")
    return jsonify(build_route(origin, destination))


@app.get("/api/buildings")
def buildings():
    """Building list for autocomplete: id, name, and entrance coordinates."""
    return jsonify([
        {
            "id": b["id"],
            "name": b["name"],
            "entrance": b.get("entrance", {"lat": b["lat"], "lng": b["lng"]}),
        }
        for b in CAMPUS["buildings"]
    ])


@app.get("/api/audio")
def audio():
    text = request.args.get("text", "").strip()
    if not text:
        return jsonify({"error": "Missing 'text' query parameter."}), 400

    # English is forced for all navigation audio; include the language in the
    # cache key so audio synthesized under a previous language is never reused.
    lang = "en"
    key = hashlib.sha256(f"{lang}|{text}".encode("utf-8")).hexdigest()[:24]
    path = os.path.join(AUDIO_DIR, key)
    if not os.path.exists(f"{path}.mp3"):
        try:
            tts.synthesize(text, language=lang, out_path=path)
        except Exception as exc:  # surface TTS failure to the client
            return jsonify({"error": f"TTS synthesis failed: {exc}"}), 502
    return send_from_directory(AUDIO_DIR, f"{path.split(os.sep)[-1]}.mp3", mimetype="audio/mpeg")


@app.get("/")
def index():
    return send_from_directory("../frontend", "index.html")


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
