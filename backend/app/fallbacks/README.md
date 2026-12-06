# Prepared answers

One module per feature. Each exposes a function producing the **prepared
answer** for the one demo case whose input matches (matching lives in
`app/services/prepared_match.py`): the sample timetable screenshot
(`sample_timetable.png`, five classes), the sample event poster
(`sample_poster.png`, NVIDIA workshop), the campus place photos (by hash)
and the Library-from-Aud-2 question. Matched inputs are answered immediately with
`"source": "prepared"` — no ILMU call, no credit spent.

On ILMU failure the routes answer honestly (HTTP 200 with
`{"ok": false, "message": ...}`) instead of serving a prepared answer.
