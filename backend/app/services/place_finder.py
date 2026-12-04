"""Place search for the /ask agent: names and room codes -> routable places.

Room codes and exact names match the room index directly (free); free text
(rojak phrasing) is resolved with bge-m3 embeddings over the place names
plus bge-reranker on the top candidates. The corpus is embedded once per
process; each distinct query is one rerank call. When the embedding call
fails, a token-overlap shortlist keeps findPlace working.
"""

import re

from app import config
from app.clients import ilmu_embed
from app.data import loaders
from app.services import room_matcher, route_planner

# findPlace embeds the place-name corpus once per process; each distinct
# query then costs one rerank call over the shortlist.
_TOP_N = 12

_corpus: list | None = None     # place names, order fixed per process
_corpus_vectors: list = []      # aligned with _corpus, fetched once
_query_cache: dict = {}         # query text -> shortlist names

_CODE_TITLE = re.compile(r"^\w*\d")


def find_place(text: str) -> dict | None:
    """A place name/room code -> a routable place dict, or None."""
    text = (text or "").strip()
    if not text:
        return None
    room, score, quality, _ = room_matcher.find_room(text)
    if room and score >= 0.8 and quality not in ("digit", "nearest"):
        return _place_of(room)

    shortlist = _shortlist(text)
    if not shortlist:
        return None
    try:
        results = ilmu_embed.rerank(text, shortlist, top_n=1)
    except Exception:
        results = []
    if not results or results[0]["relevance_score"] < 0.3:
        return None
    best = shortlist[results[0]["index"]]
    room, score, _, _ = room_matcher.find_room(best)
    if room and score >= 0.5:
        return _place_of(room)
    return None


def plan_route(from_ref, to_ref) -> dict | None:
    """Route plan between two places; None when an endpoint is unresolved.

    The result carries the resolved endpoints (from/to place dicts) alongside
    the route options so /ask can report them like GET /route does.
    """
    from_place = _resolve_ref(from_ref)
    to_place = _resolve_ref(to_ref)
    if from_place is None or to_place is None:
        return None
    return {"source": route_planner.SOURCE,
            "from": from_place, "to": to_place,
            **route_planner.plan(from_place, to_place)}


def _resolve_ref(ref) -> dict | None:
    """A place id from findPlace, or a raw name, -> a routable place dict."""
    if not ref:
        return None
    ref = str(ref).strip()
    if ref.isdigit():
        p = loaders.POIS_BY_ID.get(ref)
        if p is not None:
            return {"placeId": str(p["poiId"]),
                    "name": _poi_name(p), "lat": p["lat"], "lon": p["lng"],
                    "z": p.get("floor")}
    return find_place(ref)


def _place_corpus() -> list:
    """Distinct human-readable place names (fixed order, per process)."""
    global _corpus
    if _corpus is None:
        seen, names = set(), []
        for r in loaders.ROOMS:
            title = r["title"].split(" | ")[0].strip()
            if title and title not in seen \
                    and not _CODE_TITLE.match(title) \
                    and r.get("poiId") is not None:
                seen.add(title)
                names.append(title)
        _corpus = names
    return _corpus


def _shortlist(text: str) -> list:
    """Top candidate names for a query: cosine over bge-m3 embeddings when
    the corpus is embedded, else token overlap. Query results are memoized
    so repeated questions cost no embedding calls."""
    key = text.lower()
    if key in _query_cache:
        return _query_cache[key]
    corpus = _place_corpus()
    if _ensure_corpus_vectors():
        top = _cosine_top(_embed([key])[0], _corpus_vectors, _TOP_N)
        result = [corpus[i] for i in top]
    else:
        result = sorted(corpus,
                        key=lambda t: _lex_score(key, t.lower()),
                        reverse=True)[:_TOP_N]
    _query_cache[key] = result
    return result


def _ensure_corpus_vectors() -> bool:
    """Embed the corpus once per process; False (lexical fallback) on
    failure — findPlace still works, just less fuzzily."""
    global _corpus_vectors
    if _corpus_vectors:
        return True
    if not config.has_api_key():
        return False
    try:
        _corpus_vectors = _embed(_place_corpus())
        return True
    except Exception:
        return False


def _embed(texts: list) -> list:
    return ilmu_embed.embed(texts)


def _lex_score(query: str, name: str) -> float:
    """Token-overlap score between a query and a place name (no network)."""
    q, n = set(query.split()), set(name.split())
    return len(q & n) / len(q | n) if q and n else 0.0


def _cosine_top(query_vec, doc_vecs, top_n: int) -> list:
    """Indices of the top_n doc vectors by cosine similarity to the query."""
    import math

    def norm(v):
        return math.sqrt(sum(x * x for x in v))

    qn = norm(query_vec) or 1.0
    scored = [(sum(a * b for a, b in zip(query_vec, dv))
               / (qn * (norm(dv) or 1.0)), i)
              for i, dv in enumerate(doc_vecs)]
    scored.sort(key=lambda x: -x[0])
    return [i for _, i in scored[:top_n]]


def _place_of(room: dict) -> dict:
    return {"placeId": str(room["poiId"]), "name": room["title"],
            "lat": room["lat"], "lon": room["lng"], "z": room.get("floorName")}


def _poi_name(poi: dict) -> str:
    return next(iter((poi.get("names") or {}).values()), str(poi.get("poiId")))
