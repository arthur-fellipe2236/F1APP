"""Testes de validação de pilotos e equipes para Fórmula 2 e Fórmula 3 (Lote 2)."""
from unittest.mock import patch


def test_drivers_teams_f1_regression(client):
    """Garante que pilotos e equipes da F1 permanecem intactos."""
    res_drivers = client.get("/api/v1/drivers")
    assert res_drivers.status_code == 200
    json_d = res_drivers.get_json()
    assert json_d["meta"]["total"] >= 20

    res_teams = client.get("/api/v1/teams")
    assert res_teams.status_code == 200
    json_t = res_teams.get_json()
    assert json_t["meta"]["total"] >= 10

    res_f1_2026 = client.get("/api/v1/drivers?series=f1&season=2026")
    assert res_f1_2026.status_code == 200
    assert len(res_f1_2026.get_json()["data"]) >= 5


def test_f2_and_f3_catalogs_count_and_pagination(client):
    """Valida que F2 tem 23 pilotos e 11 equipes; F3 tem 34 pilotos e 10 equipes."""
    # F2 Pilotos (per_page=10 -> 3 paginas: 10 + 10 + 3 = 23)
    f2_all_10 = []
    for p in range(1, 4):
        res = client.get(f"/api/v1/drivers?series=f2&page={p}&per_page=10")
        assert res.status_code == 200
        j = res.get_json()
        assert j["meta"]["total"] == 23
        assert j["meta"]["pages"] == 3
        f2_all_10.extend(j["data"])
    assert len(f2_all_10) == 23

    res_f2_50 = client.get("/api/v1/drivers?series=f2&page=1&per_page=50")
    assert res_f2_50.status_code == 200
    assert len(res_f2_50.get_json()["data"]) == 23

    # F2 Equipes
    res_f2_t = client.get("/api/v1/teams?series=f2")
    assert res_f2_t.status_code == 200
    json_f2_t = res_f2_t.get_json()
    assert json_f2_t["meta"]["total"] == 11
    assert json_f2_t["meta"]["pages"] == 2

    # F3 Pilotos (per_page=10 -> 4 paginas: 10 + 10 + 10 + 4 = 34)
    f3_all_10 = []
    for p in range(1, 5):
        res = client.get(f"/api/v1/drivers?series=f3&page={p}&per_page=10")
        assert res.status_code == 200
        j = res.get_json()
        assert j["meta"]["total"] == 34
        assert j["meta"]["pages"] == 4
        f3_all_10.extend(j["data"])
    assert len(f3_all_10) == 34

    res_f3_50 = client.get("/api/v1/drivers?series=f3&page=1&per_page=50")
    assert res_f3_50.status_code == 200
    assert len(res_f3_50.get_json()["data"]) == 34

    # F3 Equipes (10 oficiais, sem Jenzer Motorsport ou PHM AIX Racing)
    res_f3_t = client.get("/api/v1/teams?series=f3&per_page=50")
    assert res_f3_t.status_code == 200
    json_f3_t = res_f3_t.get_json()
    assert json_f3_t["meta"]["total"] == 10
    f3_team_names = {t["name"] for t in json_f3_t["data"]}
    assert "Trident" in f3_team_names
    assert "AIX Racing" in f3_team_names
    assert "Jenzer Motorsport" not in f3_team_names
    assert "PHM AIX Racing" not in f3_team_names


