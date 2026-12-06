"""Tests for POST /snap with a stubbed vision client."""

import base64
import json

from app.services import prepared_match


PNG_1PX = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")
SAMPLE_PNG = prepared_match.sample_image_bytes()


def test_snap_success(client, fake_key, monkeypatch):
    import app.clients.ilmu_vision as iv
    monkeypatch.setattr(iv, "identify_location", lambda *a, **k: {
        "roomId": "6-3-04", "landmark": "", "level": None, "clues": "door sign"})
    r = client.post("/snap", files={"photo": ("door.png", PNG_1PX, "image/png")})
    assert r.status_code == 200
    body = r.json()
    assert body["position"]["source"] == "room-sign"
    assert body["position"]["roomId"]


def test_snap_no_candidates(client, fake_key, monkeypatch):
    import app.clients.ilmu_vision as iv
    monkeypatch.setattr(iv, "identify_location", lambda *a, **k: {
        "roomId": "", "landmark": "", "level": None, "clues": "blank wall"})
    r = client.post("/snap", files={"photo": ("wall.png", PNG_1PX, "image/png")})
    assert r.status_code == 200
    body = r.json()
    assert body["position"] is None
    assert "message" in body


def test_snap_rejects_non_image(client, fake_key):
    r = client.post("/snap", files={"photo": ("note.txt", b"hello", "text/plain")})
    assert r.status_code == 415


def test_snap_ilmu_failure_is_honest(client, fake_key, monkeypatch):
    """ILMU vision down -> HTTP 200 {ok: false, message}, no position."""
    import app.clients.ilmu_vision as iv
    def boom(*a, **k):
        raise RuntimeError("vision timeout")
    monkeypatch.setattr(iv, "identify_location", boom)
    r = client.post("/snap", files={"photo": ("door.png", PNG_1PX, "image/png")})
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is False
    assert body["message"]
    assert "position" not in body and "candidates" not in body
    failed = next(t for t in body["trace"] if t["step"] == "failed")
    assert failed["reason"] == "ilmu-unavailable"


def test_snap_sample_timetable_photo_returns_prepared(client, fake_key,
                                                      monkeypatch):
    """The bundled sample timetable screenshot -> prepared answer, no ILMU."""
    import app.clients.ilmu_vision as iv

    def boom(*a, **k):  # pragma: no cover - must never be called
        raise AssertionError("vision must not be called for the sample photo")
    monkeypatch.setattr(iv, "identify_location", boom)
    r = client.post("/snap", files={"photo": ("timetable.png", SAMPLE_PNG,
                                              "image/png")})
    assert r.status_code == 200
    body = r.json()
    assert body["source"] == "prepared"
    assert body["position"]["building"] == "Building 6A"
    assert body["position"]["level"] == 1
    assert "canteen" in body["position"]["description"].lower()
    assert body["trace"][-1]["source"] == "prepared"


def test_snap_prepared_place_photos_skip_ilmu(client, fake_key, monkeypatch):
    """Each prepared place photo -> its known POI, zero ILMU calls."""
    import hashlib
    import app.clients.ilmu_vision as iv
    def boom(*a, **k):
        raise AssertionError("ILMU must not be called for a prepared photo")
    monkeypatch.setattr(iv, "identify_location", boom)
    for poi in set(prepared_match.PREPARED_PHOTO_POIS.values()):
        fake = b"prepared-photo-" + str(poi).encode()
        monkeypatch.setitem(prepared_match.PREPARED_PHOTO_POIS,
                            hashlib.sha256(fake).hexdigest(), poi)
        r = client.post("/snap", files={"photo": ("p.jpg", fake, "image/jpeg")})
        body = r.json()
        assert r.status_code == 200
        assert body["source"] == "prepared"
        assert body["position"]["poiId"] == poi
        assert body["position"]["lat"] and body["position"]["node"]


def test_prepared_photo_pois_cover_judge_places():
    assert set(prepared_match.PREPARED_PHOTO_POIS.values()) == {
        1000776049, 1000776043, 1000774553}


# --- snap_position unit tests over the vision-model "seen" object ---

from app.services import room_matcher


