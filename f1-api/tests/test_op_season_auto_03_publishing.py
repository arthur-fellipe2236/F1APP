"""Testes determinísticos de persistência, publicação atômica e rollback (Fase 7)."""

from datetime import datetime, timezone

import pytest

from app.extensions import db
from app.models import SeasonRosterPublication, SeasonRosterSnapshot, SeasonSyncState
from app.roster_collection import (
    CALENDAR_STATUS_CONFIRMED,
    CALENDAR_STATUS_PENDING,
    CalendarCheckOutcome,
    CollectedRoster,
    NormalizedDriver,
    NormalizedTeam,
    RosterPublishConcurrencyError,
    RosterPublishError,
    evaluate_roster_validation,
    persist_roster_snapshot,
    publish_roster_snapshot,
    rollback_roster_publication,
    run_season_roster_sync,
)
from app.sync_lease import CronSyncLease, acquire_lease, release_lease


def _cleanup_all(app):
    with app.app_context():
        SeasonRosterPublication.query.delete()
        SeasonSyncState.query.delete()
        SeasonRosterSnapshot.query.delete()
        CronSyncLease.query.filter(
            CronSyncLease.id.like("roster_%")
        ).delete(synchronize_session=False)
        db.session.commit()


def _sample_roster(series="f2", season=2027, driver_name="Freddie Slater", number=1, is_official=True):
    return CollectedRoster(
        series=series,
        season=season,
        raw_season=season,
        source=f"official-{series}",
        source_url=f"https://www.fiaformula2.com/{series}/Teams-and-Drivers",
        collected_at="2027-02-10T06:00:00+00:00",
        is_official=is_official,
        teams=[NormalizedTeam(name="Invicta Racing", canonical_name="Invicta Racing")],
        drivers=[
            NormalizedDriver(
                first_name=driver_name.split()[0],
                last_name=" ".join(driver_name.split()[1:]),
                full_name=driver_name,
                team_name="Invicta Racing",
                canonical_team_name="Invicta Racing",
                number=number,
            )
        ],
    )


def _confirmed_cal(series="f2", season=2027):
    return CalendarCheckOutcome(
        series=series,
        season=season,
        calendar_status=CALENDAR_STATUS_CONFIRMED,
        is_activated=True,
        checked_at="2027-02-10T06:00:00+00:00",
    )


def test_persist_versioning_and_hash_dedup(app):
    """Persistência cria versões incrementais e evita duplicar hash idêntico."""
    _cleanup_all(app)
    try:
        with app.app_context():
            r1 = _sample_roster(driver_name="Freddie Slater", number=1)
            rep1 = evaluate_roster_validation(
                r1, expected_series="f2", expected_season=2027, calendar_outcome=_confirmed_cal()
            )
            s1, created1 = persist_roster_snapshot(r1, rep1)
            assert created1 is True
            assert s1.version == 1

            # Mesmo conteúdo/hash -> não duplica
            s1_dup, created_dup = persist_roster_snapshot(r1, rep1)
            assert created_dup is False
            assert s1_dup.id == s1.id
            assert SeasonRosterSnapshot.query.filter_by(series="f2", season=2027).count() == 1

            # Conteúdo alterado -> nova versão 2 sem sobrescrever v1
            r2 = _sample_roster(driver_name="Alex Dunne", number=2)
            rep2 = evaluate_roster_validation(
                r2, expected_series="f2", expected_season=2027, calendar_outcome=_confirmed_cal()
            )
            s2, created2 = persist_roster_snapshot(r2, rep2)
            assert created2 is True
            assert s2.version == 2
            assert s2.id != s1.id
            assert SeasonRosterSnapshot.query.filter_by(series="f2", season=2027).count() == 2
    finally:
        _cleanup_all(app)


