"""Deterministic /ask answer from a planned route, used when the model ends
its rounds without reply text. Same pick rule as the frontend: rain/hot ->
covered if it has fewer open metres, haze -> fewest open metres, clear ->
fastest."""

_LABELS = {"rain": "Hujan now", "haze": "Jerebu now", "hot": "Panas now"}


def build(weather: dict | None, fastest: dict | None, covered: dict | None,
          to_place: dict | None) -> tuple[str, str] | None:
    """Return (chosen, reply), or None when there is no route to describe."""
    if fastest is None and covered is None:
        return None
    condition = str(((weather or {}).get("forecast") or {})
                    .get("condition") or "clear").lower()
    chosen = _pick(condition, fastest, covered)
    option = covered if chosen == "covered" else fastest
    dest = (to_place or {}).get("name") or "there"
    open_m = round(option.get("openMetres") or 0)
    minutes = option.get("minutes") or 1
    way = "covered way" if chosen == "covered" else "fastest way"
    lead = _LABELS.get(condition)
    route = f"Take the {way} to {dest}, {open_m} m in the open, {minutes} min."
    return chosen, f"{lead}. {route}" if lead else route


def _pick(condition: str, fastest, covered) -> str:
    if covered is None:
        return "fastest"
    if fastest is None:
        return "covered"
    if condition in ("rain", "hot", "haze"):
        fewer_open = (covered.get("openMetres") or 0) < (fastest.get("openMetres") or 0)
        return "covered" if fewer_open else "fastest"
    return "fastest"
