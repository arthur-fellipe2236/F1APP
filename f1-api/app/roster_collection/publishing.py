"""Persistência versionada, publicação atômica e rollback de elencos (Fase 7)."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Tuple

from sqlalchemy import func

from app.extensions import db
from app.models import SeasonRosterPublication, SeasonRosterSnapshot, SeasonSyncState
from app.sync_lease import acquire_lease, release_lease

from .calendar import CALENDAR_STATUS_CONFIRMED, CalendarCheckOutcome
from .contracts import CollectedRoster, NormalizedDriver, NormalizedTeam, RosterCollectionError
from .validation import RosterValidationReport, compute_roster_hash, evaluate_roster_validation


class RosterPublishError(RosterCollectionError):
    """Erro ao validar ou publicar snapshot de elenco."""


class RosterPublishConcurrencyError(RosterPublishError):
    """Erro quando outra publicação concorrente detém o lock da categoria/temporada."""


@dataclass(frozen=True)
class PublicationOutcome:
    series: str
    season: int
    snapshot_id: int
    publication_id: int
    version: int
    content_hash: str
    published: bool
    idempotent: bool
    rollback: bool = False

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def _as_utc(dt: Optional[datetime]) -> datetime:
    ref = dt or datetime.now(timezone.utc)
    if ref.tzinfo is None or ref.utcoffset() is None:
        return ref.replace(tzinfo=timezone.utc)
    return ref.astimezone(timezone.utc)


def persist_roster_snapshot(
    roster: CollectedRoster,
    report: RosterValidationReport,
    *,
    commit: bool = True,
) -> Tuple[SeasonRosterSnapshot, bool]:
    """Persiste snapshot versionado sem duplicar hash na mesma categoria/temporada."""
    existing = SeasonRosterSnapshot.query.filter_by(
        series=roster.series,
        season=roster.season,
        content_hash=report.content_hash,
    ).first()

    if existing is not None:
        if existing.status != "published":
            existing.validation_status = "valid" if report.is_approved else report.status
            existing.validation_errors = {
                "errors": list(report.errors),
                "warnings": list(report.warnings),
                "validated_at": report.validated_at,
                "reason": report.reason,
            }
            existing.status = "staged" if report.is_approved else report.status
        state = SeasonSyncState.query.filter_by(series=roster.series, season=roster.season).first()
        if state is not None:
            state.latest_snapshot_id = existing.id
        if commit:
            db.session.commit()
        else:
            db.session.flush()
        return existing, False

    max_version = (
        db.session.query(func.max(SeasonRosterSnapshot.version))
        .filter_by(series=roster.series, season=roster.season)
        .scalar()
    )
    next_version = int(max_version or 0) + 1

    try:
        fetched_at = datetime.fromisoformat(roster.collected_at)
        if fetched_at.tzinfo is None:
            fetched_at = fetched_at.replace(tzinfo=timezone.utc)
    except Exception:
        fetched_at = datetime.now(timezone.utc)

    snapshot = SeasonRosterSnapshot(
        series=roster.series,
        season=roster.season,
        version=next_version,
        source=roster.source,
        source_url=roster.source_url,
        payload_json=roster.to_dict(),
        content_hash=report.content_hash,
        validation_status="valid" if report.is_approved else report.status,
        validation_errors={
            "errors": list(report.errors),
            "warnings": list(report.warnings),
            "validated_at": report.validated_at,
            "reason": report.reason,
        },
        status="staged" if report.is_approved else report.status,
        drivers_count=len(roster.drivers),
        teams_count=len(roster.teams),
        fetched_at=fetched_at,
    )
    db.session.add(snapshot)
    db.session.flush()

    state = SeasonSyncState.query.filter_by(series=roster.series, season=roster.season).first()
    if state is not None:
        state.latest_snapshot_id = snapshot.id

    if commit:
        db.session.commit()
    return snapshot, True


def _rehydrate_collected_roster(snapshot: SeasonRosterSnapshot) -> CollectedRoster:
    payload = snapshot.payload_json or {}
    if not isinstance(payload, dict):
        raise RosterPublishError("Payload do snapshot inválido.")

    teams = [
        NormalizedTeam(
            name=str(t.get("name") or ""),
            canonical_name=str(t.get("canonical_name") or t.get("name") or ""),
            short_name=t.get("short_name"),
            engine_manufacturer=t.get("engine_manufacturer"),
            country=t.get("country"),
        )
        for t in (payload.get("teams") or [])
    ]
    drivers = [
        NormalizedDriver(
            first_name=str(d.get("first_name") or ""),
            last_name=str(d.get("last_name") or ""),
            full_name=str(d.get("full_name") or ""),
            team_name=str(d.get("team_name") or ""),
            canonical_team_name=str(d.get("canonical_team_name") or d.get("team_name") or ""),
            number=d.get("number"),
            code=d.get("code"),
            nationality=d.get("nationality"),
            headshot_url=d.get("headshot_url"),
            driver_ref=d.get("driver_ref"),
        )
        for d in (payload.get("drivers") or [])
    ]
    return CollectedRoster(
        series=str(payload.get("series") or snapshot.series),
        season=int(payload.get("season") if payload.get("season") is not None else snapshot.season),
        source=str(payload.get("source") or snapshot.source),
        source_url=str(payload.get("source_url") or snapshot.source_url or ""),
        collected_at=str(payload.get("collected_at") or ""),
        teams=teams,
        drivers=drivers,
        is_official=bool(payload.get("is_official", False)),
        raw_season=payload.get("raw_season"),
        expected_team_count=payload.get("expected_team_count"),
        calendar_round_count=payload.get("calendar_round_count"),
        metadata=dict(payload.get("metadata") or {}),
    )


def _revalidate_persisted_snapshot(
    snapshot: SeasonRosterSnapshot,
    *,
    expected_series: str,
    expected_season: int,
    calendar_outcome: Optional[CalendarCheckOutcome] = None,
) -> Tuple[CollectedRoster, RosterValidationReport]:
    if snapshot.series != expected_series or snapshot.season != expected_season:
        raise RosterPublishError(
            f"Snapshot {snapshot.id} pertence a {snapshot.series}/{snapshot.season}, "
            f"divergente de {expected_series}/{expected_season}."
        )

    if snapshot.validation_status not in ("valid", "approved"):
        raise RosterPublishError(
            f"Snapshot {snapshot.id} não está aprovado (validation_status='{snapshot.validation_status}')."
        )

    rehydrated = _rehydrate_collected_roster(snapshot)
    actual_hash = compute_roster_hash(rehydrated)
    if actual_hash != snapshot.content_hash:
        raise RosterPublishError(
            f"Integridade comprometida: hash do snapshot {snapshot.id} diverge do payload."
        )

    effective_cal = calendar_outcome
    if effective_cal is None:
        state = SeasonSyncState.query.filter_by(series=expected_series, season=expected_season).first()
        if state is None or state.calendar_status != CALENDAR_STATUS_CONFIRMED:
            raise RosterPublishError(
                f"Calendário oficial de {expected_series.upper()} {expected_season} não está confirmado."
            )
        effective_cal = CalendarCheckOutcome(
            series=expected_series,
            season=expected_season,
            calendar_status=CALENDAR_STATUS_CONFIRMED,
            is_activated=True,
            checked_at=datetime.now(timezone.utc).isoformat(),
        )
    elif effective_cal.calendar_status != CALENDAR_STATUS_CONFIRMED:
        raise RosterPublishError(
            f"Calendário oficial não confirmado ({effective_cal.calendar_status})."
        )

    report = evaluate_roster_validation(
        rehydrated,
        expected_series=expected_series,
        expected_season=expected_season,
        calendar_outcome=effective_cal,
    )
    if not report.is_approved:
        raise RosterPublishError(
            f"Revalidação bloqueou publicação do snapshot {snapshot.id}: {report.reason}"
        )
    return rehydrated, report


def _apply_atomic_publication(
    snapshot: SeasonRosterSnapshot,
    *,
    published_by: str,
    publication_notes: Optional[str],
    now: datetime,
    is_rollback: bool = False,
) -> PublicationOutcome:
    active_pub = SeasonRosterPublication.query.filter_by(
        series=snapshot.series,
        season=snapshot.season,
        is_active=True,
    ).first()

    if active_pub is not None and active_pub.snapshot_id == snapshot.id and not is_rollback:
        return PublicationOutcome(
            series=snapshot.series,
            season=snapshot.season,
            snapshot_id=snapshot.id,
            publication_id=active_pub.id,
            version=snapshot.version,
            content_hash=snapshot.content_hash,
            published=False,
            idempotent=True,
            rollback=False,
        )

    if active_pub is not None:
        active_pub.is_active = False
        active_pub.superseded_at = now
        db.session.flush()

    new_pub = SeasonRosterPublication(
        series=snapshot.series,
        season=snapshot.season,
        snapshot_id=snapshot.id,
        is_active=True,
        published_by=published_by,
        publication_notes=publication_notes[:255] if publication_notes else None,
        published_at=now,
    )
    db.session.add(new_pub)
    db.session.flush()

    snapshot.status = "published"
    state = SeasonSyncState.query.filter_by(series=snapshot.series, season=snapshot.season).first()
    if state is None:
        state = SeasonSyncState(series=snapshot.series, season=snapshot.season, sync_status="published")
        db.session.add(state)
    state.published_snapshot_id = snapshot.id
    state.latest_snapshot_id = state.latest_snapshot_id or snapshot.id
    state.sync_status = "published"
    state.active_source = snapshot.source
    state.last_result = "rollback" if is_rollback else "published"
    state.last_collected_hash = snapshot.content_hash
    state.last_error = None
    state.consecutive_failures = 0

    db.session.commit()
    return PublicationOutcome(
        series=snapshot.series,
        season=snapshot.season,
        snapshot_id=snapshot.id,
        publication_id=new_pub.id,
        version=snapshot.version,
        content_hash=snapshot.content_hash,
        published=True,
        idempotent=False,
        rollback=is_rollback,
    )


def publish_roster_snapshot(
    snapshot_id: int,
    *,
    expected_series: Optional[str] = None,
    expected_season: Optional[int] = None,
    published_by: str = "system",
    publication_notes: Optional[str] = None,
    calendar_outcome: Optional[CalendarCheckOutcome] = None,
    now: Optional[datetime] = None,
    lease_ttl_seconds: int = 60,
) -> PublicationOutcome:
    """Publica atomicamente um snapshot aprovado em transação única com lock."""
    snapshot = db.session.get(SeasonRosterSnapshot, snapshot_id)
    if snapshot is None:
        raise RosterPublishError(f"Snapshot {snapshot_id} não encontrado.")

    target_series = (expected_series or snapshot.series).strip().lower()
    target_season = int(expected_season if expected_season is not None else snapshot.season)
    lease_id = f"roster_publish:{target_series}:{target_season}"

    lease = acquire_lease(lease_id=lease_id, ttl_seconds=lease_ttl_seconds)
    if not lease or not lease.get("acquired"):
        raise RosterPublishConcurrencyError(
            f"Publicação concorrente em andamento para {target_series}/{target_season}."
        )

    worker_uuid = lease["worker_uuid"]
    fencing_token = lease["fencing_token"]
    lease_status = "failed"
    lease_success = False
    ref_now = _as_utc(now)

    try:
        snapshot = db.session.get(SeasonRosterSnapshot, snapshot_id)
        if snapshot is None:
            raise RosterPublishError(f"Snapshot {snapshot_id} não encontrado.")

        _revalidate_persisted_snapshot(
            snapshot,
            expected_series=target_series,
            expected_season=target_season,
            calendar_outcome=calendar_outcome,
        )
        outcome = _apply_atomic_publication(
            snapshot,
            published_by=published_by,
            publication_notes=publication_notes,
            now=ref_now,
            is_rollback=False,
        )
        lease_status = "published" if outcome.published else "idempotent"
        lease_success = True
        return outcome
    except Exception:
        db.session.rollback()
        raise
    finally:
        release_lease(
            lease_id,
            worker_uuid,
            fencing_token,
            status=lease_status,
            success=lease_success,
        )


def rollback_roster_publication(
    series: str,
    season: int,
    target_snapshot_id: int,
    *,
    reason: str,
    actor: str = "operator",
    calendar_outcome: Optional[CalendarCheckOutcome] = None,
    now: Optional[datetime] = None,
    lease_ttl_seconds: int = 60,
) -> PublicationOutcome:
    """Executa rollback controlado para um snapshot histórico válido preservando histórico."""
    if not reason or not reason.strip():
        raise RosterPublishError("Motivo do rollback é obrigatório.")

    norm = (series or "").strip().lower()
    lease_id = f"roster_publish:{norm}:{season}"
    lease = acquire_lease(lease_id=lease_id, ttl_seconds=lease_ttl_seconds)
    if not lease or not lease.get("acquired"):
        raise RosterPublishConcurrencyError(
            f"Operação concorrente em andamento para {norm}/{season}."
        )

    worker_uuid = lease["worker_uuid"]
    fencing_token = lease["fencing_token"]
    lease_status = "failed"
    lease_success = False
    ref_now = _as_utc(now)

    try:
        target = db.session.get(SeasonRosterSnapshot, target_snapshot_id)
        if target is None:
            raise RosterPublishError(f"Snapshot de destino {target_snapshot_id} não encontrado.")

        _revalidate_persisted_snapshot(
            target,
            expected_series=norm,
            expected_season=season,
            calendar_outcome=calendar_outcome,
        )
        outcome = _apply_atomic_publication(
            target,
            published_by=actor,
            publication_notes=f"rollback: {reason.strip()}",
            now=ref_now,
            is_rollback=True,
        )
        lease_status = "rollback"
        lease_success = True
        return outcome
    except Exception:
        db.session.rollback()
        raise
    finally:
        release_lease(
            lease_id,
            worker_uuid,
            fencing_token,
            status=lease_status,
            success=lease_success,
        )
