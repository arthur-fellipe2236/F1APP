"""Orquestração diária de sincronização de elencos por temporada (Fase 6).

Executa verificação de calendário/T-30, coleta oficial e validação por categoria
(F1, F2, F3) com isolamento de falhas, lease por categoria/temporada, política
de retry diferenciada e idempotência. Não publica snapshots nesta fase.
"""

from __future__ import annotations

import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Iterable, Optional

from app.cron_audit import _sanitize_error_summary
from app.extensions import db
from app.models import SeasonSyncState
from app.sync_lease import acquire_lease, release_lease, renew_lease

from .calendar import (
    CALENDAR_STATUS_CONFIRMED,
    CALENDAR_STATUS_UNAVAILABLE,
    sync_season_calendar_state,
)
from .collector import collect_series_roster
from .http_client import TextFetcher, default_fetch_text
from .publishing import persist_roster_snapshot, publish_roster_snapshot
from .validation import (
    VALIDATION_STATUS_INCOMPLETE,
    VALIDATION_STATUS_REJECTED,
    VALIDATION_STATUS_UNAVAILABLE,
    evaluate_collection_outcome,
)

DEFAULT_SERIES_ORDER = ("f1", "f2", "f3")


def compute_next_retry_at(
    status: str,
    consecutive_failures: int,
    now: datetime,
) -> datetime:
    """Calcula próxima tentativa diferenciando falhas transitórias de dados inválidos."""
    failures = max(1, int(consecutive_failures or 1))
    ref_now = now.astimezone(timezone.utc) if now.tzinfo else now.replace(tzinfo=timezone.utc)

    if status == VALIDATION_STATUS_REJECTED:
        # Dados inválidos/divergentes: nunca repetir agressivamente (24h, 48h após >=3 falhas)
        hours = 48 if failures >= 3 else 24
        return ref_now + timedelta(hours=hours)

    if status == VALIDATION_STATUS_INCOMPLETE:
        # Grid incompleto / vagas TBA: reavaliar em 12h
        return ref_now + timedelta(hours=12)

    # Falha transitória (unavailable / timeout / 5xx / persistência): backoff exponencial (15m..24h)
    minutes = min(15 * (2 ** min(failures - 1, 6)), 24 * 60)
    return ref_now + timedelta(minutes=minutes)


def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None or dt.utcoffset() is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _get_or_create_state(series: str, season: int) -> SeasonSyncState:
    state = SeasonSyncState.query.filter_by(series=series, season=season).first()
    if state is None:
        state = SeasonSyncState(series=series, season=season, sync_status="pending")
        db.session.add(state)
        db.session.flush()
    return state


