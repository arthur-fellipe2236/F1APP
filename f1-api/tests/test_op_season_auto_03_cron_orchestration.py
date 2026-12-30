"""Testes determinísticos do Cron e Orquestração Diária (OP-SEASON-AUTO.03 Fase 6)."""

import importlib.util
from datetime import datetime, timedelta, timezone
from pathlib import Path

import sqlalchemy as sa
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from sqlalchemy import inspect

from app.extensions import db
from app.models import SeasonRosterPublication, SeasonRosterSnapshot, SeasonSyncState
from app.roster_collection import (
    compute_next_retry_at,
    run_category_roster_sync,
    run_season_roster_sync,
)
from app.sync_lease import CronSyncLease, acquire_lease, release_lease


def _f1_cal(season: int, dt_iso: str) -> str:
    return (
        f"<html><head><title>F1 Schedule {season}</title></head><body>"
        f'<a href="/en/racing/{season}/australia"><span>ROUND 1 Australia</span>'
        f'<time datetime="{dt_iso}">07 MAR</time></a></body></html>'
    )


def _f1_entry(season: int) -> str:
    return (
        f"<html><head><title>{season} FIA Formula One World Championship Entry List</title></head>"
        f"<body><table><tr><td>1</td><td>Lando Norris</td><td>McLaren Formula 1 Team</td><td>Mercedes</td></tr>"
        f"</table></body></html>"
    )


def _feeder_cal(label: str, season: int, dt_iso: str) -> str:
    return (
        f"<html><head><title>{season} {label} Calendar</title></head><body>"
        f'<div class="calendar-round" data-round-name="Bahrain">Round 1 Bahrain '
        f'<time datetime="{dt_iso}">{dt_iso}</time></div></body></html>'
    )


def _feeder_teams(series: str, season: int) -> str:
    return (
        f"<html><head><title>{season} Teams</title></head><body>"
        f'<a href="/en/teams/invicta-racing"><span>Invicta Racing</span></a>'
        f'<a href="/en/drivers/freddie-slater"><p>1</p><span class="j0Um5a_name">F. Slater</span></a>'
        f"</body></html>"
    )


def _feeder_standings() -> str:
    return (
        '{"standings":[{"driverFirstName":"Freddie","driverLastName":"Slater",'
        '"driverTLA":"SLA","driverReference":"FRESLA01"}],"category":"Driver"}'
    )


def _cleanup_all(app):
    with app.app_context():
        SeasonRosterPublication.query.delete()
        SeasonSyncState.query.delete()
        SeasonRosterSnapshot.query.delete()
        CronSyncLease.query.filter(CronSyncLease.id.like("roster_sync:%")).delete(synchronize_session=False)
        db.session.commit()


def test_cron_endpoint_auth_and_summary(app, client, monkeypatch):
    """Chamada autorizada retorna 200 com resumo; chamada sem segredo retorna 401."""
    monkeypatch.setenv("CRON_SECRET", "super-cron-secret")

    # Sem segredo ou com segredo inválido -> 401
    res_no_auth = client.get("/api/v1/cron/sync-season-rosters")
    assert res_no_auth.status_code == 401

    res_bad_auth = client.get(
        "/api/v1/cron/sync-season-rosters",
        headers={"Authorization": "Bearer wrong-secret"},
    )
    assert res_bad_auth.status_code == 401

    # Chamada autorizada com orquestrador mockado -> 200
    monkeypatch.setattr(
        "app.roster_collection.run_season_roster_sync",
        lambda **kwargs: {
            "season": 2027,
            "executed_at": "2027-02-10T06:00:00+00:00",
            "results": {
                "f1": {"series": "f1", "season": 2027, "status": "approved_candidate", "published": False},
                "f2": {"series": "f2", "season": 2027, "status": "waiting_t30", "published": False},
                "f3": {"series": "f3", "season": 2027, "status": "calendar_pending", "published": False},
            },
        },
    )
    res_ok = client.get(
        "/api/v1/cron/sync-season-rosters?season=2027",
        headers={"Authorization": "Bearer super-cron-secret"},
    )
    assert res_ok.status_code == 200
    body = res_ok.get_json()
    assert body["status"] == "ok"
    assert set(body["results"].keys()) == {"f1", "f2", "f3"}
    assert "super-cron-secret" not in str(body)


