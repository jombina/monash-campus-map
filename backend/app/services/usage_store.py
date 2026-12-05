"""Usage log storage: Supabase when configured, else a local JSONL file.

record() never raises: a Supabase failure falls back to the file, and a file
failure is dropped, because logging must never affect the user.
summary() reads the same store and returns counts for the pitch.
"""

import json
import logging
import os
from datetime import datetime, timezone

from app import config
from app.clients import supabase
from app.services.usage_schema import UsageEvent

TABLE = "usage_events"
SUMMARY_VIEW = "usage_summary"
log = logging.getLogger(__name__)


def to_row(e: UsageEvent) -> dict:
    ts = datetime.fromtimestamp(e.ts / 1000, tz=timezone.utc).isoformat()
    return {"session_id": e.sessionId, "event": e.event, "props": e.props, "ts": ts}


def _append_file(row: dict) -> None:
    path = config.usage_log_path()
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def record(e: UsageEvent) -> str:
    """Store one event; returns where it went ("supabase" | "file" | "dropped")."""
    row = to_row(e)
    sb = config.supabase_settings()
    if sb:
        try:
            supabase.insert_row(*sb, TABLE, row)
            return "supabase"
        except Exception as err:  # network/HTTP: keep the event locally instead
            log.warning("usage: supabase insert failed (%s), writing to file", err)
    try:
        _append_file(row)
        return "file"
    except OSError as err:
        log.warning("usage: file write failed (%s), event dropped", err)
        return "dropped"


def summarize(rows: list[dict]) -> dict:
    """Pure: raw rows -> {sessions, events, byEvent, helped}."""
    by_event: dict[str, int] = {}
    helped = {"yes": 0, "no": 0}
    sessions = set()
    for r in rows:
        ev = r.get("event")
        by_event[ev] = by_event.get(ev, 0) + 1
        sessions.add(r.get("session_id"))
        ans = (r.get("props") or {}).get("answer")
        if ev == "helped" and ans in helped:
            helped[ans] += 1
    return {"sessions": len(sessions), "events": sum(by_event.values()),
            "byEvent": by_event, "helped": helped}


def from_view(rows: list[dict]) -> dict:
    """Pure: usage_summary view rows ({key, n}) -> same shape as summarize()."""
    by_event: dict[str, int] = {}
    helped = {"yes": 0, "no": 0}
    sessions = 0
    for r in rows:
        key, n = str(r.get("key")), int(r.get("n") or 0)
        if key == "_sessions":
            sessions = n
        elif key.startswith("helped:"):
            ans = key.split(":", 1)[1]
            if ans in helped:
                helped[ans] = n
        else:
            by_event[key] = n
    return {"sessions": sessions, "events": sum(by_event.values()),
            "byEvent": by_event, "helped": helped}


def _read_file() -> list[dict]:
    rows = []
    try:
        with open(config.usage_log_path(), encoding="utf-8") as f:
            for line in f:
                try:
                    rows.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
    except OSError:
        pass
    return rows


def summary() -> dict:
    sb = config.supabase_settings()
    if sb:
        try:
            return {**from_view(supabase.select_all(*sb, SUMMARY_VIEW)), "source": "supabase"}
        except Exception as err:
            log.warning("usage: supabase summary failed (%s), reading file", err)
    return {**summarize(_read_file()), "source": "file"}
