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
    from app import config
    import app.clients.ilmu_keys as ik
    monkeypatch.setattr(config, "API_KEY", "test-key")
    monkeypatch.setattr(config, "API_KEY_2", "")
    ik._clients.clear()
    yield
    ik._clients.clear()
