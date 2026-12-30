"""Testes de integração das APIs com snapshots publicados (OP-SEASON-AUTO.03 Fase 8)."""

from app.extensions import db
from app.models import SeasonRosterPublication, SeasonRosterSnapshot, SeasonSyncState
from app.roster_collection import (
    CALENDAR_STATUS_CONFIRMED,
    CALENDAR_STATUS_PENDING,
    CalendarCheckOutcome,
    CollectedRoster,
    NormalizedDriver,
    NormalizedTeam,
    evaluate_roster_validation,
    persist_roster_snapshot,
    publish_roster_snapshot,
)
from app.sync_lease import CronSyncLease


def _cleanup(app):
    with app.app_context():
        SeasonRosterPublication.query.delete()
        SeasonSyncState.query.delete()
        SeasonRosterSnapshot.query.delete()
        CronSyncLease.query.filter(
            CronSyncLease.id.like("roster_%")
        ).delete(synchronize_session=False)
        db.session.commit()


def _publish_sample(series: str, season: int, team_name: str, driver_name: str, number: int):
    db.session.add(
        SeasonSyncState(
            series=series,
            season=season,
            sync_status="approved_candidate",
            calendar_status=CALENDAR_STATUS_CONFIRMED,
        )
    )
    db.session.commit()
    cal = CalendarCheckOutcome(
        series=series,
        season=season,
        calendar_status=CALENDAR_STATUS_CONFIRMED,
        is_activated=True,
        checked_at=f"{season}-02-10T06:00:00+00:00",
    )
    roster = CollectedRoster(
        series=series,
        season=season,
        raw_season=season,
        source=f"official-{series}",
        source_url=f"https://www.fia.com/{series}/{season}",
        collected_at=f"{season}-02-10T06:00:00+00:00",
        is_official=True,
        teams=[NormalizedTeam(name=team_name, canonical_name=team_name)],
        drivers=[
            NormalizedDriver(
                first_name=driver_name.split()[0],
                last_name=" ".join(driver_name.split()[1:]),
                full_name=driver_name,
                team_name=team_name,
                canonical_team_name=team_name,
                number=number,
            )
        ],
    )
    report = evaluate_roster_validation(
        roster, expected_series=series, expected_season=season, calendar_outcome=cal
    )
    snap, _ = persist_roster_snapshot(roster, report)
    publish_roster_snapshot(snap.id, calendar_outcome=cal)


def test_published_snapshot_served_and_exposed_in_seasons_for_f1_f2_f3(app, client):
    """Snapshots publicados em 2027 são servidos por /drivers, /teams e listados em /seasons."""
    _cleanup(app)
    try:
        with app.app_context():
            _publish_sample("f1", 2028, "McLaren", "Lando Norris", 1)
            _publish_sample("f2", 2028, "Invicta Racing", "Freddie Slater", 1)
            _publish_sample("f3", 2028, "Trident", "Noah Stromsted", 2)

        for series, expected_team, expected_driver in (
            ("f1", "McLaren", "Lando Norris"),
            ("f2", "Invicta Racing", "Freddie Slater"),
            ("f3", "Trident", "Noah Stromsted"),
        ):
            r_seasons = client.get(f"/api/v1/seasons?series={series}")
            assert r_seasons.status_code == 200
            assert 2028 in r_seasons.get_json()["data"]

            r_teams = client.get(f"/api/v1/teams?series={series}&season=2028")
            assert r_teams.status_code == 200
            t_body = r_teams.get_json()
            assert t_body["meta"]["roster_status"] == "published"
            assert [t["name"] for t in t_body["data"]] == [expected_team]

            r_drivers = client.get(f"/api/v1/drivers?series={series}&season=2028")
            assert r_drivers.status_code == 200
            d_body = r_drivers.get_json()
            assert d_body["meta"]["roster_status"] == "published"
            assert [d["name"] for d in d_body["data"]] == [expected_driver]
    finally:
        _cleanup(app)


def test_pending_future_season_never_serves_old_roster_or_calendar(app, client):
    """Temporada futura pendente sem publicação não retorna elenco antigo nem calendário de 2026."""
    _cleanup(app)
    try:
        with app.app_context():
            for series in ("f1", "f2", "f3"):
                db.session.add(
                    SeasonSyncState(
                        series=series,
                        season=2028,
                        sync_status="pending",
                        calendar_status=CALENDAR_STATUS_PENDING,
                    )
                )
            db.session.commit()

        for series in ("f1", "f2", "f3"):
            r_d = client.get(f"/api/v1/drivers?series={series}&season=2028")
            assert r_d.status_code == 200
            d_body = r_d.get_json()
            assert d_body["data"] == []
            assert d_body["meta"]["roster_status"] == "pending"
            assert d_body["meta"]["roster_message"]

            r_t = client.get(f"/api/v1/teams?series={series}&season=2028")
            assert r_t.status_code == 200
            t_body = r_t.get_json()
            assert t_body["data"] == []
            assert t_body["meta"]["roster_status"] == "pending"

        # Calendário F2/F3 de temporada futura sem dados não usa 2026
        for series in ("f2", "f3"):
            r_races = client.get(f"/api/v1/races?series={series}&season=2028")
            assert r_races.status_code == 200
            assert r_races.get_json()["data"] == []
    finally:
        _cleanup(app)


def test_historical_f1_seasons_preserved_without_mixing_f2_f3(app, client):
    """Consultas históricas F1 permanecem íntegras e isoladas de snapshots F2/F3."""
    _cleanup(app)
    try:
        with app.app_context():
            _publish_sample("f2", 2028, "Invicta Racing", "Freddie Slater", 1)

        r_f1_hist = client.get("/api/v1/drivers?series=f1&season=2026")
        assert r_f1_hist.status_code == 200
        names = [d["name"] for d in r_f1_hist.get_json()["data"]]
        assert "Freddie Slater" not in names
    finally:
        _cleanup(app)