def test_publish_approved_switch_active_and_idempotency(app):
    """Publica snapshot aprovado, troca publicação ativa preservando histórico e mantém idempotência."""
    _cleanup_all(app)
    try:
        with app.app_context():
            db.session.add(
                SeasonSyncState(
                    series="f2",
                    season=2027,
                    sync_status="approved_candidate",
                    calendar_status=CALENDAR_STATUS_CONFIRMED,
                )
            )
            db.session.commit()

            r1 = _sample_roster(driver_name="Freddie Slater", number=1)
            rep1 = evaluate_roster_validation(
                r1, expected_series="f2", expected_season=2027, calendar_outcome=_confirmed_cal()
            )
            s1, _ = persist_roster_snapshot(r1, rep1)

            pub1 = publish_roster_snapshot(s1.id, published_by="cron")
            assert pub1.published is True
            assert pub1.idempotent is False
            assert pub1.version == 1

            # Idempotência ao republicar o mesmo snapshot
            pub1_again = publish_roster_snapshot(s1.id, published_by="cron")
            assert pub1_again.published is False
            assert pub1_again.idempotent is True
            assert pub1_again.publication_id == pub1.publication_id

            # Nova versão v2 troca publicação ativa preservando v1 como histórico inativo
            r2 = _sample_roster(driver_name="Alex Dunne", number=2)
            rep2 = evaluate_roster_validation(
                r2, expected_series="f2", expected_season=2027, calendar_outcome=_confirmed_cal()
            )
            s2, _ = persist_roster_snapshot(r2, rep2)
            pub2 = publish_roster_snapshot(s2.id, published_by="cron")
            assert pub2.published is True
            assert pub2.version == 2

            pubs = (
                SeasonRosterPublication.query.filter_by(series="f2", season=2027)
                .order_by(SeasonRosterPublication.id.asc())
                .all()
            )
            assert len(pubs) == 2
            assert pubs[0].is_active is False
            assert pubs[0].superseded_at is not None
            assert pubs[1].is_active is True
            assert pubs[1].snapshot_id == s2.id

            state = SeasonSyncState.query.filter_by(series="f2", season=2027).one()
            assert state.published_snapshot_id == s2.id
    finally:
        _cleanup_all(app)


def test_publish_rejects_invalid_incomplete_divergent_unconfirmed_calendar_and_tampered_hash(app):
    """Bloqueia publicação de snapshot incompleto, divergente, calendário pendente ou hash adulterado."""
    _cleanup_all(app)
    try:
        with app.app_context():
            # 1. Incompleto (TBA)
            r_inc = _sample_roster(driver_name="TBA", number=None)
            rep_inc = evaluate_roster_validation(
                r_inc, expected_series="f2", expected_season=2027, calendar_outcome=_confirmed_cal()
            )
            s_inc, _ = persist_roster_snapshot(r_inc, rep_inc)
            with pytest.raises(RosterPublishError):
                publish_roster_snapshot(s_inc.id, calendar_outcome=_confirmed_cal())

            # 2. Aprovado mas sem calendário confirmado
            r_ok = _sample_roster()
            rep_ok = evaluate_roster_validation(
                r_ok, expected_series="f2", expected_season=2027, calendar_outcome=_confirmed_cal()
            )
            s_ok, _ = persist_roster_snapshot(r_ok, rep_ok)
            pending_cal = CalendarCheckOutcome("f2", 2027, CALENDAR_STATUS_PENDING, False, "2027-01-01T00:00:00+00:00")
            with pytest.raises(RosterPublishError):
                publish_roster_snapshot(s_ok.id, calendar_outcome=pending_cal)

            # 3. Categoria/temporada divergente
            with pytest.raises(RosterPublishError):
                publish_roster_snapshot(s_ok.id, expected_series="f3", expected_season=2027, calendar_outcome=_confirmed_cal("f3", 2027))
            with pytest.raises(RosterPublishError):
                publish_roster_snapshot(s_ok.id, expected_series="f2", expected_season=2028, calendar_outcome=_confirmed_cal("f2", 2028))

            # 4. Payload adulterado (hash divergente)
            s_ok.content_hash = "0" * 64
            db.session.commit()
            with pytest.raises(RosterPublishError):
                publish_roster_snapshot(s_ok.id, calendar_outcome=_confirmed_cal())
    finally:
        _cleanup_all(app)


