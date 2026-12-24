"""Testes de regressão para OP-F1APP-OP08: atomicidade Jolpica (_resolve_driver / _upsert_ergast_row)."""

from datetime import date, timedelta

import pytest

from app.extensions import db
from app.models import Driver, Race, RaceResult, Team
from app.results_refresh import (
    import_results_for_race,
    is_results_payload_identical,
    reset_throttle,
)
from app.sync_lease import CronSyncLease, ZombieWorkerError, acquire_lease


def _seed_race_with_existing_result(race_id=991, round_num=51, name="GP Jolpica Atomicidade"):
    race_date = date.today() - timedelta(days=2)
    race = Race(
        id=race_id,
        season=2026,
        series="f1",
        round=round_num,
        name=name,
        date=race_date,
    )
    db.session.add(race)
    db.session.flush()

    existing_team = Team.query.filter_by(name="Red Bull Racing", series="f1").first()
    if existing_team is None:
        existing_team = Team(name="Red Bull Racing", series="f1")
        db.session.add(existing_team)
        db.session.flush()

    existing_driver = Driver.query.filter_by(code="VER", series="f1").first()
    if existing_driver is None:
        existing_driver = Driver(
            first_name="Max",
            last_name="Verstappen",
            code="VER",
            series="f1",
            team_id=existing_team.id,
        )
        db.session.add(existing_driver)
        db.session.flush()

    prev_result = RaceResult(
        race_id=race.id,
        driver_id=existing_driver.id,
        team_id=existing_team.id,
        position=1,
        points=25.0,
        grid=1,
        laps=50,
        status="finished",
    )
    db.session.add(prev_result)
    db.session.commit()
    return race, race_date, existing_driver


def _new_driver_payload(race_date, code="NWD", given="Novo", family="Piloto", team_name="Equipe Inedita GP"):
    return [{
        "date": race_date.isoformat(),
        "Results": [{
            "position": "1",
            "points": "25",
            "grid": "1",
            "laps": "58",
            "status": "Finished",
            "number": "99",
            "Driver": {
                "code": code,
                "givenName": given,
                "familyName": family,
                "nationality": "Brazilian",
            },
            "Constructor": {
                "constructorId": "equipe_inedita",
                "name": team_name,
            },
        }],
    }]


def test_jolpica_new_driver_and_team_single_final_commit(app, monkeypatch):
    """1. Piloto e equipe novos sob atomic_sync_write executam apenas 1 commit final."""
    with app.app_context():
        reset_throttle()
        race, race_date, _ = _seed_race_with_existing_result(race_id=991, round_num=51)

        from app import ergast
        payload = _new_driver_payload(
            race_date,
            code="JNP",
            given="Jolpica",
            family="Novato",
            team_name="Nova Escuderia OP08",
        )
        monkeypatch.setattr(
            ergast,
            "get",
            lambda path, *a, **k: payload if path.endswith("/results") else None,
        )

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

        new_driver = Driver.query.filter_by(code="JNP", series="f1").first()
        new_team = Team.query.filter_by(name="Nova Escuderia OP08", series="f1").first()
        assert new_driver is not None
        assert new_team is not None

        results = RaceResult.query.filter_by(race_id=race.id).all()
        assert len(results) == 1
        assert results[0].driver_id == new_driver.id
        assert results[0].team_id == new_team.id


def test_jolpica_zombie_token_rolls_back_all_changes(app, monkeypatch):
    """2. Token zumbi levanta ZombieWorkerError e faz rollback integral (preserva RaceResult e não cria Driver/Team)."""
    with app.app_context():
        reset_throttle()
        race, race_date, prev_driver = _seed_race_with_existing_result(race_id=992, round_num=52)

        from app import ergast
        payload = _new_driver_payload(
            race_date,
            code="ZMB",
            given="Zumbi",
            family="Bloqueado",
            team_name="Equipe Zumbi OP08",
        )
        monkeypatch.setattr(
            ergast,
            "get",
            lambda path, *a, **k: payload if path.endswith("/results") else None,
        )

        lease = acquire_lease(lease_id="f1_sync", ttl_seconds=60)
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

        assert Driver.query.filter_by(code="ZMB", series="f1").first() is None
        assert Team.query.filter_by(name="Equipe Zumbi OP08", series="f1").first() is None
        preserved = RaceResult.query.filter_by(race_id=race.id).all()
        assert len(preserved) == 1
        assert preserved[0].driver_id == prev_driver.id
        assert preserved[0].points == 25.0