def test_f2_f3_ids_uniqueness_no_collision_and_zero_point_drivers(client):
    """Garante IDs unicos, sem colisoes entre F2 e F3, e presenca dos 5 pilotos 0 pts."""
    f2 = client.get("/api/v1/drivers?series=f2&per_page=50").get_json()["data"]
    f3 = client.get("/api/v1/drivers?series=f3&per_page=50").get_json()["data"]

    f2_ids = [d["id"] for d in f2]
    f3_ids = [d["id"] for d in f3]
    assert len(set(f2_ids)) == 23
    assert len(set(f3_ids)) == 34
    assert set(f2_ids).isdisjoint(set(f3_ids))

    # Todos os pilotos resolvem team_id valido
    assert all(d["team_id"] is not None for d in f2)
    assert all(d["team_id"] is not None for d in f3)

    # Hiyu Yamakoshi presente com IDs distintos em F2 e F3
    hiyu_f2 = [d for d in f2 if d["name"] == "Hiyu Yamakoshi"]
    hiyu_f3 = [d for d in f3 if d["name"] == "Hiyu Yamakoshi"]
    assert len(hiyu_f2) == 1 and len(hiyu_f3) == 1
    assert hiyu_f2[0]["id"] != hiyu_f3[0]["id"]
    assert hiyu_f2[0]["id"] >= 10001 and hiyu_f3[0]["id"] >= 10001

    # 5 participantes com 0 pts preservados com status pendente
    f3_by_name = {d["name"]: d for d in f3}
    for zp_name in (
        "Nandhavud Bhirombhakdi",
        "Ricardo Escotto",
        "Patrick Heuzenroeder",
        "Woohyun Shin",
        "Salim Hanna",
    ):
        assert zp_name in f3_by_name
        assert f3_by_name[zp_name]["roster_status"] == "pending_confirmation"


def test_aliases_and_standings_reconciliation(client):
    """Garante reconciliacao de aliases sem duplicatas entre /drivers e /standings/drivers."""
    from app.scraper import canonical_driver_name

    assert canonical_driver_name("Alexander Dunne") == canonical_driver_name("Alex Dunne")
    assert canonical_driver_name("Emerson Fittipaldi") == canonical_driver_name("Emerson Fittipaldi Jr.")
    assert canonical_driver_name("Maciej Gladysz") == canonical_driver_name("Maciej Gładysz")
    assert canonical_driver_name("Noah Stromsted") == canonical_driver_name("Noah Strømsted")

    f2 = client.get("/api/v1/drivers?series=f2&per_page=50").get_json()["data"]
    f3 = client.get("/api/v1/drivers?series=f3&per_page=50").get_json()["data"]
    assert len({canonical_driver_name(d["name"]) for d in f2}) == 23
    assert len({canonical_driver_name(d["name"]) for d in f3}) == 34

    mock_f2_standings = [{"driver_id": f"scraped_f2_{i}", "driver_name": d["name"], "points": 10.0, "races": 12, "position": i + 1} for i, d in enumerate(f2)]
    with patch("app.api.standings.get_standings", return_value=mock_f2_standings):
        res_st = client.get("/api/v1/standings/drivers?series=f2&season=2026")
        assert res_st.status_code == 200
        assert len(res_st.get_json()["data"]) == 23


def test_f2_f3_team_id_association_and_filter(client):
    """Valida a resolução de team_id e o filtro de equipe para F2 e F3."""
    res_f2_campos = client.get("/api/v1/drivers?series=f2&team_id=42&per_page=50")
    assert res_f2_campos.status_code == 200
    json_campos = res_f2_campos.get_json()
    assert json_campos["meta"]["total"] == 2
    for driver in json_campos["data"]:
        assert driver["team_id"] == 42
        assert driver["team_name"] == "Campos Racing"

    res_f3_prema = client.get("/api/v1/drivers?series=f3&team_id=51&per_page=50")
    assert res_f3_prema.status_code == 200
    json_prema = res_f3_prema.get_json()
    assert json_prema["meta"]["total"] >= 3
    for driver in json_prema["data"]:
        assert driver["team_id"] == 51
        assert driver["team_name"] == "Prema Racing"