def run_category_roster_sync(
    series: str,
    season: int,
    *,
    now: Optional[datetime] = None,
    fetcher: Optional[TextFetcher] = None,
    lease_ttl_seconds: int = 120,
    force: bool = False,
    max_transient_retries: int = 1,
    persist_snapshots: bool = True,
    auto_publish: bool = False,
) -> Dict[str, Any]:
    """Executa orquestração isolada com lease para uma categoria e temporada."""
    eff_fetcher = fetcher or default_fetch_text
    norm = (series or "").strip().lower()
    ref_now = _as_utc(now) or datetime.now(timezone.utc)
    lease_id = f"roster_sync:{norm}:{season}"

    lease = acquire_lease(lease_id=lease_id, ttl_seconds=lease_ttl_seconds)
    if not lease or not lease.get("acquired"):
        return {
            "series": norm,
            "season": season,
            "status": "already_running",
            "reason": lease.get("reason", "active_lease_held") if lease else "active_lease_held",
            "eligible": False,
        }

    worker_uuid = lease["worker_uuid"]
    fencing_token = lease["fencing_token"]
    lease_status = "completed"
    lease_success = False

    try:
        state = _get_or_create_state(norm, season)
        next_retry = _as_utc(state.next_retry_at)
        if not force and next_retry is not None and ref_now < next_retry:
            state.last_attempted_at = ref_now
            state.last_result = "skipped_backoff"
            db.session.commit()
            lease_status = "skipped_backoff"
            lease_success = True
            return {
                "series": norm,
                "season": season,
                "status": "skipped_backoff",
                "eligible": False,
                "next_retry_at": next_retry.isoformat(),
            }

        cal_outcome = sync_season_calendar_state(norm, season, fetcher=eff_fetcher, now=ref_now)
        state = _get_or_create_state(norm, season)
        state.last_attempted_at = ref_now

        if cal_outcome.calendar_status != CALENDAR_STATUS_CONFIRMED:
            state.sync_status = cal_outcome.calendar_status
            state.last_result = f"calendar_{cal_outcome.calendar_status}"
            if cal_outcome.calendar_status == CALENDAR_STATUS_UNAVAILABLE:
                state.last_failed_at = ref_now
                state.consecutive_failures = (state.consecutive_failures or 0) + 1
                state.last_error = _sanitize_error_summary(cal_outcome.error_message)
                state.next_retry_at = compute_next_retry_at(
                    VALIDATION_STATUS_UNAVAILABLE, state.consecutive_failures, ref_now
                )
            elif cal_outcome.calendar_status == "invalid":
                state.last_failed_at = ref_now
                state.consecutive_failures = (state.consecutive_failures or 0) + 1
                state.last_error = _sanitize_error_summary(cal_outcome.error_message)
                state.next_retry_at = compute_next_retry_at(
                    VALIDATION_STATUS_REJECTED, state.consecutive_failures, ref_now
                )
            else:
                state.last_error = None
            db.session.commit()
            lease_status = state.last_result
            return {
                "series": norm,
                "season": season,
                "status": state.last_result,
                "calendar_status": cal_outcome.calendar_status,
                "eligible": False,
            }

        if not cal_outcome.is_activated:
            state.sync_status = "waiting_t30"
            state.last_result = "skipped_not_eligible"
            state.next_retry_at = cal_outcome.activation_at
            state.last_error = None
            db.session.commit()
            lease_status = "waiting_t30"
            lease_success = True
            return {
                "series": norm,
                "season": season,
                "status": "waiting_t30",
                "calendar_status": cal_outcome.calendar_status,
                "activation_at": cal_outcome.activation_at.isoformat() if cal_outcome.activation_at else None,
                "eligible": False,
            }

        # Categoria elegível (T-30 atingido): renova lease antes da coleta
        renew_lease(lease_id, worker_uuid, fencing_token, ttl_seconds=lease_ttl_seconds)

        col_outcome = None
        attempts = max(1, 1 + max(0, int(max_transient_retries)))
        for _ in range(attempts):
            col_outcome = collect_series_roster(norm, season, fetcher=eff_fetcher)
            if col_outcome.ok or col_outcome.error_type != "RosterFetchError":
                break

        report = evaluate_collection_outcome(
            col_outcome,
            calendar_outcome=cal_outcome,
            validated_at=ref_now.isoformat(),
        )

        # Idempotência: se conteúdo aprovado não mudou desde a última coleta, evita trabalho duplicado
        already_satisfied = (
            state.sync_status == "published"
            if auto_publish
            else state.sync_status in ("approved_candidate", "published")
        )
        if (
            report.is_approved
            and not force
            and state.last_collected_hash
            and state.last_collected_hash == report.content_hash
            and already_satisfied
        ):
            state.last_result = "skipped_unchanged"
            state.consecutive_failures = 0
            state.last_error = None
            state.next_retry_at = None
            db.session.commit()
            lease_status = "skipped_unchanged"
            lease_success = True
            return {
                "series": norm,
                "season": season,
                "status": "skipped_unchanged",
                "eligible": True,
                "content_hash": report.content_hash,
                "published": False,
            }

        if report.content_hash:
            state.last_collected_hash = report.content_hash

        snapshot_id = state.latest_snapshot_id
        if persist_snapshots and col_outcome is not None and col_outcome.roster is not None and report.content_hash:
            snap, _ = persist_roster_snapshot(col_outcome.roster, report, commit=False)
            snapshot_id = snap.id
            state.latest_snapshot_id = snapshot_id

        published_flag = False
        if report.is_approved:
            state.sync_status = "approved_candidate"
            state.active_source = col_outcome.roster.source if col_outcome.roster else None
            state.last_succeeded_at = ref_now
            state.consecutive_failures = 0
            state.last_error = None
            state.next_retry_at = None
            state.last_result = "approved_candidate"
            lease_status = "approved_candidate"
            lease_success = True
        else:
            state.sync_status = report.status
            state.last_failed_at = ref_now
            state.consecutive_failures = (state.consecutive_failures or 0) + 1
            state.last_error = _sanitize_error_summary(report.reason)
            state.next_retry_at = compute_next_retry_at(
                report.status, state.consecutive_failures, ref_now
            )
            state.last_result = report.status
            lease_status = report.status

        db.session.commit()

        if auto_publish and report.is_approved and snapshot_id is not None:
            pub_out = publish_roster_snapshot(
                snapshot_id,
                expected_series=norm,
                expected_season=season,
                published_by="orchestrator",
                calendar_outcome=cal_outcome,
                now=ref_now,
            )
            published_flag = pub_out.published or pub_out.idempotent
            lease_status = "published"

        return {
            "series": norm,
            "season": season,
            "status": "published" if published_flag else state.last_result,
            "eligible": True,
            "validation_status": report.status,
            "snapshot_id": snapshot_id,
            "content_hash": report.content_hash,
            "consecutive_failures": state.consecutive_failures,
            "next_retry_at": state.next_retry_at.isoformat() if state.next_retry_at else None,
            "published": published_flag,
        }
    except Exception as exc:
        db.session.rollback()
        safe_err = _sanitize_error_summary(str(exc))
        try:
            state = _get_or_create_state(norm, season)
            state.last_attempted_at = ref_now
            state.last_failed_at = ref_now
            state.sync_status = VALIDATION_STATUS_UNAVAILABLE
            state.last_result = "persistence_error"
            state.consecutive_failures = (state.consecutive_failures or 0) + 1
            state.last_error = safe_err
            state.next_retry_at = compute_next_retry_at(
                VALIDATION_STATUS_UNAVAILABLE, state.consecutive_failures, ref_now
            )
            db.session.commit()
        except Exception:
            db.session.rollback()
        lease_status = "failed"
        return {
            "series": norm,
            "season": season,
            "status": "error",
            "eligible": False,
            "error": safe_err,
            "published": False,
        }
    finally:
        release_lease(
            lease_id,
            worker_uuid,
            fencing_token,
            status=lease_status,
            success=lease_success,
        )


