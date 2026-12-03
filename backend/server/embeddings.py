"""Embeddings with BGE-M3 via the ILMU API.

OpenAI-compatible endpoint: POST https://api.ilmu.ai/v1/embeddings
Set the ILMU_API_KEY environment variable before running.
"""

import os
import requests
from dotenv import load_dotenv

load_dotenv()

API_URL = "https://api.ilmu.ai/v1/embeddings"
MODEL = "bge-m3"  # native vector size: 1024, max input: 8192 tokens


def embed(texts):
    """Embed one string or a list of strings (up to 2048 items per request)."""
    api_key = os.environ.get("ILMU_API_KEY")
    if not api_key:
        raise RuntimeError("Set the ILMU_API_KEY environment variable.")

    if isinstance(texts, str):
        texts = [texts]

    resp = requests.post(
        API_URL,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json={"model": MODEL, "input": texts},
        timeout=60,
    )
    resp.raise_for_status()
    data = resp.json()["data"]
    # preserve input order via the index field
    embeddings = [None] * len(texts)
    for item in data:
        embeddings[item["index"]] = item["embedding"]
    return embeddings if len(embeddings) > 1 else embeddings[0]


if __name__ == "__main__":
    vectors = embed(
        [
            "Paris is the capital of France.",
            "Tokyo is the capital of Japan.",
        ]
    )
    for i, v in enumerate(vectors):
        print(f"doc {i}: dim={len(v)}, first 3 values: {v[:3]}")