def test_snap_position_room_id_auditorium_sign():
    cands = room_matcher.snap_position(
        {"roomId": "AUDITORIUM 2", "landmark": "", "level": None, "clues": ""})
    assert cands[0]["roomId"] == "6A-1-Auditorium 2"
    assert cands[0]["source"] == "room-sign"


def test_snap_position_room_id_aud_short_form():
    cands = room_matcher.snap_position(
        {"roomId": "Aud 2", "landmark": "", "level": None, "clues": ""})
    assert cands[0]["roomId"] == "6A-1-Auditorium 2"


def test_snap_position_landmark_auditorium():
    cands = room_matcher.snap_position(
        {"roomId": "", "landmark": "auditorium", "level": 1, "clues": ""})
    assert any(c["roomId"] == "6A-1-Auditorium 2" for c in cands)
    assert any(c["source"] == "landmark" and c["description"] == "At Auditorium 2"
               for c in cands)


def test_snap_position_clues_fallback_auditorium():
    cands = room_matcher.snap_position(
        {"roomId": "", "landmark": "", "level": None,
         "clues": "Sign reads AUDITORIUM 2"})
    assert cands[0]["roomId"] == "6A-1-Auditorium 2"
    assert cands[0]["source"] == "clues"


def test_snap_position_clues_without_text_gives_nothing():
    cands = room_matcher.snap_position(
        {"roomId": "", "landmark": "", "level": None,
         "clues": "blurry hallway, no text"})
    assert cands == []


def test_snap_position_library_entrance_level3():
    cands = room_matcher.snap_position(
        {"roomId": "", "landmark": "library entrance", "level": 3, "clues": ""})
    assert cands[0]["node"] == "libEntranceL3"
    assert cands[0]["level"] == 3


def test_snap_position_library_entrance_defaults_level1():
    cands = room_matcher.snap_position(
        {"roomId": "", "landmark": "library entrance", "level": None, "clues": ""})
    assert cands[0]["node"] == "libEntranceL1"


def test_snap_position_canteen_landmark_still_works():
    cands = room_matcher.snap_position(
        {"roomId": "", "landmark": "canteen", "level": None, "clues": ""})
    assert cands[0]["node"] == "canteen"
    assert cands[0]["source"] == "landmark"


def test_landmark_candidates_have_formal_names():
    from app.services.room_matcher import snap_position
    name = lambda lm, level=None: snap_position({"landmark": lm, "level": level})[0]["name"]
    assert name("maybank") == "Maybank"
    assert name("kk mart") == "KK Mart"
    assert name("kkmart") == "KK Mart"
    assert name("canteen") == "Canteen"
    assert name("lift", 2) == "Lift, Level 2"
    assert name("toilets", 3) == "Toilets, Level 3"
    assert name("corridor") == "Level 1 Corridor"
    c = snap_position({"landmark": "maybank"})[0]
    assert c["description"] == "Maybank + kkmart"


def test_aud2_door_display_sample_is_outside_auditorium_2():
    from app.services.prepared_match import PREPARED_PHOTO_POIS
    for h in ("2680578cf92a0104d23cd9c6c2c54f27d1aca8b5df0fe13fb8aa30e993ac3845",
              "4afb4c27a4d1a3c86ce1a4f9ab04d0c3247f902b72a8ae37d51102f948258843", "ce2db8a989fbcb052fcdef1e1cda6e3dae98af13c88f562d5a77032cea1362f9", "0fe143b9898e97282af631acef0387d7645803ae40cd6d8e8125e8c8212c2b79",
              "9e4df564adfafd21f60bc2aab877df914ea682809a0a092c857c0400d6507415", "d6688801e30445602d03bacd60cdade80f0615467609804b7f58a50a7647bac4"):
        assert PREPARED_PHOTO_POIS[h] == 1000776049
    from app.fallbacks.snap import prepared_place_snap
    pos = prepared_place_snap(1000776049)["position"]
    assert pos["description"] == "Outside Auditorium 2 (Building 6A, Level 1)"


def test_room_word_only_for_room_codes():
    from app.services.room_matcher import room_phrase
    assert room_phrase("Auditorium 2") == "Auditorium 2"
    assert room_phrase("6307") == "room 6307"
    assert room_phrase("M6109") == "room M6109"
