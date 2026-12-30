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


def test_future_seasons_explicit_pending_before_and_after_first_sync(app, client):
    """Temporadas futuras (2027, 2029) retornam pending antes e depois da 1a sincronização."""
    _cleanup(app)
    try:
        for future_season in (2027, 2029):
            for series in ("f1", "f2", "f3"):
                r_d = client.get(f"/api/v1/drivers?series={series}&season={future_season}")
                assert r_d.status_code == 200
                d_json = r_d.get_json()
                assert d_json["data"] == []
                assert d_json["meta"]["roster_status"] == "pending"

                r_t = client.get(f"/api/v1/teams?series={series}&season={future_season}")
                assert r_t.status_code == 200
                t_json = r_t.get_json()
                assert t_json["data"] == []
                assert t_json["meta"]["roster_status"] == "pending"

        with app.app_context():
            db.session.add(SeasonSyncState(series="f1", season=2027, sync_status="waiting_t30"))
            db.session.commit()

        r_after = client.get("/api/v1/drivers?series=f1&season=2027")
        assert r_after.status_code == 200
        assert r_after.get_json()["data"] == []
        assert r_after.get_json()["meta"]["roster_status"] == "pending"
    finally:
        _cleanup(app)


def test_cron_endpoint_auto_publishes_and_preserves_isolation_idempotency_and_rollback(app, client, monkeypatch):
    """Cron publica aprovado automaticamente, bloqueia incompleto, isola falha e não duplica."""
    _cleanup(app)
    monkeypatch.setenv("CRON_SECRET", "e2e-cron-secret")
    try:
        def fake_fetcher(url: str, timeout: float = 10.0) -> str:
            if "formula1.com" in url:
                return (
                    "<html><head><title>F1 Schedule 2027</title></head><body>"
                    '<a href="/en/racing/2027/australia"><span>ROUND 1 Australia</span>'
                    '<time datetime="2027-03-07T04:00:00Z">07 MAR</time></a></body></html>'
                )
            if "fia.com" in url:
                return (
                    "<html><head><title>2027 FIA Formula One World Championship Entry List</title></head>"
                    "<body><table><tr><td>1</td><td>Lando Norris</td><td>McLaren Formula 1 Team</td><td>Mercedes</td></tr>"
                    "</table></body></html>"
                )
            if "fiaformula2.com/Calendar" in url:
                return (
                    '<html><head><title>2027 Formula 2 Calendar</title></head><body>'
                    '<div class="calendar-round">Round 1 Bahrain '
                    '<time datetime="2027-03-07T10:00:00Z">2027-03-07</time></div></body></html>'
                )
            if "fiaformula2.com/Teams-and-Drivers" in url:
                return (
                    '<html><head><title>2027 Teams</title></head><body>'
                    '<a href="/en/teams/invicta-racing"><span>Invicta Racing</span></a>'
                    '<a href="/en/drivers/tba"><p>1</p><span class="j0Um5a_name">TBA</span></a>'
                    '</body></html>'
                )
            if "fiaformula2.com/Standings/Driver" in url:
                return '{"standings":[],"category":"Driver"}'
            if "fiaformula3.com" in url:
                raise TimeoutError("F3 upstream timeout")
            raise AssertionError(f"URL inesperada: {url}")

        with patch("app.roster_collection.orchestrator.default_fetch_text", side_effect=fake_fetcher), patch(
            "app.roster_collection.orchestrator.datetime"
        ) as mock_dt:
            mock_dt.now.return_value = datetime(2027, 2, 10, 6, 0, tzinfo=timezone.utc)
            mock_dt.side_effect = lambda *args, **kw: datetime(*args, **kw)

            res = client.get(
                "/api/v1/cron/sync-season-rosters?season=2027",
                headers={"Authorization": "Bearer e2e-cron-secret"},
            )
            assert res.status_code == 200
            body = res.get_json()
            assert body["results"]["f1"]["status"] == "published"
            assert body["results"]["f1"]["published"] is True
            assert body["results"]["f2"]["status"] == "incomplete"
            assert body["results"]["f2"]["published"] is False
            assert body["results"]["f3"]["status"] == "calendar_unavailable"
            assert body["results"]["f3"].get("published", False) is False

            # F1 já está publicada e servida na API pública sem intervenção manual
            r_f1 = client.get("/api/v1/drivers?series=f1&season=2027")
            assert r_f1.status_code == 200
            assert r_f1.get_json()["meta"]["roster_status"] == "published"
            assert [d["name"] for d in r_f1.get_json()["data"]] == ["Lando Norris"]

            # Reexecução idempotente não duplica publicação
            res2 = client.get(
                "/api/v1/cron/sync-season-rosters?season=2027",
                headers={"Authorization": "Bearer e2e-cron-secret"},
            )
            assert res2.status_code == 200
            assert res2.get_json()["results"]["f1"]["status"] == "skipped_unchanged"
            with app.app_context():
                assert SeasonRosterPublication.query.filter_by(series="f1", season=2027).count() == 1
                assert SeasonRosterPublication.query.filter_by(series="f2", season=2027).count() == 0

            # Filtro por ?series=f1 e ?series=invalid
            res_invalid = client.get(
                "/api/v1/cron/sync-season-rosters?series=indy",
                headers={"Authorization": "Bearer e2e-cron-secret"},
            )
            assert res_invalid.status_code == 400

            # Falha de banco na publicação preserva publicação ativa anterior
            with patch(
                "app.roster_collection.orchestrator.publish_roster_snapshot",
                side_effect=RuntimeError("DB write error"),
            ):
                res_fail = client.get(
                    "/api/v1/cron/sync-season-rosters?season=2027&series=f1&force=true",
                    headers={"Authorization": "Bearer e2e-cron-secret"},
                )
                assert res_fail.status_code == 200
                assert res_fail.get_json()["results"]["f1"]["status"] == "error"

            r_f1_after = client.get("/api/v1/drivers?series=f1&season=2027")
            assert r_f1_after.status_code == 200
            assert [d["name"] for d in r_f1_after.get_json()["data"]] == ["Lando Norris"]
    finally:
        _cleanup(app)


def test_orchestrator_time_budget_defers_remaining_categories(app):
    """Orçamento de tempo adia categorias restantes sem estourar janela da Vercel."""
    _cleanup(app)
    try:
        with app.app_context():
            out = run_season_roster_sync(
                season=2027,
                series_list=("f1", "f2", "f3"),
                max_total_seconds=0.5,
            )
            assert all(r["status"] == "deferred_budget" for r in out["results"].values())
    finally:
        _cleanup(app)