def test_pending_calendar_waiting_t30_and_eligible_idempotent_no_publication(app):
    """Testa calendário pendente, espera T-30, elegível, idempotência e zero publicação."""
    _cleanup_all(app)
    try:
        with app.app_context():
            pending_html = "<html><head><title>2027 Formula 3 Calendar</title></head><body>TBD</body></html>"

            def fake_fetcher(url: str, timeout: float = 10.0) -> str:
                if "formula1.com" in url:
                    return _f1_cal(2027, "2027-03-07T04:00:00Z")  # T-30 = 2027-02-05 (elegível em 10/02)
                if "fia.com" in url:
                    return _f1_entry(2027)
                if "fiaformula2.com/Calendar" in url:
                    return _feeder_cal("Formula 2", 2027, "2027-03-25T10:00:00Z")  # T-30 = 2027-02-23 (futuro)
                if "fiaformula3.com/Calendar" in url:
                    return pending_html
                raise AssertionError(f"URL inesperada: {url}")

            now = datetime(2027, 2, 10, 6, 0, tzinfo=timezone.utc)
            out1 = run_season_roster_sync(season=2027, now=now, fetcher=fake_fetcher)

            assert out1["results"]["f1"]["status"] == "approved_candidate"
            assert out1["results"]["f1"]["published"] is False
            assert out1["results"]["f2"]["status"] == "waiting_t30"
            assert out1["results"]["f2"]["eligible"] is False
            assert out1["results"]["f3"]["status"] == "calendar_pending"
            assert out1["results"]["f3"]["eligible"] is False

            # Nenhuma publicação automática na Fase 6
            assert SeasonRosterPublication.query.count() == 0

            # Execução repetida idempotente: F1 não duplica trabalho
            out2 = run_season_roster_sync(season=2027, now=now, fetcher=fake_fetcher)
            assert out2["results"]["f1"]["status"] == "skipped_unchanged"
            assert SeasonRosterPublication.query.count() == 0
    finally:
        _cleanup_all(app)


def test_f1_failure_timeout_retry_and_backoff_without_blocking_f2_f3(app):
    """F1 com timeout faz retry e backoff sem bloquear F2/F3; erro inválido usa backoff longo."""
    _cleanup_all(app)
    try:
        with app.app_context():
            f1_calls = {"count": 0}

            def fake_fetcher(url: str, timeout: float = 10.0) -> str:
                if "formula1.com" in url:
                    return _f1_cal(2027, "2027-03-07T04:00:00Z")
                if "fia.com" in url:
                    f1_calls["count"] += 1
                    raise TimeoutError("FIA F1 timeout with secret=tok123")
                if "fiaformula2.com/Calendar" in url:
                    return _feeder_cal("Formula 2", 2027, "2027-03-07T10:00:00Z")
                if "fiaformula2.com/Teams-and-Drivers" in url:
                    return _feeder_teams("f2", 2027)
                if "fiaformula2.com/Standings/Driver" in url:
                    return _feeder_standings()
                if "fiaformula3.com/Calendar" in url:
                    return _feeder_cal("Formula 3", 2027, "2027-03-07T10:00:00Z")
                if "fiaformula3.com/Teams-and-Drivers" in url:
                    return _feeder_teams("f3", 2027)
                if "fiaformula3.com/Standings/Driver" in url:
                    return _feeder_standings()
                return ""

            now = datetime(2027, 2, 10, 6, 0, tzinfo=timezone.utc)
            out = run_season_roster_sync(
                season=2027,
                now=now,
                fetcher=fake_fetcher,
                max_transient_retries=1,
            )
            # 1 tentativa inicial + 1 retry transitório = 2 chamadas para F1
            assert f1_calls["count"] == 2
            assert out["results"]["f1"]["status"] == "unavailable"
            assert out["results"]["f2"]["status"] == "approved_candidate"
            assert out["results"]["f3"]["status"] == "approved_candidate"

            f1_state = SeasonSyncState.query.filter_by(series="f1", season=2027).one()
            assert f1_state.consecutive_failures == 1
            assert f1_state.next_retry_at is not None
            assert "tok123" not in (f1_state.last_error or "")

            # Chamada imediata respeita backoff de F1
            out_backoff = run_category_roster_sync(
                "f1", 2027, now=now + timedelta(minutes=5), fetcher=fake_fetcher
            )
            assert out_backoff["status"] == "skipped_backoff"
            assert f1_calls["count"] == 2

            # Política diferenciada: dados inválidos têm backoff de 24h (48h >= 3 falhas)
            assert compute_next_retry_at("rejected", 1, now) == now + timedelta(hours=24)
            assert compute_next_retry_at("rejected", 3, now) == now + timedelta(hours=48)
            assert compute_next_retry_at("unavailable", 1, now) == now + timedelta(minutes=15)
    finally:
        _cleanup_all(app)


