"""ILMU embeddings (BGE-M3) and rerank (bge-reranker) calls."""

import requests

from app import config


def embed(texts):
    """Embed one string or a list of strings; returns a list of vectors."""
    if not config.has_api_key():
        raise RuntimeError("ILMU_API_KEY not configured")
    if isinstance(texts, str):
        texts = [texts]
    resp = requests.post(
        f"{config.BASE_URL}/embeddings",
        headers={"Authorization": f"Bearer {config.API_KEY}",
                 "Content-Type": "application/json"},
        json={"model": config.EMBED_MODEL, "input": texts},
        timeout=config.EMBED_TIMEOUT_S,
    )
    resp.raise_for_status()
    data = resp.json()["data"]
    vectors = [None] * len(texts)
    for item in data:
        vectors[item["index"]] = item["embedding"]
    return vectors


def rerank(query: str, documents: list, top_n: int | None = None,
           return_documents: bool = False) -> list:
    """Score documents against a query; results sorted by relevance descending.

    Each result has an `index` pointing into the original `documents` list.
    """
    if not config.has_api_key():
        raise RuntimeError("ILMU_API_KEY not configured")
    payload = {
        "model": config.RERANK_MODEL,
        "query": query,
        "documents": documents,
        "return_documents": return_documents,
    }
    if top_n is not None:
        payload["top_n"] = top_n
    resp = requests.post(
        f"{config.BASE_URL}/rerank",
        headers={"Authorization": f"Bearer {config.API_KEY}",
                 "Content-Type": "application/json"},
        json=payload,
        timeout=config.EMBED_TIMEOUT_S,
    )
    resp.raise_for_status()
    return resp.json()["results"]
