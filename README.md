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

## Known limitations

- Routes are straight-line approximations with a corridor detour factor — not
  turn-by-turn through the real path network (MazeMap's routing graph isn't public).
- Basemap tiles from OpenStreetMap; attribution shown on the map.

## Credits

- **ILMU** (YTL AI Labs) — LLM, vision, speech and embedding models behind Ask and Snap.
- **MazeMap** — indoor POI data and indoor routing (campus 415, Monash Malaysia).
- **MET Malaysia** via [data.gov.my](https://data.gov.my) — live weather observations.
- **Open-Meteo** — weather forecasts for the weather mode.
- **RainViewer** — rain radar tiles.
- **OpenStreetMap / OpenFreeMap** — basemap tiles.