def test_atomic_rollback_on_failure_and_concurrency_protection(app, monkeypatch):
    """Falha na transação faz rollback integral; concorrência é bloqueada pelo lease."""
    _cleanup_all(app)
    try:
        with app.app_context():
            db.session.add(
                SeasonSyncState(series="f2", season=2027, calendar_status=CALENDAR_STATUS_CONFIRMED)
            )
            db.session.commit()

            r1 = _sample_roster(driver_name="Freddie Slater", number=1)
            rep1 = evaluate_roster_validation(
                r1, expected_series="f2", expected_season=2027, calendar_outcome=_confirmed_cal()
            )
            s1, _ = persist_roster_snapshot(r1, rep1)
            publish_roster_snapshot(s1.id)

            r2 = _sample_roster(driver_name="Alex Dunne", number=2)
            rep2 = evaluate_roster_validation(
                r2, expected_series="f2", expected_season=2027, calendar_outcome=_confirmed_cal()
            )
            s2, _ = persist_roster_snapshot(r2, rep2)

            # Concorrência: lease retido bloqueia segunda publicação
            held = acquire_lease(lease_id="roster_publish:f2:2027", ttl_seconds=60)
            assert held["acquired"] is True
            with pytest.raises(RosterPublishConcurrencyError):
                publish_roster_snapshot(s2.id)
            release_lease("roster_publish:f2:2027", held["worker_uuid"], held["fencing_token"])

            # Falha no meio da transação faz rollback integral (v1 permanece ativa!)
            original_commit = db.session.commit
            monkeypatch.setattr(
                db.session,
                "commit",
                lambda: (_ for _ in ()).throw(RuntimeError("DB write failure")),
            )
            with pytest.raises(RuntimeError, match="DB write failure"):
                publish_roster_snapshot(s2.id)
            monkeypatch.setattr(db.session, "commit", original_commit)

            active = SeasonRosterPublication.query.filter_by(series="f2", season=2027, is_active=True).one()
            assert active.snapshot_id == s1.id
            state = SeasonSyncState.query.filter_by(series="f2", season=2027).one()
            assert state.published_snapshot_id == s1.id
    finally:
        _cleanup_all(app)


def test_controlled_rollback_to_historical_version_and_invalid_rollback(app):
    """Rollback controlado troca publicação ativa preservando histórico; rejeita alvos inválidos."""
    _cleanup_all(app)
    try:
        with app.app_context():
            db.session.add(
                SeasonSyncState(series="f2", season=2027, calendar_status=CALENDAR_STATUS_CONFIRMED)
            )
            db.session.commit()

            r1 = _sample_roster(driver_name="Freddie Slater", number=1)
            rep1 = evaluate_roster_validation(
                r1, expected_series="f2", expected_season=2027, calendar_outcome=_confirmed_cal()
            )
            s1, _ = persist_roster_snapshot(r1, rep1)
            publish_roster_snapshot(s1.id)

            r2 = _sample_roster(driver_name="Alex Dunne", number=2)
            rep2 = evaluate_roster_validation(
                r2, expected_series="f2", expected_season=2027, calendar_outcome=_confirmed_cal()
            )
            s2, _ = persist_roster_snapshot(r2, rep2)
            publish_roster_snapshot(s2.id)

            # Rollback de v2 -> v1
            rb = rollback_roster_publication(
                "f2", 2027, s1.id, reason="Correção oficial FIA", actor="admin"
            )
            assert rb.rollback is True
            assert rb.published is True
            assert rb.snapshot_id == s1.id

            history = SeasonRosterPublication.query.filter_by(series="f2", season=2027).order_by(SeasonRosterPublication.id.asc()).all()
            assert len(history) == 3
            assert history[0].is_active is False
            assert history[1].is_active is False
            assert history[2].is_active is True
            assert history[2].snapshot_id == s1.id
            assert "Correção oficial FIA" in (history[2].publication_notes or "")

            state = SeasonSyncState.query.filter_by(series="f2", season=2027).one()
            assert state.published_snapshot_id == s1.id

            # Rollback inválido (outra série, motivo vazio ou snapshot inválido)
            r_f3 = _sample_roster(series="f3", driver_name="Driver F3", number=3)
            rep_f3 = evaluate_roster_validation(
                r_f3, expected_series="f3", expected_season=2027, calendar_outcome=_confirmed_cal("f3", 2027)
            )
            s_f3, _ = persist_roster_snapshot(r_f3, rep_f3)

            with pytest.raises(RosterPublishError):
                rollback_roster_publication("f2", 2027, s_f3.id, reason="cross-series")
            with pytest.raises(RosterPublishError):
                rollback_roster_publication("f2", 2027, s1.id, reason="   ")
    finally:
        _cleanup_all(app)