def test_jolpica_mid_loop_failure_rolls_back_all_changes(app, monkeypatch):
    """3. Falha no meio do processamento faz rollback integral sem apagar RaceResult anterior nem criar Driver/Team."""
    with app.app_context():
        reset_throttle()
        race, race_date, prev_driver = _seed_race_with_existing_result(race_id=993, round_num=53)

        from app import ergast, results_refresh

        payload = [{
            "date": race_date.isoformat(),
            "Results": [
                {
                    "position": "1",
                    "points": "25",
                    "grid": "1",
                    "laps": "58",
                    "status": "Finished",
                    "number": "98",
                    "Driver": {"code": "MID", "givenName": "Mid", "familyName": "Loop", "nationality": "British"},
                    "Constructor": {"constructorId": "mid_team", "name": "Equipe MidLoop OP08"},
                },
                {
                    "position": "2",
                    "points": "18",
                    "grid": "2",
                    "laps": "58",
                    "status": "Finished",
                    "number": "97",
                    "Driver": {"code": "ERR", "givenName": "Erro", "familyName": "Falha", "nationality": "Italian"},
                    "Constructor": {"constructorId": "err_team", "name": "Equipe Erro OP08"},
                },
            ],
        }]
        monkeypatch.setattr(
            ergast,
            "get",
            lambda path, *a, **k: payload if path.endswith("/results") else None,
        )

        call_count = 0
        orig_resolve = results_refresh._resolve_driver

        def failing_resolve(*args, **kwargs):
            nonlocal call_count
            call_count += 1
            if call_count == 2:
                raise RuntimeError("Falha simulada na segunda linha")
            return orig_resolve(*args, **kwargs)

        monkeypatch.setattr(results_refresh, "_resolve_driver", failing_resolve)

        lease = acquire_lease(lease_id="f1_sync", ttl_seconds=60)
        f_ctx = {
            "lease_id": "f1_sync",
            "worker_uuid": lease["worker_uuid"],
            "fencing_token": lease["fencing_token"],
        }

        with pytest.raises(RuntimeError, match="Falha simulada na segunda linha"):
            import_results_for_race(
                race,
                fencing_context=f_ctx,
                fencing_token=lease["fencing_token"],
                lease_id="f1_sync",
                worker_uuid=lease["worker_uuid"],
            )

        assert Driver.query.filter_by(code="MID", series="f1").first() is None
        assert Team.query.filter_by(name="Equipe MidLoop OP08", series="f1").first() is None
        preserved = RaceResult.query.filter_by(race_id=race.id).all()
        assert len(preserved) == 1
        assert preserved[0].driver_id == prev_driver.id


def test_is_results_payload_identical_is_strictly_readonly(app, monkeypatch):
    """4. is_results_payload_identical não cria Driver/Team nem executa commit."""
    with app.app_context():
        race, race_date, _ = _seed_race_with_existing_result(race_id=994, round_num=54)
        existing_results = RaceResult.query.filter_by(race_id=race.id).all()
        rows = _new_driver_payload(
            race_date,
            code="RO1",
            given="Read",
            family="Only",
            team_name="Equipe ReadOnly OP08",
        )[0]["Results"]

        commit_calls = 0
        orig_commit = db.session.commit

        def tracked_commit():
            nonlocal commit_calls
            commit_calls += 1
            return orig_commit()

        monkeypatch.setattr(db.session, "commit", tracked_commit)

        identical = is_results_payload_identical(existing_results, rows, 2026, race_id=race.id)
        assert identical is False
        assert commit_calls == 0
        assert Driver.query.filter_by(code="RO1", series="f1").first() is None
        assert Team.query.filter_by(name="Equipe ReadOnly OP08", series="f1").first() is None
