"""Teste ponta a ponta da orquestração automática OP-SEASON-AUTO.03 (Fase 9)."""

from datetime import datetime, timezone
from unittest.mock import patch

from app.extensions import db
from app.models import SeasonRosterPublication, SeasonRosterSnapshot, SeasonSyncState
from app.roster_collection import (
    publish_roster_snapshot,
    rollback_roster_publication,
    run_season_roster_sync,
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


def test_end_to_end_t30_collection_publish_api_and_rollback(app, client):
    """Fluxo completo: T-30 -> coleta -> validação -> publicação -> APIs -> rollback."""
    _cleanup(app)
    try:
        with app.app_context():
            version = {"v": 1}

            def fake_fetcher(url: str, timeout: float = 10.0) -> str:
                if "formula1.com" in url:
                    return (
                        "<html><head><title>F1 Schedule 2028</title></head><body>"
                        '<a href="/en/racing/2028/pre-season-testing">Pre-Season Testing 18 FEB</a>'
                        '<a href="/en/racing/2028/australia"><span>ROUND 1 Australia</span>'
                        '<time datetime="2028-03-05T04:00:00Z">05 MAR</time></a></body></html>'
                    )
                if "fia.com" in url:
                    driver = "Lando Norris" if version["v"] == 1 else "Oscar Piastri"
                    return (
                        "<html><head><title>2028 FIA Formula One World Championship Entry List</title></head>"
                        f"<body><table><tr><td>1</td><td>{driver}</td><td>McLaren Formula 1 Team</td><td>Mercedes</td></tr>"
                        "</table></body></html>"
                    )
                if "fiaformula2.com/Calendar" in url:
                    return (
                        "<html><head><title>2028 Formula 2 Calendar</title></head><body>"
                        '<div class="calendar-round">Pre-Season Testing 2028-02-01T09:00:00Z</div>'
                        '<div class="calendar-round" data-round-name="Bahrain">Round 1 Bahrain '
                        '<time datetime="2028-03-20T10:00:00Z">2028-03-20T10:00:00Z</time></div></body></html>'
                    )
                if "fiaformula3.com/Calendar" in url:
                    return "<html><head><title>2028 Formula 3 Calendar</title></head><body>TBD</body></html>"
                return ""

            # Em 2028-02-10: F1 está ativo (T-30 = 2028-02-04), F2 espera T-30 (2028-02-19), F3 pendente
            now = datetime(2028, 2, 10, 6, 0, tzinfo=timezone.utc)
            sync_v1 = run_season_roster_sync(season=2028, now=now, fetcher=fake_fetcher)
            assert sync_v1["results"]["f1"]["status"] == "approved_candidate"
            assert sync_v1["results"]["f2"]["status"] == "waiting_t30"
            assert sync_v1["results"]["f3"]["status"] == "calendar_pending"

            snap_v1_id = sync_v1["results"]["f1"]["snapshot_id"]
            pub_v1 = publish_roster_snapshot(snap_v1_id, published_by="e2e")
            assert pub_v1.published is True

        # APIs servem v1 para F1 e retornam vazio explícito para F2/F3
        r_f1_d = client.get("/api/v1/drivers?series=f1&season=2028")
        assert r_f1_d.status_code == 200
        assert [d["name"] for d in r_f1_d.get_json()["data"]] == ["Lando Norris"]

        r_f2_d = client.get("/api/v1/drivers?series=f2&season=2028")
        assert r_f2_d.status_code == 200
        assert r_f2_d.get_json()["data"] == []
        assert r_f2_d.get_json()["meta"]["roster_status"] == "pending"

        # Atualiza para v2, publica, e depois executa rollback para v1
        with app.app_context():
            version["v"] = 2
            sync_v2 = run_season_roster_sync(
                season=2028, series_list=("f1",), now=now, fetcher=fake_fetcher, force=True
            )
            snap_v2_id = sync_v2["results"]["f1"]["snapshot_id"]
            assert snap_v2_id != snap_v1_id
            publish_roster_snapshot(snap_v2_id, published_by="e2e")

        assert [d["name"] for d in client.get("/api/v1/drivers?series=f1&season=2028").get_json()["data"]] == [
            "Oscar Piastri"
        ]

        with app.app_context():
            rollback_roster_publication("f1", 2028, snap_v1_id, reason="Revert E2E", actor="e2e")

        assert [d["name"] for d in client.get("/api/v1/drivers?series=f1&season=2028").get_json()["data"]] == [
            "Lando Norris"
        ]
    finally:
        _cleanup(app)


def test_cron_sync_results_remains_independent(app, client, monkeypatch):
    """Cron de resultados (/cron/sync-results) permanece independente do cron de elencos."""
    monkeypatch.setenv("CRON_SECRET", "e2e-secret")
    with patch("app.results_refresh.pending_races", return_value=[]):
        res = client.get(
            "/api/v1/cron/sync-results",
            headers={"Authorization": "Bearer e2e-secret"},
        )
    assert res.status_code == 200
    assert res.get_json()["status"] == "idle_no_pending_races"