def run_season_roster_sync(
    *,
    season: Optional[int] = None,
    series_list: Iterable[str] = DEFAULT_SERIES_ORDER,
    now: Optional[datetime] = None,
    fetcher: Optional[TextFetcher] = None,
    lease_ttl_seconds: int = 120,
    force: bool = False,
    max_transient_retries: int = 1,
    persist_snapshots: bool = True,
    auto_publish: bool = False,
    max_total_seconds: Optional[float] = None,
) -> Dict[str, Any]:
    """Executa a orquestração diária isoladamente para F1, F2 e F3."""
    ref_now = _as_utc(now) or datetime.now(timezone.utc)
    target_season = int(season) if season is not None else ref_now.year
    deadline = (time.monotonic() + float(max_total_seconds)) if max_total_seconds is not None else None

    results: Dict[str, Dict[str, Any]] = {}
    for series in series_list:
        norm = (series or "").strip().lower()
        if deadline is not None and (deadline - time.monotonic()) < 2.0:
            results[norm] = {
                "series": norm,
                "season": target_season,
                "status": "deferred_budget",
                "eligible": False,
                "published": False,
            }
            continue
        results[norm] = run_category_roster_sync(
            norm,
            target_season,
            now=ref_now,
            fetcher=fetcher,
            lease_ttl_seconds=lease_ttl_seconds,
            force=force,
            max_transient_retries=max_transient_retries,
            persist_snapshots=persist_snapshots,
            auto_publish=auto_publish,
        )

    return {
        "season": target_season,
        "executed_at": ref_now.isoformat(),
        "results": results,
    }