def test_isolation_between_series_and_explicit_orchestrator_auto_publish(app):
    """Isolamento F1/F2/F3 e integração explícita com orquestrador em banco de teste."""
    _cleanup_all(app)
    try:
        with app.app_context():
            def fake_fetcher(url: str, timeout: float = 10.0) -> str:
                if "formula1.com" in url:
                    return '<html><head><title>F1 Schedule 2027</title></head><body><a href="/en/racing/2027/australia"><span>ROUND 1 Australia</span><time datetime="2027-03-07T04:00:00Z">07 MAR</time></a></body></html>'
                if "fia.com" in url:
                    raise TimeoutError("F1 timeout")
                if "fiaformula2.com/Calendar" in url:
                    return '<html><head><title>2027 Formula 2 Calendar</title></head><body><div class="calendar-round" data-round-name="Bahrain">Round 1 Bahrain <time datetime="2027-03-07T10:00:00Z">2027-03-07T10:00:00Z</time></div></body></html>'
                if "fiaformula2.com/Teams-and-Drivers" in url:
                    return '<html><head><title>2027 Teams</title></head><body><a href="/en/teams/invicta-racing"><span>Invicta Racing</span></a><a href="/en/drivers/freddie-slater"><p>1</p><span class="j0Um5a_name">F. Slater</span></a></body></html>'
                if "fiaformula2.com/Standings/Driver" in url:
                    return '{"standings":[{"driverFirstName":"Freddie","driverLastName":"Slater","driverTLA":"SLA","driverReference":"FRESLA01"}],"category":"Driver"}'
                if "fiaformula3.com/Calendar" in url:
                    return '<html><head><title>2027 Formula 3 Calendar</title></head><body><div class="calendar-round" data-round-name="Imola">Round 1 Imola <time datetime="2027-03-07T10:00:00Z">2027-03-07T10:00:00Z</time></div></body></html>'
                if "fiaformula3.com/Teams-and-Drivers" in url:
                    return '<html><head><title>2027 Teams</title></head><body><a href="/en/teams/trident"><span>Trident</span></a><a href="/en/drivers/noah-stromsted"><p>2</p><span class="j0Um5a_name">N. Stromsted</span></a></body></html>'
                if "fiaformula3.com/Standings/Driver" in url:
                    return '{"standings":[{"driverFirstName":"Noah","driverLastName":"Stromsted","driverTLA":"STR","driverReference":"NOASTR01"}],"category":"Driver"}'
                return ""

            now = datetime(2027, 2, 10, 6, 0, tzinfo=timezone.utc)
            out = run_season_roster_sync(
                season=2027,
                now=now,
                fetcher=fake_fetcher,
                persist_snapshots=True,
                auto_publish=True,
            )
            assert out["results"]["f1"]["status"] == "unavailable"
            assert out["results"]["f1"]["published"] is False
            assert out["results"]["f2"]["status"] == "published"
            assert out["results"]["f2"]["published"] is True
            assert out["results"]["f3"]["status"] == "published"
            assert out["results"]["f3"]["published"] is True

            assert SeasonRosterPublication.query.filter_by(series="f1", is_active=True).count() == 0
            assert SeasonRosterPublication.query.filter_by(series="f2", is_active=True).count() == 1
            assert SeasonRosterPublication.query.filter_by(series="f3", is_active=True).count() == 1
    finally:
        _cleanup_all(app)
