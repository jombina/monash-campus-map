"""Unit tests for the prepared-case matcher (app/services/prepared_match.py)."""

from app.services import prepared_match


def test_sample_image_matches_itself():
    data = prepared_match.sample_image_bytes()
    assert prepared_match.is_sample_image(data) is True


def test_sample_image_rejects_other_bytes():
    assert prepared_match.is_sample_image(b"") is False
    assert prepared_match.is_sample_image(b"not the sample") is False
    assert prepared_match.is_sample_image(prepared_match.sample_image_bytes()
                                          + b"x") is False


def test_prepared_question_short_form():
    assert prepared_match.is_prepared_question(
        "Hujan, from Aud 2 how to go Library tak basah?") is True


def test_prepared_question_long_voice_form():
    q = ("Hujan, from Aud 2 how to go Library tak basah without melting "
         "under the hot sun and without climbing any stairs at all today "
         "please and thank you very much friend")
    assert prepared_match.is_prepared_question(q) is True


def test_prepared_question_full_name_and_malay():
    assert prepared_match.is_prepared_question(
        "From Auditorium 2, how do I get to the Library?") is True
    assert prepared_match.is_prepared_question(
        "hujan macam mana pergi perpustakaan dari aud 2") is True


def test_not_prepared_when_origin_missing():
    # the frontend supplies the start itself when the question has none
    assert prepared_match.is_prepared_question(
        "Hujan, how to go Library tak basah?") is False


def test_not_prepared_other_rooms_or_questions():
    assert prepared_match.is_prepared_question(
        "How to go to room 6307 from Aud 2?") is False
    assert prepared_match.is_prepared_question(
        "Where is the Canteen?") is False
    assert prepared_match.is_prepared_question("") is False
    assert prepared_match.is_prepared_question(None) is False


def test_cdn_reencoded_copies_of_the_samples_match(monkeypatch):
    import hashlib
    for h in prepared_match._SERVED_IMAGE_SHA256:
        monkeypatch.setattr(hashlib, "sha256", lambda d, h=h: type("H", (), {"hexdigest": lambda self: h})())
        assert prepared_match.is_sample_image(b"x") is True
        assert prepared_match.is_sample_poster(b"x") is False
    for h in prepared_match._SERVED_POSTER_SHA256:
        monkeypatch.setattr(hashlib, "sha256", lambda d, h=h: type("H", (), {"hexdigest": lambda self: h})())
        assert prepared_match.is_sample_poster(b"x") is True
        assert prepared_match.is_sample_image(b"x") is False