def test_unconfigured_seasons_zero_fake_data(client):
    """Garante que anos não configurados retornam lista vazia para F2 e F3."""
    for s in ("f2", "f3"):
        res_d = client.get(f"/api/v1/drivers?series={s}&season=2024")
        assert res_d.status_code == 200
        assert res_d.get_json()["meta"]["total"] == 0
        assert res_d.get_json()["data"] == []

        res_t = client.get(f"/api/v1/teams?series={s}&season=2024")
        assert res_t.status_code == 200
        assert res_t.get_json()["meta"]["total"] == 0
        assert res_t.get_json()["data"] == []


def test_individual_endpoints_and_series_disambiguation(client):
    """Testa endpoints singulares /drivers/<id> e /teams/<id>."""
    res_cam = client.get("/api/v1/drivers/169?series=f2")
    assert res_cam.status_code == 200
    d_cam = res_cam.get_json()
    assert d_cam["first_name"] == "Rafael"
    assert d_cam["last_name"] == "Câmara"
    assert d_cam["team_id"] == 47
    assert d_cam["team"]["name"] == "Invicta Racing"

    assert client.get("/api/v1/drivers/169?series=f1").status_code == 404

    res_prema = client.get("/api/v1/teams/51?series=f3")
    assert res_prema.status_code == 200
    t_prema = res_prema.get_json()
    assert t_prema["name"] == "Prema Racing"
    assert t_prema["engine_manufacturer"] == "Mecachrome"

    assert client.get("/api/v1/drivers/9999999").status_code == 404
    assert client.get("/api/v1/teams/9999999").status_code == 404


def test_f2_f3_fallback_never_uses_generic_or_other_season_driver_photos():
    """Fallback estático não deve exibir placeholder ou retrato de temporada diferente."""
    from app.f2_f3_roster import _fallback_snapshot

    for series in ("f2", "f3"):
        snapshot = _fallback_snapshot(series, current_year=2026)
        assert snapshot["season"] == 2026
        assert snapshot["source"] == "canonical_fallback"
        assert all(driver["headshot_url"] is None for driver in snapshot["drivers"])
        assert all(driver["name"].strip() == driver["name"] for driver in snapshot["drivers"])
        assert all(
            not driver["code"] or driver["code"].strip() == driver["code"]
            for driver in snapshot["drivers"]
        )


def test_f2_f3_fallback_valid_in_2026_and_blocked_in_2027():
    """Fallback estático só é permitido no ano de FALLBACK_SEASON (2026)."""
    from app.f2_f3_roster import FALLBACK_SEASON, _fallback_snapshot
    from app.mock_data import (
        F2_2026_DRIVERS,
        F2_2026_TEAMS,
        F3_2026_DRIVERS,
        F3_2026_TEAMS,
    )

    assert FALLBACK_SEASON == 2026

    f2_2026 = _fallback_snapshot("f2", current_year=2026)
    assert f2_2026["season"] == 2026
    assert f2_2026["source"] == "canonical_fallback"
    assert len(f2_2026["teams"]) == len(F2_2026_TEAMS)
    assert len(f2_2026["drivers"]) == len(F2_2026_DRIVERS)

    f3_2026 = _fallback_snapshot("f3", current_year=2026)
    assert f3_2026["season"] == 2026
    assert f3_2026["source"] == "canonical_fallback"
    assert len(f3_2026["teams"]) == len(F3_2026_TEAMS)
    assert len(f3_2026["drivers"]) == len(F3_2026_DRIVERS)

    for series in ("f2", "f3"):
        expired = _fallback_snapshot(series, current_year=2027)
        assert expired == {
            "season": 2027,
            "teams": [],
            "drivers": [],
            "source": "empty",
        }


def test_f2_f3_expired_fallback_returns_empty_and_not_cached(monkeypatch):
    """Quando FIA falha e fallback está vencido, retorna vazio sem cachear."""
    from app import f2_f3_roster

    f2_f3_roster.invalidate_roster_cache()

    def fake_fail(series: str):
        raise RuntimeError("FIA unavailable")

    monkeypatch.setattr(f2_f3_roster, "_fetch_official_snapshot", fake_fail)

    for series in ("f2", "f3"):
        snapshot = f2_f3_roster.get_f2_f3_roster_snapshot(series, current_year=2027)
        assert snapshot == {
            "season": 2027,
            "teams": [],
            "drivers": [],
            "source": "empty",
        }
        assert series not in f2_f3_roster._cache


