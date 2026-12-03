import os
import requests
from dotenv import load_dotenv

load_dotenv()

API_URL = "https://api.ilmu.ai/v1/embeddings"
MODEL = "bge-m3"

def test_embedding():
    api_key = os.getenv("ILMU_API_KEY")

    if not api_key:
        print("Error: API key not found.")
        return

    texts = [
        "Find halal food near the library.",
        "Where can I print my lecture notes?",
        "I want to buy a drink."
    ]

    print("Testing BGE-M3...")

    try:
        response = requests.post(
            API_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            },
            json={
                "model": MODEL,
                "input": texts
            },
            timeout=60
        )

        response.raise_for_status()
        result = response.json()

        embeddings = result["data"]

        print("\nEmbedding successful!")

        for item in embeddings:
            vector = item["embedding"]

            print(f"\nText: {texts[item['index']]}")
            print("Vector dimensions:", len(vector))
            print("First 5 values:", vector[:5])

    except (requests.exceptions.RequestException, KeyError) as e:
        print("Embedding failed:", e)


if __name__ == "__main__":
    test_embedding()