"""Serviço de leitura e serialização de elencos publicados para APIs (Fase 8)."""

from __future__ import annotations

import hashlib
from typing import Any, Dict, List, Optional

from app.extensions import db
from app.models import SeasonRosterPublication, SeasonRosterSnapshot, SeasonSyncState

LEGACY_STATIC_F1_MAX_SEASON = 2026


def is_pending_f1_season_without_results(season: int) -> bool:
    """Indica se temporada F1 sem resultados deve retornar estado explícito sem vazar grid anterior."""
    from app.models import Race, RaceResult

    has_race_results = (
        db.session.query(RaceResult.id)
        .join(Race, RaceResult.race_id == Race.id)
        .filter(Race.series == "f1", Race.season == int(season))
        .first()
        is not None
    )
    if has_race_results:
        return False
    if int(season) > LEGACY_STATIC_F1_MAX_SEASON:
        return True
    sync_state = SeasonSyncState.query.filter_by(series="f1", season=int(season)).first()
    return sync_state is not None and sync_state.published_snapshot_id is None


def _stable_entity_id(prefix: str, key: str) -> int:
    digest = hashlib.sha1(f"{prefix}:{key}".encode("utf-8")).hexdigest()
    return 50000 + (int(digest[:8], 16) % 800000)


def get_published_roster_snapshot(
    series: str,
    season: int,
) -> Optional[SeasonRosterSnapshot]:
    """Retorna o snapshot publicado ativo para ``(series, season)``, se existir."""
    norm = (series or "").strip().lower()
    if not norm:
        return None
    pub = (
        SeasonRosterPublication.query.filter_by(
            series=norm,
            season=int(season),
            is_active=True,
        )
        .order_by(SeasonRosterPublication.id.desc())
        .first()
    )
    if pub is None or pub.snapshot is None:
        return None
    snap = pub.snapshot
    if snap.series != norm or snap.season != int(season):
        return None
    if snap.validation_status not in ("valid", "approved"):
        return None
    return snap


def list_published_seasons(series: str) -> List[int]:
    """Lista temporadas com publicação ativa para a categoria em ordem decrescente."""
    norm = (series or "").strip().lower()
    rows = (
        db.session.query(SeasonRosterPublication.season)
        .filter_by(series=norm, is_active=True)
        .distinct()
        .order_by(SeasonRosterPublication.season.desc())
        .all()
    )
    return [int(row[0]) for row in rows]


def get_roster_availability_state(
    series: str,
    season: Optional[int],
) -> Dict[str, Any]:
    """Retorna estado explícito de disponibilidade/atualização para a temporada."""
    norm = (series or "").strip().lower()
    if season is None:
        return {"roster_status": None, "roster_message": None}

    snap = get_published_roster_snapshot(norm, int(season))
    if snap is not None:
        return {
            "roster_status": "published",
            "roster_source": snap.source,
            "roster_message": None,
        }

    state = SeasonSyncState.query.filter_by(series=norm, season=int(season)).first()
    if state is not None:
        status = state.sync_status or "pending"
        if status in ("pending", "waiting_t30") or state.calendar_status == "pending":
            return {
                "roster_status": "pending",
                "roster_message": f"Elenco oficial de {norm.upper()} {season} aguardando publicação oficial.",
            }
        if status == "incomplete":
            return {
                "roster_status": "incomplete",
                "roster_message": f"Elenco oficial de {norm.upper()} {season} em atualização (grid ainda incompleto).",
            }
        return {
            "roster_status": status,
            "roster_message": f"Elenco oficial de {norm.upper()} {season} temporariamente indisponível.",
        }

    if int(season) > LEGACY_STATIC_F1_MAX_SEASON:
        return {
            "roster_status": "pending",
            "roster_message": f"Elenco oficial de {norm.upper()} {season} aguardando publicação oficial.",
        }

    return {
        "roster_status": "unavailable",
        "roster_message": f"Elenco oficial de {norm.upper()} {season} ainda não publicado.",
    }


def serialize_published_teams(snapshot: SeasonRosterSnapshot) -> List[Dict[str, Any]]:
    """Converte equipes de ``SeasonRosterSnapshot`` para o contrato de ``/api/v1/teams``."""
    payload = snapshot.payload_json or {}
    teams_raw = payload.get("teams") or []
    serialized: List[Dict[str, Any]] = []
    for item in teams_raw:
        canonical = str(item.get("canonical_name") or item.get("name") or "").strip()
        name = str(item.get("name") or canonical).strip()
        team_id = item.get("id") or _stable_entity_id(
            f"{snapshot.series}-team-{snapshot.season}",
            canonical.lower(),
        )
        serialized.append(
            {
                "id": int(team_id),
                "name": canonical or name,
                "base_city": item.get("base_city"),
                "base_country": item.get("country"),
                "engine_manufacturer": item.get("engine_manufacturer"),
                "founded_year": item.get("founded_year"),
                "series": snapshot.series,
                "season": snapshot.season,
                "roster_status": "published",
            }
        )
    return serialized


def serialize_published_drivers(
    snapshot: SeasonRosterSnapshot,
    *,
    team_id: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """Converte pilotos de ``SeasonRosterSnapshot`` para o contrato de ``/api/v1/drivers``."""
    teams = serialize_published_teams(snapshot)
    team_id_by_name: Dict[str, int] = {}
    for t in teams:
        team_id_by_name[t["name"].strip().lower()] = t["id"]

    payload = snapshot.payload_json or {}
    drivers_raw = payload.get("drivers") or []
    serialized: List[Dict[str, Any]] = []
    for item in drivers_raw:
        full_name = str(item.get("full_name") or "").strip()
        first_name = str(item.get("first_name") or "").strip()
        last_name = str(item.get("last_name") or "").strip()
        canonical_team = str(item.get("canonical_team_name") or item.get("team_name") or "").strip()
        resolved_team_id = team_id_by_name.get(canonical_team.lower())

        if team_id is not None and resolved_team_id != team_id:
            continue

        driver_id = item.get("id") or _stable_entity_id(
            f"{snapshot.series}-driver-{snapshot.season}",
            full_name.lower(),
        )
        number = item.get("number")
        serialized.append(
            {
                "id": int(driver_id),
                "first_name": first_name,
                "last_name": last_name,
                "name": full_name or f"{first_name} {last_name}".strip(),
                "code": item.get("code"),
                "permanent_number": number if snapshot.series == "f1" else None,
                "season_number": number,
                "nationality": item.get("nationality"),
                "team_id": resolved_team_id,
                "team_name": canonical_team or None,
                "headshot_url": item.get("headshot_url"),
                "series": snapshot.series,
                "season": snapshot.season,
                "roster_status": "published",
            }
        )

    if snapshot.series == "f1" and serialized:
        from app.api.driver_photos import resolve_driver_season_photos

        driver_teams = {d["id"]: d.get("team_name") for d in serialized}
        resolved_photos = resolve_driver_season_photos(
            [(d["id"], d["name"], d.get("headshot_url")) for d in serialized],
            snapshot.season,
            series="f1",
            driver_teams=driver_teams,
        )
        for d in serialized:
            d["headshot_url"] = resolved_photos.get(d["id"])

    return serialized
