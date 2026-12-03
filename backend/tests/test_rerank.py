import os
import requests
from dotenv import load_dotenv

load_dotenv()

API_URL = "https://api.ilmu.ai/v1/rerank"
MODEL = "bge-reranker"

def test_reranker():
    api_key = os.getenv("ILMU_API_KEY")

    if not api_key:
        print("Error: API key not found.")
        return

    query = "Where can I get halal food?"

    documents = [
        "The library provides computers and printing services.",
        "The cafeteria serves halal food and drinks.",
        "The student lounge has comfortable seating.",
        "The campus convenience store sells snacks."
    ]

    print("Testing BGE Reranker...")

    try:
        response = requests.post(
            API_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            },
            json={
                "model": MODEL,
                "query": query,
                "documents": documents,
                "top_n": 4,
                "return_documents": True
            },
            timeout=60
        )

        response.raise_for_status()
        result = response.json()

        print("\nReranking successful!")
        print("Query:", query)
        print("\nRanked documents:")

        for rank, item in enumerate(result["results"], start=1):
            print(f"\nRank {rank}")
            print("Score:", item["relevance_score"])
            print("Document:", item["document"])

    except (requests.exceptions.RequestException, KeyError) as e:
        print("Reranking failed:", e)


if __name__ == "__main__":
    test_reranker()