def test_lease_concurrency_expiration_and_exception_recovery(app):
    """Lease concorrente bloqueia; lease expirado permite aquisição; exceção libera lease."""
    _cleanup_all(app)
    try:
        with app.app_context():
            lease_id = "roster_sync:f2:2027"
            # 1. Lease ativo retido por outro worker bloqueia execução concorrente
            held = acquire_lease(lease_id=lease_id, ttl_seconds=120)
            assert held["acquired"] is True

            res_busy = run_category_roster_sync("f2", 2027, fetcher=lambda u, t: "")
            assert res_busy["status"] == "already_running"
            release_lease(lease_id, held["worker_uuid"], held["fencing_token"])

            # 2. Lease expirado permite nova aquisição e execução
            expired = acquire_lease(lease_id=lease_id, ttl_seconds=120)
            rec = db.session.get(CronSyncLease, lease_id)
            rec.locked_until = datetime.now(timezone.utc) - timedelta(seconds=10)
            db.session.commit()

            def boom_fetcher(url: str, timeout: float = 10.0) -> str:
                raise RuntimeError("Unexpected crash")

            # 3. Exceção durante coleta/persistência nunca deixa o lease preso
            res_err = run_category_roster_sync("f2", 2027, fetcher=boom_fetcher)
            assert res_err["status"] in ("calendar_unavailable", "error")
            rec_after = db.session.get(CronSyncLease, lease_id)
            assert rec_after.locked_by is None
            assert rec_after.locked_until is None
    finally:
        _cleanup_all(app)


def test_migration_c9e3f5b2d410_upgrade_and_downgrade():
    """Valida upgrade e downgrade da migration c9e3f5b2d410 sobre b8d2f4a1c309."""
    versions_dir = Path(__file__).resolve().parents[1] / "migrations" / "versions"

    def _load(name):
        spec = importlib.util.spec_from_file_location(name, versions_dir / name)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod

    m1 = _load("a7c4e1b9d203_add_season_roster_orchestration_tables.py")
    m2 = _load("b8d2f4a1c309_add_calendar_t30_fields_to_season_sync_state.py")
    m3 = _load("c9e3f5b2d410_add_roster_orchestration_observability_fields.py")

    assert m3.revision == "c9e3f5b2d410"
    assert m3.down_revision == "b8d2f4a1c309"

    engine = sa.create_engine("sqlite:///:memory:")
    with engine.connect() as conn:
        ctx = MigrationContext.configure(conn)
        with Operations.context(ctx):
            m1.upgrade()
            m2.upgrade()
            m3.upgrade()

        cols = {c["name"] for c in inspect(conn).get_columns("season_sync_states")}
        assert {"next_retry_at", "last_result", "last_collected_hash"}.issubset(cols)

        with Operations.context(ctx):
            m3.downgrade()

        cols_after = {c["name"] for c in inspect(conn).get_columns("season_sync_states")}
        assert "next_retry_at" not in cols_after
        assert "last_result" not in cols_after
        assert "last_collected_hash" not in cols_after
