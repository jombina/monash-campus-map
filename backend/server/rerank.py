"""Reranking with bge-reranker via the ILMU API.

Endpoint: POST https://api.ilmu.ai/v1/rerank
Set the ILMU_API_KEY environment variable before running.
"""

import os
import requests
from dotenv import load_dotenv
load_dotenv()

API_URL = "https://api.ilmu.ai/v1/rerank"
MODEL = "bge-reranker"


def rerank(query, documents, top_n=None, return_documents=False):
    """Score documents against a query; returns results sorted by relevance descending.

    Each result has an `index` pointing into the original `documents` list.
    """
    api_key = os.environ.get("ILMU_API_KEY")
    if not api_key:
        raise RuntimeError("Set the ILMU_API_KEY environment variable.")

    payload = {
        "model": MODEL,
        "query": query,
        "documents": documents,
        "return_documents": return_documents,
    }
    if top_n is not None:
        payload["top_n"] = top_n

    resp = requests.post(
        API_URL,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json=payload,
        timeout=60,
    )
    resp.raise_for_status()
    return resp.json()["results"]


if __name__ == "__main__":
    docs = [
        "Paris is the capital and most populous city of France.",
        "Berlin is the capital of Germany.",
        "France is a country in Western Europe.",
    ]
    results = rerank(
        "What is the capital of France?",
        docs,
        top_n=2,
        return_documents=True,
    )
    for r in results:
        print(f"score={r['relevance_score']:.4f}  {r['document']['text']}")
