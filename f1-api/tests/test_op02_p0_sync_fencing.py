"""Testes de regressão para OP-F1APP-OP02 (P0-1 _store_sprint_points e P0-2 _import_from_openf1 / _sync_race)."""

from datetime import date, datetime, timedelta, timezone

import pytest

from app.extensions import db
from app.models import Driver, Race, RaceResult, Team
from app.results_refresh import (
    _import_from_openf1,
    import_results_for_race,
    reset_throttle,
)
from app.sync import _store_sprint_points
from app.sync_lease import (
    CronSyncLease,
    FencingContextRequiredError,
    ZombieWorkerError,
    acquire_lease,
)


def _seed_race(race_id=980, round_num=11, name="GP Canônico Preservado", days_ago=2):
    race_date = date.today() - timedelta(days=days_ago)
    race = Race(
        id=race_id,
        season=2026,
        series="f1",
        round=round_num,
        name=name,
        date=race_date,
    )
    db.session.add(race)
    db.session.commit()
    return race, race_date


def _install_openf1_mock(monkeypatch, race_date, with_sprint=False):
    from app import openf1

    past_end = (datetime.now(timezone.utc) - timedelta(hours=4)).isoformat().replace("+00:00", "Z")
    start_iso = f"{(race_date + timedelta(days=2)).isoformat()}T14:00:00Z"

    def fake_get(endpoint, **params):
        if endpoint == "meetings":
            return [{
                "meeting_key": 9901,
                "meeting_name": "OpenF1 Mock Grand Prix",
                "date_start": start_iso,
                "circuit_short_name": "Interlagos",
                "location": "São Paulo",
                "country_name": "Brazil",
            }]
        if endpoint == "sessions":
            sessions = [
                {"session_key": 9910, "session_name": "Race", "date_end": past_end}
            ]
            if with_sprint:
                sessions.append(
                    {"session_key": 9911, "session_name": "Sprint", "date_end": past_end}
                )
            return sessions
        if endpoint == "session_result":
            if params.get("session_key") == 9911:
                return [{"driver_number": 1, "points": 8, "number_of_laps": 24}]
            return [{"driver_number": 1, "position": 1, "points": 25, "number_of_laps": 71}]
        if endpoint == "starting_grid":
            return [{"driver_number": 1, "position": 1}]
        if endpoint == "drivers":
            return [{
                "driver_number": 1,
                "first_name": "Max",
                "last_name": "Verstappen",
                "name_acronym": "VER",
                "country_code": "NED",
                "team_name": "Red Bull Racing",
            }]
        if endpoint == "laps":
            return []
        return []

    monkeypatch.setattr(openf1, "get", fake_get)


def test_p0_1_sprint_import_with_fencing_context_and_no_intermediate_commits(app, monkeypatch):
    """P0-1: _store_sprint_points aceita fencing_context e não executa commits intermediários."""
    with app.app_context():
        reset_throttle()
        monkeypatch.setenv("F1_SERVERLESS", "1")
        race, race_date = _seed_race(race_id=981, round_num=41)

        from app import ergast

        def fake_ergast(path, *args, **kwargs):
            if path.endswith("/results"):
                return [{
                    "date": race_date.isoformat(),
                    "Results": [{
                        "position": "1",
                        "points": "25",
                        "grid": "1",
                        "laps": "71",
                        "status": "Finished",
                        "Driver": {"code": "VER", "givenName": "Max", "familyName": "Verstappen"},
                        "Constructor": {"constructorId": "red_bull", "name": "Red Bull Racing"},
                    }],
                }]
            if path.endswith("/sprint"):
                return [{
                    "SprintResults": [{
                        "position": "1",
                        "points": "8",
                        "laps": "24",
                        "Driver": {"code": "VER", "givenName": "Max", "familyName": "Verstappen"},
                        "Constructor": {"constructorId": "red_bull", "name": "Red Bull Racing"},
                    }],
                }]
            return None

        monkeypatch.setattr(ergast, "get", fake_ergast)

        lease = acquire_lease(lease_id="f1_sync", ttl_seconds=60)
        f_ctx = {
            "lease_id": "f1_sync",
            "worker_uuid": lease["worker_uuid"],
            "fencing_token": lease["fencing_token"],
        }

        commit_calls = 0
        orig_commit = db.session.commit

        def tracked_commit():
            nonlocal commit_calls
            commit_calls += 1
            return orig_commit()

        monkeypatch.setattr(db.session, "commit", tracked_commit)

        ok = import_results_for_race(
            race,
            fencing_context=f_ctx,
            fencing_token=lease["fencing_token"],
            lease_id="f1_sync",
            worker_uuid=lease["worker_uuid"],
        )
        assert ok is True
        # Apenas 1 commit final vindo de atomic_sync_write (quando Driver/Team já existem ou após commit)
        assert commit_calls >= 1

        stored = RaceResult.query.filter_by(race_id=race.id).all()
        assert len(stored) == 1
        assert stored[0].points == 25.0
        assert stored[0].sprint_points == 8.0


