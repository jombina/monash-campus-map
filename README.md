# Monash Malaysia — Campus Wayfinding Map

A self-contained interactive campus map of Monash University Malaysia (Bandar Sunway)
with indoor room layouts, a global floor toggler, and a walking-time navigation system.

Built from OpenStreetMap building footprints + MazeMap indoor POI data (public API).

---

## Quick start

Just open **`campus-map.html`** in any browser (double-click works — no server needed,
no build step needed to *view*). Internet is required for the basemap tiles and
MapLibre library (loaded from CDN).

### ⚠️ "Access blocked" after downloading this file?

If you **downloaded** the HTML from GitHub, Windows marks it as coming from the
Internet and Chrome/Edge refuses to run its scripts. This is a Windows security
flag, not a problem with the file. Fix (choose one):

- **Right-click** `campus-map.html` → **Properties** → tick **"Unblock"** at the
  bottom → OK. Then open the file.
- Or in PowerShell: `Unblock-File .\campus-map.html`
- Or **clone the repo with Git instead of downloading** — cloned files are never
  blocked:
  ```
  git clone https://github.com/Jombina/monash-campus-map.git
  ```

## Features

- **Solid 3D campus** on load (buildings extruded by real floor counts, colour-coded).
- **Global floor toggler** (`Floor: All / L0–L9`, top of map) — pick a level and that
  level's layout appears across **all buildings at once**: opaque pastel room slabs,
  white 3D wall outlines, room labels. Grey/unlabelled structures are filtered out.
- **Room search** (sidebar) — searches all ~2,500 rooms campus-wide; clicking a result
  flies to it and opens its floor.
- **Navigation** (🧭 Navigate button) — pick start and destination via autocomplete,
  get a dashed blue route line, walking-ETA, distance, floor changes, and step list.
  During navigation only the route's rooms are labelled (blue chips).
- Per-building floor lists in the sidebar.

## Development workflow

`campus-map.html` is **generated** — it embeds ~2.2 MB of data. To make changes:

1. Edit `_campus2d_template.html` (it has `__BUILDINGS__` / `__FLOORS__` placeholders
   and all the app JS/CSS).
2. Run the build:
   ```
   python build_campus_map.py
   ```
   (Python 3, no dependencies.)
3. Refresh `campus-map.html` in the browser. Tip: serve the folder with
   `python -m http.server 8000` and open `http://localhost:8000/campus-map.html`
   so browser caching doesn't bite.

## Data files

| File | What it is |
|---|---|
| `buildings.geojson` | 14 building footprints (OSM). Properties: `name`, `building:levels`, `amenity`, … |
| `floors.geojson` | 3,063 indoor features from MazeMap. Per-feature properties: `bId` (MazeMap building id), `bName`, `floorId`, `floorName` (level string), `z` (storey number, 0 = basement), `title` (room number/name), `type` (Office / Wet Lab / Lecture Theatre / …), `color` (hex used by the UI), `kind` (room/elevator/stairs/shelf). |
| `pois_all.json` | Raw MazeMap API response (superset of floors.geojson), kept for reference. |

### Key constants in the template

- `BID_TO_NAME` — maps MazeMap building ids → campus building names (B2, B3, …).
- `GREY` set in `apply3dLayout()` — hex colours filtered out of level mode
  (unclassified rooms, circulation, store rooms, offices, lifts/stairs).
- `WALK_SPEED`, `FLOOR_CHANGE_S` — navigation ETA parameters.
- `WALL_H`, `WALL_T` — 3D wall height/thickness.
- `pastelize()` — blends room colours toward white for the pastel look.

## Refreshing the indoor data

If room layouts change upstream, re-fetch from MazeMap's public API:

```
python fetch_pois.py          # writes pois_all.json (paginates all POIs of campus 415)
python build_floors_geojson.py  # (in the project folder) converts to floors.geojson
python build_campus_map.py
```

MazeMap API used: `https://api.mazemap.com/api/campus/415/pois/?srid=4326&fromid=<lastId>`
(campus 415 = Monash Malaysia). Usage for a public deployment should be cleared
with Monash/MazeMap.

## Indoor routing (backend)

`GET /route?from=<placeId>&to=<placeId>` calls the MazeMap routing API
(`routing.mazemap.com/routing/path`, campus 415) for real corridor-level walking
paths. Place ids are MazeMap poiIds from `pois_all.json` — e.g. Auditorium 2 =
`1000776049`, room 6307 = `1000776134`, Library (Level 1) = `1000774553`.

The response has two options:

- `fastest` — the direct MazeMap path.
- `covered` — the path forced through a roofed bridge
  (`backend/app/data/covered.json`, each bridge has two door endpoints
  `endA`/`endB`: B6A–B7 L3, B5-B4 L1, B5-B3 L1, Link Deck B5A-B6B L3).
  MazeMap has no bridge edges, so the route is MazeMap(start -> endA) + a
  straight line across the bridge + MazeMap(endB -> target); every bridge is
  tried in both door directions and the one with the least open air wins.
  "Covered" metres = the bridge line plus outdoor segments within 15 m of a
  door: rain-safe but **not** haze-safe. Each option reports `openMetres`
  (outdoor, away from any bridge), `indoorMetres`, `coveredMetres`, `floors`
  and totals. If no bridge beats the fastest route, `covered` is `null`.

Each segment carries `coords`, `metres`, `seconds`, `floor` and `indoor`
(MazeMap `buildingId` set). If MazeMap is unreachable, prepared fallback routes
are served for Auditorium 2 -> 6307 and Auditorium 2 -> Library
(`backend/app/fallbacks/`), marked `"fallback": true`.

Indoor routes: MazeMap (competition terms 9.4).

## Ask agent (backend)

`POST /ask` answers a rojak weather/route question in one shot. Send either a
`text` form field or an `audio` file (the clip is transcribed first). The agent
pipeline runs ILMU chat (extract from/to places from the question) → MetMalaysia
weather via data.gov.my (`api.data.gov.my/weather/forecast` for Subang Jaya +
`/weather/warning`, open data, credit "MET Malaysia via data.gov.my") → the
cached MazeMap route above → a reply that recommends the covered option when
the forecast is rain/haze and a covered route exists, else the fastest route.
The response carries `reply`, `weather`, `route` (with both options), and a
`trace` of the agent steps (heard → understand → weather → route). If ILMU or
MetMalaysia is unreachable, a prepared covered-route answer is served with
`"fallback": true` (logs only). API keys are read from the environment or a
gitignored `backend/.env` (python-dotenv; real env vars still win).

## Known limitations

- Map walking times are straight-line approximations with a corridor detour
  factor; the backend `/route` endpoint uses the MazeMap routing graph instead.
- MazeMap terms of use for the routing API not checked yet.
- Basemap tiles from OpenStreetMap; attribution shown on the map.
