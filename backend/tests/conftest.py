"""Shared fixtures: TestClient with ILMU calls stubbed (no network)."""

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture
def client():
    from app.main import app
    return TestClient(app)


@pytest.fixture
def fake_key(monkeypatch):
    """Provide a fake API key so client code paths are reachable."""
    monkeypatch.setenv("ILMU_API_KEY", "test-key")
    # reset cached clients so they pick up the env var
    import app.clients.ilmu_chat as ic
    ic._client = None
    yield
    ic._client = None
