"""Supabase REST (PostgREST) client: insert one row, read a view.

Uses the service key, so it must only ever run on the backend. One try,
5 s timeout; raises on any HTTP or network failure so the caller can fall
back to the local file.
"""

import httpx

TIMEOUT_S = 5


def _headers(key: str) -> dict:
    return {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}


def insert_row(url: str, key: str, table: str, row: dict) -> None:
    r = httpx.post(f"{url}/rest/v1/{table}", json=row,
                   headers={**_headers(key), "Prefer": "return=minimal"}, timeout=TIMEOUT_S)
    r.raise_for_status()


def select_all(url: str, key: str, table: str) -> list[dict]:
    r = httpx.get(f"{url}/rest/v1/{table}", params={"select": "*"},
                  headers=_headers(key), timeout=TIMEOUT_S)
    r.raise_for_status()
    return r.json()