def test_f2_f3_official_source_prevails_over_expired_fallback(monkeypatch):
    """Fonte oficial válida deve prevalecer mesmo quando o fallback está vencido."""
    from app import f2_f3_roster

    f2_f3_roster.invalidate_roster_cache()
    official_2027 = {
        "season": 2027,
        "teams": [{"id": 9001, "name": "Invicta Racing", "series": "f2", "season": 2027}],
        "drivers": [{"id": 9002, "name": "Test Driver", "team_id": 9001, "series": "f2", "season": 2027}],
        "source": "official-f2",
    }

    monkeypatch.setattr(f2_f3_roster, "_fetch_official_snapshot", lambda s: official_2027)

    snapshot = f2_f3_roster.get_f2_f3_roster_snapshot("f2", current_year=2027)
    assert snapshot["source"] == "official-f2"
    assert snapshot["season"] == 2027
    assert len(snapshot["teams"]) == 1
    assert len(snapshot["drivers"]) == 1
    assert "f2" in f2_f3_roster._cache

    f2_f3_roster.invalidate_roster_cache()


def test_f2_f3_cache_invalidation_and_official_recovery(monkeypatch):
    """Cache não retém fallback vencido e permite recuperação imediata da FIA."""
    from app import f2_f3_roster

    f2_f3_roster.invalidate_roster_cache()
    calls = {"count": 0}
    mode = {"state": "fail"}

    def fake_fetch(series: str):
        calls["count"] += 1
        if mode["state"] == "fail":
            raise RuntimeError("network error")
        return {
            "season": 2027,
            "teams": [{"id": 9101, "name": "Campos Racing", "series": series, "season": 2027}],
            "drivers": [{"id": 9102, "name": "Recovered Driver", "team_id": 9101, "series": series, "season": 2027}],
            "source": f"official-{series}",
        }

    monkeypatch.setattr(f2_f3_roster, "_fetch_official_snapshot", fake_fetch)

    # Em 2026, falha da FIA usa fallback canônico e cacheia por 5 minutos
    snap_2026 = f2_f3_roster.get_f2_f3_roster_snapshot("f2", current_year=2026)
    assert snap_2026["source"] == "canonical_fallback"
    assert "f2" in f2_f3_roster._cache
    assert calls["count"] == 1

    # Ao avançar para 2027, fallback antigo de 2026 em cache é ignorado e não fica retido
    snap_2027_fail = f2_f3_roster.get_f2_f3_roster_snapshot("f2", current_year=2027)
    assert snap_2027_fail["source"] == "empty"
    assert snap_2027_fail["season"] == 2027
    assert "f2" not in f2_f3_roster._cache
    assert calls["count"] == 2

    # Quando a FIA se recupera, a chamada seguinte busca imediatamente a fonte oficial
    mode["state"] = "ok"
    snap_2027_ok = f2_f3_roster.get_f2_f3_roster_snapshot("f2", current_year=2027)
    assert snap_2027_ok["source"] == "official-f2"
    assert snap_2027_ok["season"] == 2027
    assert calls["count"] == 3

    # Cache hit oficial de 1h evita nova chamada externa
    snap_cached = f2_f3_roster.get_f2_f3_roster_snapshot("f2", current_year=2027)
    assert snap_cached["source"] == "official-f2"
    assert calls["count"] == 3

    # Invalidação limpa o cache e força nova consulta
    f2_f3_roster.invalidate_roster_cache("f2")
    assert "f2" not in f2_f3_roster._cache
    f2_f3_roster.get_f2_f3_roster_snapshot("f2", current_year=2027)
    assert calls["count"] == 4

    f2_f3_roster.invalidate_roster_cache()
