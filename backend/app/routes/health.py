"""Health check route."""

from fastapi import APIRouter

from app import config
from app.data import loaders

router = APIRouter(tags=["health"])


@router.get("/health")
def health():
    return {
        "status": "ok",
        "rooms": len(loaders.ROOMS),
        "buildings": len(loaders.CAMPUS["buildings"]),
        "ilmu": config.has_api_key(),
    }


@router.get("/ping")
def ping():
    """Legacy health check kept for existing clients."""
    return {"ok": True, "rooms": len(loaders.ROOMS), "vision": config.has_api_key()}
