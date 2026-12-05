"""FastAPI application entry point: app creation + router registration only."""

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import ask, events, health, rooms, snap, timetable, usage, voice, weather

app = FastAPI(title="Campus Agent Backend", version="1.0")

# Only the deployed frontend origin plus local dev may call the API.
ALLOWED_ORIGINS = [
    o for o in (os.environ.get("FRONTEND_ORIGIN", ""), "http://localhost:5173") if o
]

app.add_middleware(
    CORSMiddleware, allow_origins=ALLOWED_ORIGINS, allow_methods=["*"], allow_headers=["*"]
)

app.include_router(health.router)
app.include_router(rooms.router)
app.include_router(ask.router)
app.include_router(timetable.router)
app.include_router(events.router)
app.include_router(snap.router)
app.include_router(voice.router)
app.include_router(usage.router)
app.include_router(weather.router)
