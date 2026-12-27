"""Metadados versionados de pré-temporada por categoria (F1, F2, F3) e temporada.

Todos os instantes utilizam ISO 8601 UTC com offset explícito (+00:00).
Quando o horário oficial de início da sessão ainda não foi publicado pela FIA/FOM,
``time_status`` é marcado como ``date_only`` e ``is_time_confirmed`` como ``False``,
adotando 00:00:00+00:00 da data oficial de abertura apenas como referência para
o cálculo exato do marco de 7 dias antes (``switch_at_utc``).
"""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Optional

PRESEASON_FILE = Path(__file__).resolve().parent / "data" / "preseason_calendar.json"


def _parse_dt(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc)


def _load_calendar() -> Dict[str, Any]:
    if not PRESEASON_FILE.exists():
        return {}
    try:
        return json.loads(PRESEASON_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def get_preseason_metadata(series: str, season: int) -> Dict[str, Any]:
    series_key = (series or "f1").strip().lower()
    calendar = _load_calendar()
    entry = dict((calendar.get(str(season)) or {}).get(series_key) or {})

    status = entry.get("status") or "tbd"
    start_utc = entry.get("start_utc")
    switch_at_utc: Optional[str] = None
    if status == "confirmed" and isinstance(start_utc, str) and start_utc.strip():
        switch_at_utc = (_parse_dt(start_utc) - timedelta(days=7)).isoformat()
    else:
        status = "tbd"

    return {
        "season": season,
        "series": series_key,
        "status": status,
        "name": entry.get("name"),
        "start_date": entry.get("start_date"),
        "end_date": entry.get("end_date"),
        "start_utc": start_utc if status == "confirmed" else None,
        "end_utc": entry.get("end_utc") if status == "confirmed" else None,
        "switch_at_utc": switch_at_utc,
        "is_time_confirmed": bool(entry.get("is_time_confirmed", False)) if status == "confirmed" else False,
        "time_status": entry.get("time_status") or ("date_only" if status == "confirmed" else "tbd"),
        "circuit": entry.get("circuit"),
        "location": entry.get("location"),
        "country": entry.get("country"),
        "source": entry.get("source"),
    }


def _extract_event_year(payload: Dict[str, Any], fallback_year: int) -> int:
    if isinstance(payload.get("season"), int):
        return int(payload["season"])
    for key in ("race_start", "weekend_start"):
        val = payload.get(key)
        if isinstance(val, str) and len(val) >= 4 and val[:4].isdigit():
            return int(val[:4])
    return fallback_year


def resolve_standings_season(payload: Dict[str, Any], now: datetime) -> int:
    if payload.get("offseason") and isinstance(payload.get("season"), int):
        return int(payload["season"])

    event_year = _extract_event_year(payload, now.year)
    if event_year > now.year:
        return event_year - 1

    weekend_start_raw = payload.get("weekend_start")
    if isinstance(weekend_start_raw, str) and len(weekend_start_raw) >= 10:
        try:
            ws = date.fromisoformat(weekend_start_raw[:10])
            is_opening_or_preseason = (
                payload.get("round") in (None, 0, 1) or bool(payload.get("is_testing"))
            )
            if event_year == now.year and is_opening_or_preseason and ws > now.date():
                return event_year - 1
        except ValueError:
            pass

    return event_year


def attach_next_race_preseason(
    payload: Optional[Dict[str, Any]],
    series: str,
    now: Optional[datetime] = None,
) -> Optional[Dict[str, Any]]:
    if payload is None:
        return None
    ref_now = now or datetime.now(timezone.utc)
    if payload.get("offseason") and isinstance(payload.get("season"), int):
        preseason_year = int(payload["season"]) + 1
    else:
        preseason_year = _extract_event_year(payload, ref_now.year)

    enriched = dict(payload)
    enriched["preseason"] = get_preseason_metadata(series, preseason_year)
    enriched["standings_season"] = resolve_standings_season(payload, ref_now)
    return enriched
