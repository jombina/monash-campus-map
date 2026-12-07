# Naung

![Naung](docs/images/banner.jpg)

Shade for every freshie. Walk to class covered, in rain, heat or haze.

[Try it live](https://naung.onrender.com) · [Watch the video](https://drive.google.com/file/d/1h9oM3DFn-5eDngUvgFbc22CcfMuUEKoc/view?usp=drivesdk) · [User evidence](https://drive.google.com/drive/folders/1YahvlwC5yrhoIXgpqETXSFZG3Wmmwq22?usp=drive_link)

**First visit:** the API runs on a free server that sleeps when idle, so the first Ask or weather answer can take up to a minute. If it seems stuck, wait a moment and try again.

**Code:** the web app is on the [`campus-frontend`](https://github.com/jombina/naung/tree/campus-frontend) branch and the API on [`campus-backend`](https://github.com/jombina/naung/tree/campus-backend). Other branches are earlier work.

Naung (Malay for "shelter") is a campus map for Monash University Malaysia. It reads the live weather and picks the walk that keeps you out of it: quickest when it is clear, least open in rain or heat, least exposed in haze. An assistant built on ILMU understands signs, timetables and rojak questions, and walks you to the room one step at a time.

## Naung's features

### 1. Weather Shield

Naung reads live MET Malaysia weather (Open-Meteo adds heat and PM2.5 readings when its free service allows), or you set the weather yourself. It then tints the map and picks the walk: quickest when clear, least open in rain or heat, least exposed in haze. When you Ask, ILMU's chat model checks the live weather too, so its answer matches the mode.

<img src="docs/images/weather-modes.gif" alt="Map and recommended route change across Rain, Haze, Hot and Clear" width="320">

**Try it:** https://naung.onrender.com/?mode=demo

### 2. Two Ways, One Glance

Fastest and Covered routes side by side, with minutes and metres in the open. Auditorium 2 to the Library: 5 m open, or 0 m through the Level 3 bridge. ILMU's search models find your destination even from loose names or partial codes like "lib", and classrooms by the code on the door, like "6307" or "2101".

<img src="docs/images/compare-routes.gif" alt="Fastest and Covered routes from Auditorium 2 to the Library" width="320">

**Try it:** https://naung.onrender.com/?mode=demo

### 3. Snap and Go

Phone GPS drifts between tall buildings and drops out indoors, so the blue dot often lands in the wrong building. Snap the nearest room sign instead, and ILMU Vision sets exactly where you are. ILMU Vision reads the sign and matches it to the right room.

<img src="docs/images/snap-sign.gif" alt="Snapping the Auditorium 2 sign sets the start point" width="320">

**Try it:** https://naung.onrender.com/?mode=demo

### 4. Walk Me There

One step at a time with big one-hand buttons. The current step lights up with a moving dot, and the speaker reads each step aloud. ILMU's voice model reads each step aloud, with the browser voice as a fallback.

<img src="docs/images/steps-speaker.gif" alt="Covered route steps with the speaker button" width="320">

**Try it:** https://naung.onrender.com/?mode=demo

### 5. Timetable Snap

Snap your timetable and your next class shows on top, with when it starts and the walk to its room. ILMU Vision reads the class codes, times and rooms from the photo.

<img src="docs/images/timetable.gif" alt="Timetable photo turns into the next class card" width="320">

**Try it:** https://naung.onrender.com/?mode=demo

### 6. Poster to Plan

Screenshot an event poster from Instagram and upload it. The event lands in your Upcoming list, and finished ones are marked Past. ILMU Vision reads the event name, date, time and venue from the poster.

<img src="docs/images/poster-events.gif" alt="Event poster upload lands in the Upcoming list" width="320">

**Try it:** https://naung.onrender.com/?mode=demo

### 7. Tanya Naung

Type or talk in English, Malay or rojak, like asking a senior. An ILMU agent calls route, search and weather tools and fills in where you are going. Tap Find route and the walks are drawn. ILMU's speech model turns your voice into text, and ILMU's chat model plans the answer and picks the right tools.

<img src="docs/images/ask.gif" alt="Asking 'Hujan, how to go 6307' and getting the route" width="320">

**Try it:** https://naung.onrender.com/?mode=user

## Get started

### 1. Clone

```bash
git clone https://github.com/jombina/naung.git
cd naung
```

The frontend lives on branch `campus-frontend`, the backend on `campus-backend`.

### 2. Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Demo mode works without a backend.

### 3. Run the backend

```bash
git checkout campus-backend
cd backend
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt
echo ILMU_API_KEY=your-key > .env
.venv/Scripts/uvicorn app.main:app --reload
```

### 4. Run the checks

```bash
cd frontend
npm run test:unit
npm run lint
npm run build
```

Backend: `.venv/Scripts/python -m pytest -q`.

### 5. Build your own

To map another MazeMap campus, set `MAZEMAP_CAMPUS_ID` in `backend/app/config.py`, then list its places in `backend/app/data/campus.json` and its covered walkways in `backend/app/data/covered.json`.

## How Naung uses ILMU

| ILMU model | Where | What it does |
|---|---|---|
| `ilmu-v3.1` | Ask agent | Chat with tool calling: route, place search, weather. Up to 20 chat calls per question. A second key takes over if the first runs out. |
| `ilmu-vision-v1.3` | Snap | Reads room signs, timetables and event posters. |
| `ilmu-asr-v4.2` | Ask (voice) | Turns spoken questions into text, Safari on iPhone included. |
| `bge-m3` + `bge-reranker` | Search | Finds rooms from loose names and partial codes. |
| `ilmu-tts-v2.1` | Step sheet | Reads each step aloud; browser voice as fallback. |

Every AI feature has a prepared fallback, so the walk still finishes if a call fails.

**Example question**

```
Hujan, how to go 6307 from Aud 2?
```

The agent checks the weather (rain), finds Auditorium 2 and room 6307, and replies with the two places. Tap Find route and the walk with the fewest open metres is recommended on the map.

## Architecture

```mermaid
flowchart LR
  U[Phone browser] --> F[React + MapLibre + deck.gl<br/>campus-frontend]
  F --> B[FastAPI<br/>campus-backend]
  B --> I[ILMU<br/>chat, vision, ASR, TTS, embed]
  B --> M[MazeMap<br/>indoor rooms and routes]
  B --> W[MET Malaysia<br/>data.gov.my]
  F --> R[RainViewer radar<br/>Esri base map]
```

## Reference

### Weather modes

| Mode | Trigger | Recommended walk | Tag on the card |
|---|---|---|---|
| Clear | Default | The quickest walk | Quickest |
| Rain | Live rain | The most covered walk: fewest metres under open sky | Least open |
| Hot | Feels like 33 °C or more | The most covered walk: fewest metres under open sky | Least open |
| Haze | PM2.5 55 or more | The most indoor walk: fewest metres in outside air, counting roofed walkways with open sides | Least exposed |

### Stack

| Part | Tools |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, MapLibre GL JS, deck.gl, Motion |
| Backend | FastAPI, Uvicorn, Pydantic, openai SDK (ILMU is OpenAI-compatible) |
| Hosting | Render |
| Design | Google Stitch (Gemini) for some UI elements and the banner |
| Code | ILMUcode |

### Credits

| Source | Used for |
|---|---|
| ILMU (YTL AI Labs) | Chat, vision, speech and search models |
| MazeMap | Indoor rooms and routes (campus 415) |
| MET Malaysia via data.gov.my | Live weather |
| Open-Meteo | Forecasts |
| RainViewer | Rain radar |
| Esri / OpenStreetMap | Base map |

Team Brick Red Precipitate, ILMUcode Jom Bina 2026.