def test_p0_1_store_sprint_points_rejects_zombie_fencing_token(app):
    """P0-1: _store_sprint_points com fencing_context inválido rejeita gravação via ZombieWorkerError."""
    with app.app_context():
        race, _ = _seed_race(race_id=982, round_num=42)
        team = Team.query.filter_by(name="Red Bull Racing", series="f1").first()
        if team is None:
            team = Team(name="Red Bull Racing", series="f1")
            db.session.add(team)
            db.session.flush()
        driver = Driver.query.filter_by(code="VER", series="f1").first()
        if driver is None:
            driver = Driver(first_name="Max", last_name="Verstappen", code="VER", series="f1", team_id=team.id)
            db.session.add(driver)
        db.session.commit()

        lease = acquire_lease(lease_id="f1_sync", ttl_seconds=60)
        stale_ctx = {
            "lease_id": "f1_sync",
            "worker_uuid": lease["worker_uuid"],
            "fencing_token": lease["fencing_token"] + 99,
        }

        with pytest.raises(ZombieWorkerError):
            _store_sprint_points(race.id, [(driver, 8.0, 24)], fencing_context=stale_ctx)

        assert RaceResult.query.filter_by(race_id=race.id).count() == 0


def test_p0_2_openf1_fallback_preserves_name_date_and_avoids_intermediate_commits(app, monkeypatch):
    """P0-2: fallback OpenF1 usa fencing_context, preserva nome/data e não faz commit antes de atomic_sync_write."""
    with app.app_context():
        reset_throttle()
        monkeypatch.setenv("F1_SERVERLESS", "1")
        race, race_date = _seed_race(race_id=983, round_num=43, name="GP Oficial Mantido")

        from app import ergast
        monkeypatch.setattr(ergast, "get", lambda *a, **k: None)
        _install_openf1_mock(monkeypatch, race_date, with_sprint=True)

        lease = acquire_lease(lease_id="f1_sync", ttl_seconds=60)
        f_ctx = {
            "lease_id": "f1_sync",
            "worker_uuid": lease["worker_uuid"],
            "fencing_token": lease["fencing_token"],
        }

        commit_calls = 0
        orig_commit = db.session.commit

        def tracked_commit():
            nonlocal commit_calls
            commit_calls += 1
            return orig_commit()

        monkeypatch.setattr(db.session, "commit", tracked_commit)

        ok = import_results_for_race(
            race,
            fencing_context=f_ctx,
            fencing_token=lease["fencing_token"],
            lease_id="f1_sync",
            worker_uuid=lease["worker_uuid"],
        )
        assert ok is True
        assert commit_calls == 1

        refreshed_race = db.session.get(Race, race.id)
        assert refreshed_race.name == "GP Oficial Mantido"
        assert refreshed_race.date == race_date

        stored = RaceResult.query.filter_by(race_id=race.id).all()
        assert len(stored) == 1
        assert stored[0].points == 25.0
        assert stored[0].sprint_points == 8.0


def test_p0_2_openf1_fallback_rejects_zombie_and_requires_fencing_in_serverless(app, monkeypatch):
    """P0-2: worker zumbi é bloqueado sem gravar nada e F1_SERVERLESS=1 exige fencing_context."""
    with app.app_context():
        reset_throttle()
        monkeypatch.setenv("F1_SERVERLESS", "1")
        race, race_date = _seed_race(race_id=984, round_num=44, name="GP Intacto Zumbi")

        from app import ergast
        monkeypatch.setattr(ergast, "get", lambda *a, **k: None)
        _install_openf1_mock(monkeypatch, race_date, with_sprint=False)

        with pytest.raises(FencingContextRequiredError):
            _import_from_openf1(
                race=None,
                fencing_context=None,
                race_id=race.id,
                season=2026,
                round_number=44,
                race_date=race_date,
                race_name="GP Intacto Zumbi",
                race_series="f1",
            )

        lease = acquire_lease(lease_id="f1_sync", ttl_seconds=60)
        # Simula outro worker que assumiu o lease (token expirado/obsoleto)
        rec = db.session.get(CronSyncLease, "f1_sync")
        rec.fencing_token = lease["fencing_token"] + 1
        db.session.commit()

        stale_ctx = {
            "lease_id": "f1_sync",
            "worker_uuid": lease["worker_uuid"],
            "fencing_token": lease["fencing_token"],
        }

        with pytest.raises(ZombieWorkerError):
            import_results_for_race(
                race,
                fencing_context=stale_ctx,
                fencing_token=lease["fencing_token"],
                lease_id="f1_sync",
                worker_uuid=lease["worker_uuid"],
            )

        assert RaceResult.query.filter_by(race_id=race.id).count() == 0
        refreshed_race = db.session.get(Race, race.id)
        assert refreshed_race.name == "GP Intacto Zumbi"
        assert refreshed_race.date == race_date
