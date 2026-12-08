from datetime import date, datetime, timedelta, timezone
import threading
import time
from unittest.mock import patch

import pytest

from app import cache as cache_mod
from app import f1site, openf1, schedule
from app.api import races as races_api


@pytest.fixture(autouse=True)
def clean_next_race_state(monkeypatch, tmp_path):
    cache_mod.clear()
    schedule.reset_for_tests()
    monkeypatch.setenv("F1_SCHEDULE_CACHE_DIR", str(tmp_path))
    with races_api._next_race_sf_lock:
        races_api._next_race_inflight.clear()
    with races_api._next_race_bg_lock:
        races_api._next_race_bg_active.clear()
    yield
    cache_mod.clear()
    schedule.reset_for_tests()
    with races_api._next_race_sf_lock:
        races_api._next_race_inflight.clear()
    with races_api._next_race_bg_lock:
        races_api._next_race_bg_active.clear()


def _future_fixture(days=10, round_num=7, name="Testland Grand Prix"):
    future = date.today() + timedelta(days=days)
    iso = f"{future.isoformat()}T14:00:00+00:00"
    end_iso = f"{future.isoformat()}T16:00:00+00:00"
    entry = {
        "slug": "testland",
        "country": "Testland",
        "round": round_num,
        "weekend_start": future,
        "weekend_end": future,
    }
    meetings = [{"meeting_key": 999, "meeting_name": name}]
    sessions = [
        {
            "session_key": 5001,
            "meeting_key": 999,
            "date_start": iso,
            "date_end": end_iso,
            "session_name": "Race",
            "session_type": "Race",
            "country_name": "Testland",
            "location": "Testville",
            "circuit_short_name": "Testring",
        }
    ]
    return entry, meetings, sessions, iso


def test_1_cache_quente_preservado_e_rapido(client, monkeypatch):
    payload = {
        "source": "formula1.com+openf1",
        "round": 1,
        "name": "Bahrain Grand Prix",
        "country": "Bahrain",
        "location": "Sakhir",
        "circuit": "Sakhir",
        "weekend_start": "2027-03-11",
        "weekend_end": "2027-03-13",
        "race_start": "2027-03-13T15:00:00+00:00",
        "sessions": [],
        "schedule": {"status": "fresh", "stale": False},
    }
    cache_mod.set("next-race:f1", payload, 300)

    def fail_if_called(*args, **kwargs):
        raise AssertionError("Nao deve consultar fonte externa em cache quente")

    monkeypatch.setattr(f1site, "upcoming_rounds", fail_if_called)
    monkeypatch.setattr(openf1, "get", fail_if_called)

    t0 = time.perf_counter()
    res = client.get("/api/v1/next-race")
    elapsed_ms = (time.perf_counter() - t0) * 1000
    assert res.status_code == 200
    assert res.get_json() == payload
    assert elapsed_ms < 50


def test_2_cache_frio_atualiza_e_armazena(client, monkeypatch):
    entry, meetings, sessions, iso = _future_fixture()
    monkeypatch.setattr(f1site, "upcoming_rounds", lambda ref=None, timeout=None: [entry])
    monkeypatch.setattr(
        openf1,
        "get",
        lambda path, **params: meetings if path == "meetings" else sessions,
    )

    res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    body = res.get_json()
    assert body["source"] == "formula1.com+openf1"
    assert body["race_start"] == iso
    assert cache_mod.get("next-race:f1") is not None
    assert cache_mod.get("next-race:f1:stale") is not None


def test_3_concorrencia_singleflight_apenas_uma_atualizacao(app, monkeypatch):
    entry, meetings, sessions, _ = _future_fixture()
    call_count = 0
    count_lock = threading.Lock()
    started = threading.Event()
    release = threading.Event()

    def slow_upcoming(ref=None, timeout=None):
        nonlocal call_count
        with count_lock:
            call_count += 1
        started.set()
        release.wait(timeout=2.0)
        return [entry]

    monkeypatch.setattr(f1site, "upcoming_rounds", slow_upcoming)
    monkeypatch.setattr(
        openf1,
        "get",
        lambda path, **params: meetings if path == "meetings" else sessions,
    )

    results = []
    errors = []

    def worker():
        try:
            with app.test_client() as c:
                r = c.get("/api/v1/next-race")
                results.append((r.status_code, r.get_json()["name"]))
        except Exception as exc:  # pragma: no cover
            errors.append(exc)

    threads = [threading.Thread(target=worker) for _ in range(5)]
    for t in threads:
        t.start()
    assert started.wait(timeout=1.5)
    time.sleep(0.05)
    release.set()
    for t in threads:
        t.join(timeout=3.0)

    assert not errors
    assert len(results) == 5
    assert all(status == 200 and name == "Testland Grand Prix" for status, name in results)
    assert call_count == 1


def test_4_falha_formula1_com_fallback_openf1(client, monkeypatch):
    _, meetings, sessions, iso = _future_fixture()

    def f1_down(ref=None, timeout=None):
        raise f1site.F1SiteError("timeout formula1.com")

    monkeypatch.setattr(f1site, "upcoming_rounds", f1_down)
    monkeypatch.setattr(
        openf1,
        "get",
        lambda path, **params: meetings if path == "meetings" else sessions,
    )

    res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    body = res.get_json()
    assert body["source"] == "openf1"
    assert body["race_start"] == iso


def test_5_falha_openf1_fallback_formula1(client, monkeypatch):
    entry, _, _, _ = _future_fixture()
    monkeypatch.setattr(f1site, "upcoming_rounds", lambda ref=None, timeout=None: [entry])

    def openf1_down(path, **params):
        raise openf1.OpenF1Error("503 openf1")

    monkeypatch.setattr(openf1, "get", openf1_down)

    res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    body = res.get_json()
    assert body["source"] == "formula1.com"
    assert body["race_start"] is None


def test_6_ausencia_de_snapshot_erro_controlado_sem_dados_inventados(client, monkeypatch):
    monkeypatch.setattr(schedule, "_load_seed", lambda year: None)

    def f1_down(ref=None, timeout=None):
        raise f1site.F1SiteError("formula1 indisponivel")

    def openf1_down(path, **params):
        raise openf1.OpenF1Error("openf1 indisponivel")

    monkeypatch.setattr(f1site, "upcoming_rounds", f1_down)
    monkeypatch.setattr(openf1, "get", openf1_down)

    res = client.get("/api/v1/next-race")
    assert res.status_code == 503
    body = res.get_json()
    assert "error" in body
    assert "name" not in body


def test_7_excecao_durante_atualizacao_libera_singleflight(client, monkeypatch):
    monkeypatch.setattr(schedule, "_load_seed", lambda year: None)

    def boom(ref=None, timeout=None):
        raise f1site.F1SiteError("falha transitoria")

    def openf1_boom(path, **params):
        raise openf1.OpenF1Error("falha transitoria")

    monkeypatch.setattr(f1site, "upcoming_rounds", boom)
    monkeypatch.setattr(openf1, "get", openf1_boom)

    res1 = client.get("/api/v1/next-race")
    assert res1.status_code == 503
    assert "next-race:f1" not in races_api._next_race_inflight

    entry, meetings, sessions, _ = _future_fixture(name="Recovered GP")
    monkeypatch.setattr(f1site, "upcoming_rounds", lambda ref=None, timeout=None: [entry])
    monkeypatch.setattr(
        openf1,
        "get",
        lambda path, **params: meetings if path == "meetings" else sessions,
    )

    res2 = client.get("/api/v1/next-race")
    assert res2.status_code == 200
    assert res2.get_json()["name"] == "Recovered GP"


def test_8_expiracao_retorna_stale_imediato_e_atualiza_em_background(client, monkeypatch):
    stale_payload = {
        "source": "formula1.com+openf1",
        "round": 6,
        "name": "Stale Grand Prix",
        "country": "Testland",
        "location": "Testville",
        "circuit": "Testring",
        "weekend_start": "2027-04-01",
        "weekend_end": "2027-04-03",
        "race_start": "2027-04-03T14:00:00+00:00",
        "sessions": [],
        "schedule": {"status": "fresh", "stale": False},
    }
    cache_mod.set("next-race:f1:stale", stale_payload, 3600)

    entry, meetings, sessions, _ = _future_fixture(name="Refreshed Grand Prix")
    bg_done = threading.Event()

    def refreshed_upcoming(ref=None, timeout=None):
        time.sleep(0.05)
        bg_done.set()
        return [entry]

    monkeypatch.setattr(f1site, "upcoming_rounds", refreshed_upcoming)
    monkeypatch.setattr(
        openf1,
        "get",
        lambda path, **params: meetings if path == "meetings" else sessions,
    )

    t0 = time.perf_counter()
    res = client.get("/api/v1/next-race")
    elapsed_ms = (time.perf_counter() - t0) * 1000
    assert res.status_code == 200
    body = res.get_json()
    assert body["name"] == "Stale Grand Prix"
    assert body["stale"] is True
    assert elapsed_ms < 40

    assert bg_done.wait(timeout=2.0)
    time.sleep(0.05)
    fresh = client.get("/api/v1/next-race").get_json()
    assert fresh["name"] == "Refreshed Grand Prix"
    assert fresh.get("stale") is not True


def test_9_compatibilidade_contrato_json_e_orcamento_isolado(client, monkeypatch, tmp_path):
    assert openf1._request_budget.get() == (None, None, None)

    entry, meetings, sessions, _ = _future_fixture()
    observed_budgets = []

    def inspect_openf1(path, **params):
        observed_budgets.append(openf1._request_budget.get())
        return meetings if path == "meetings" else sessions

    monkeypatch.setattr(f1site, "upcoming_rounds", lambda ref=None, timeout=None: [entry])
    monkeypatch.setattr(openf1, "get", inspect_openf1)

    t1_before = time.monotonic()
    res = client.get("/api/v1/next-race")
    t1_after = time.monotonic()

    assert res.status_code == 200
    body = res.get_json()
    for field in (
        "source",
        "round",
        "name",
        "country",
        "location",
        "circuit",
        "weekend_start",
        "weekend_end",
        "race_start",
        "sessions",
        "schedule",
    ):
        assert field in body

    assert observed_budgets
    assert all(len(b) == 3 for b in observed_budgets)
    assert all(
        b[0] == races_api.NEXT_RACE_OPENF1_TIMEOUT
        and b[1] == races_api.NEXT_RACE_OPENF1_RETRIES
        and isinstance(b[2], float)
        and (t1_before + races_api.NEXT_RACE_TOTAL_BUDGET_SECONDS)
        <= b[2]
        <= (t1_after + races_api.NEXT_RACE_TOTAL_BUDGET_SECONDS)
        for b in observed_budgets
    )
    deadlines_call_1 = {b[2] for b in observed_budgets}
    assert len(deadlines_call_1) == 1
    assert openf1._request_budget.get() == (None, None, None)

    # Segunda chamada limpa garante ausencia de contaminacao de deadline entre requisicoes
    cache_mod.clear()
    schedule.reset_for_tests()
    monkeypatch.setenv("F1_SCHEDULE_CACHE_DIR", str(tmp_path / "call2"))
    observed_budgets.clear()
    time.sleep(0.01)
    t2_before = time.monotonic()
    res2 = client.get("/api/v1/next-race")
    t2_after = time.monotonic()

    assert res2.status_code == 200
    assert observed_budgets
    assert all(
        len(b) == 3
        and b[0] == races_api.NEXT_RACE_OPENF1_TIMEOUT
        and b[1] == races_api.NEXT_RACE_OPENF1_RETRIES
        and isinstance(b[2], float)
        and (t2_before + races_api.NEXT_RACE_TOTAL_BUDGET_SECONDS)
        <= b[2]
        <= (t2_after + races_api.NEXT_RACE_TOTAL_BUDGET_SECONDS)
        for b in observed_budgets
    )
    deadlines_call_2 = {b[2] for b in observed_budgets}
    assert len(deadlines_call_2) == 1
    assert next(iter(deadlines_call_2)) > next(iter(deadlines_call_1))

    assert openf1.TIMEOUT_SECONDS == 30
    assert openf1.MAX_RETRIES == 5
    assert f1site.TIMEOUT_SECONDS == 25
    assert openf1._request_budget.get() == (None, None, None)


class _TimeoutEvent:
    """Evento deterministico para simular wait() retornando False sem sleep."""

    def __init__(self, on_wait=None):
        self._on_wait = on_wait
        self.set_called = False

    def wait(self, timeout=None):
        if self._on_wait is not None:
            self._on_wait()
        return False

    def set(self):
        self.set_called = True


def test_10_follower_timeout_recupera_cache_valido(client):
    valid_payload = {
        "source": "formula1.com+openf1",
        "round": 8,
        "name": "Leader Finished GP",
        "country": "Testland",
        "location": "Testville",
        "circuit": "Testring",
        "weekend_start": "2027-05-01",
        "weekend_end": "2027-05-03",
        "race_start": "2027-05-03T14:00:00+00:00",
        "sessions": [],
        "schedule": {"status": "fresh", "stale": False},
    }
    wrong_series_payload = {**valid_payload, "name": "Wrong F2 GP"}
    cache_mod.set("next-race:f2", wrong_series_payload, 300)

    ev = _TimeoutEvent(on_wait=lambda: cache_mod.set("next-race:f1", valid_payload, 300))
    with races_api._next_race_sf_lock:
        races_api._next_race_inflight["next-race:f1"] = {
            "event": ev,
            "result": None,
            "error": None,
        }

    res = client.get("/api/v1/next-race?series=f1")
    assert res.status_code == 200
    assert res.get_json()["name"] == "Leader Finished GP"


def test_11_follower_timeout_cache_vazio_retorna_503(client):
    ev = _TimeoutEvent()
    with races_api._next_race_sf_lock:
        races_api._next_race_inflight["next-race:f1"] = {
            "event": ev,
            "result": None,
            "error": None,
        }

    res = client.get("/api/v1/next-race?series=f1")
    assert res.status_code == 503
    assert "error" in res.get_json()


@pytest.mark.parametrize("invalid_payload", [{}, {"foo": "bar"}, {"source": "openf1"}])
def test_12_follower_timeout_payload_invalido_retorna_503(client, invalid_payload):
    ev = _TimeoutEvent(on_wait=lambda: cache_mod.set("next-race:f1", invalid_payload, 300))
    with races_api._next_race_sf_lock:
        races_api._next_race_inflight["next-race:f1"] = {
            "event": ev,
            "result": None,
            "error": None,
        }

    res = client.get("/api/v1/next-race?series=f1")
    assert res.status_code == 503
    assert "error" in res.get_json()


def _freeze_races_now(now_dt: datetime):
    real_datetime = datetime
    return patch(
        "app.api.races.datetime",
        side_effect=real_datetime,
        **{
            "now.return_value": now_dt,
            "fromisoformat.side_effect": real_datetime.fromisoformat,
        },
    )


def _stale_sample(**overrides):
    base = {
        "source": "formula1.com+openf1",
        "round": 10,
        "name": "Sample Grand Prix",
        "country": "Testland",
        "location": "Testville",
        "circuit": "Testring",
        "weekend_start": "2026-07-17",
        "weekend_end": "2026-07-19",
        "race_start": "2026-07-19T13:00:00+00:00",
        "sessions": [
            {
                "key": 9001,
                "name": "Race",
                "type": "Race",
                "date_start": "2026-07-19T13:00:00+00:00",
                "date_end": "2026-07-19T15:00:00+00:00",
                "state": "scheduled",
                "time_status": "confirmed",
                "is_time_confirmed": True,
            }
        ],
        "schedule": {"status": "fresh", "stale": False},
    }
    base.update(overrides)
    return base


def test_13_stale_corrida_futura_permitido(client, monkeypatch):
    now_dt = datetime(2026, 7, 15, 12, 0, tzinfo=timezone.utc)
    stale_payload = _stale_sample()
    cache_mod.set("next-race:f1:stale", stale_payload, races_api.NEXT_RACE_STALE_TTL)
    monkeypatch.setattr(races_api, "_trigger_background_next_race_refresh", lambda *a, **k: None)

    with _freeze_races_now(now_dt):
        res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    body = res.get_json()
    assert body["stale"] is True
    assert body["name"] == "Sample Grand Prix"
    assert body["weekend_end"] == "2026-07-19"


def test_14_stale_corrida_em_andamento_permitido(client, monkeypatch):
    # Meio da corrida (entre 13:00Z e 15:00Z)
    now_dt = datetime(2026, 7, 19, 14, 0, tzinfo=timezone.utc)
    stale_payload = _stale_sample()
    cache_mod.set("next-race:f1:stale", stale_payload, races_api.NEXT_RACE_STALE_TTL)
    monkeypatch.setattr(races_api, "_trigger_background_next_race_refresh", lambda *a, **k: None)

    with _freeze_races_now(now_dt):
        res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    assert res.get_json()["stale"] is True


def test_15_stale_fim_de_semana_encerrado_rejeitado(client, monkeypatch):
    # Corrida ja encerrada (apos 15:00Z) -> stale rejeitado, cai no singleflight
    now_dt = datetime(2026, 7, 20, 10, 0, tzinfo=timezone.utc)
    stale_payload = _stale_sample(name="Ended Grand Prix")
    cache_mod.set("next-race:f1:stale", stale_payload, races_api.NEXT_RACE_STALE_TTL)

    fresh_payload = _stale_sample(
        round=11,
        name="Next Upcoming GP",
        weekend_start="2026-07-24",
        weekend_end="2026-07-26",
        race_start="2026-07-26T13:00:00+00:00",
        sessions=[],
    )
    monkeypatch.setattr(races_api, "_compute_next_race_payload", lambda series: fresh_payload)

    with _freeze_races_now(now_dt):
        res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    body = res.get_json()
    assert body["name"] == "Next Upcoming GP"
    assert body.get("stale") is not True


def test_16_stale_weekend_end_ausente_rejeitado(client, monkeypatch):
    now_dt = datetime(2026, 7, 15, 12, 0, tzinfo=timezone.utc)
    stale_payload = _stale_sample()
    del stale_payload["weekend_end"]
    cache_mod.set("next-race:f1:stale", stale_payload, races_api.NEXT_RACE_STALE_TTL)

    monkeypatch.setattr(
        races_api,
        "_compute_next_race_payload",
        lambda series: _stale_sample(name="Fresh Fallback GP"),
    )

    with _freeze_races_now(now_dt):
        res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    assert res.get_json()["name"] == "Fresh Fallback GP"


@pytest.mark.parametrize(
    "bad_fields",
    [
        {"weekend_end": "data-invalida"},
        {"weekend_end": "2026-07-19T15:00:00"},  # naive sem timezone
        {"sessions": [{"date_start": "2026-07-19T13:00:00", "date_end": "2026-07-19T15:00:00"}]},  # naive
        {"sessions": [{"date_start": "invalido", "date_end": "invalido"}]},
    ],
)
def test_17_stale_data_invalida_ou_naive_rejeitada(client, monkeypatch, bad_fields):
    now_dt = datetime(2026, 7, 15, 12, 0, tzinfo=timezone.utc)
    stale_payload = _stale_sample(**bad_fields)
    cache_mod.set("next-race:f1:stale", stale_payload, races_api.NEXT_RACE_STALE_TTL)

    monkeypatch.setattr(
        races_api,
        "_compute_next_race_payload",
        lambda series: _stale_sample(name="Fresh Safe GP"),
    )

    with _freeze_races_now(now_dt):
        res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    assert res.get_json()["name"] == "Fresh Safe GP"


def test_18_stale_timezone_explicito_e_virada_utc_local(client, monkeypatch):
    # GP de Las Vegas: weekend_end local 2026-11-22 (PST UTC-8), corrida termina 2026-11-23T06:00:00+00:00
    # Em UTC ja virou o dia (2026-11-23T04:30:00+00:00), mas corrida ainda esta em andamento!
    now_utc = datetime(2026, 11, 23, 4, 30, tzinfo=timezone.utc)
    vegas = _stale_sample(
        name="Las Vegas Grand Prix",
        weekend_start="2026-11-20",
        weekend_end="2026-11-22",
        race_start="2026-11-22T20:00:00-08:00",
        sessions=[
            {
                "key": 11420,
                "name": "Race",
                "type": "Race",
                "date_start": "2026-11-22T20:00:00-08:00",
                "date_end": "2026-11-22T22:00:00-08:00",
            }
        ],
    )
    cache_mod.set("next-race:f1:stale", vegas, races_api.NEXT_RACE_STALE_TTL)
    monkeypatch.setattr(races_api, "_trigger_background_next_race_refresh", lambda *a, **k: None)

    with _freeze_races_now(now_utc):
        res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    body = res.get_json()
    assert body["stale"] is True
    assert body["name"] == "Las Vegas Grand Prix"

    # Tambem sem sessions (source formula1.com): na virada UTC 03:00Z nao rejeita dia 22 local
    vegas_site_only = _stale_sample(
        source="formula1.com",
        name="Las Vegas Grand Prix",
        weekend_start="2026-11-20",
        weekend_end="2026-11-22",
        race_start=None,
        sessions=None,
    )
    cache_mod.set("next-race:f1:stale", vegas_site_only, races_api.NEXT_RACE_STALE_TTL)
    with _freeze_races_now(now_utc):
        res_site = client.get("/api/v1/next-race")
    assert res_site.status_code == 200
    assert res_site.get_json()["stale"] is True


def test_19_stale_snapshot_invalido_ttl_7_dias_e_contrato_json(client, monkeypatch):
    assert races_api.NEXT_RACE_STALE_TTL == 7 * 24 * 3600
    now_dt = datetime(2026, 7, 15, 12, 0, tzinfo=timezone.utc)

    cache_mod.set("next-race:f1:stale", {"incompleto": True}, races_api.NEXT_RACE_STALE_TTL)
    fresh = _stale_sample(name="Contract Valid GP")
    monkeypatch.setattr(races_api, "_compute_next_race_payload", lambda series: fresh)

    with _freeze_races_now(now_dt):
        res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    body = res.get_json()
    assert body["name"] == "Contract Valid GP"
    for field in (
        "source",
        "round",
        "name",
        "country",
        "location",
        "circuit",
        "weekend_start",
        "weekend_end",
        "race_start",
        "sessions",
        "schedule",
    ):
        assert field in body


def test_20_vercel_nao_inicia_thread_daemon_e_executa_refresh_sincrono(client, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    now_dt = datetime(2026, 7, 15, 12, 0, tzinfo=timezone.utc)
    stale_payload = _stale_sample(name="Stale GP")
    cache_mod.set("next-race:f1:stale", stale_payload, races_api.NEXT_RACE_STALE_TTL)

    fresh_payload = _stale_sample(name="Sync Refreshed GP")

    def fail_if_bg_thread(*args, **kwargs):
        raise AssertionError("Vercel nao deve iniciar thread daemon de refresh")

    monkeypatch.setattr(races_api, "_trigger_background_next_race_refresh", fail_if_bg_thread)
    monkeypatch.setattr(races_api, "_compute_next_race_payload", lambda series: fresh_payload)

    with _freeze_races_now(now_dt):
        res = client.get("/api/v1/next-race")
    assert res.status_code == 200
    body = res.get_json()
    assert body["name"] == "Sync Refreshed GP"
    assert body.get("stale") is not True
    assert cache_mod.get("next-race:f1")["name"] == "Sync Refreshed GP"


def test_21_vercel_falha_refresh_retorna_stale_valido_e_rejeita_encerrado(client, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    now_dt = datetime(2026, 7, 15, 12, 0, tzinfo=timezone.utc)

    def fail_compute(series):
        raise races_api.ApiError("Fontes indisponiveis", status_code=503)

    monkeypatch.setattr(races_api, "_compute_next_race_payload", fail_compute)

    # Caso A: stale futuro valido -> retorna 200 com stale: True
    cache_mod.set("next-race:f1:stale", _stale_sample(name="Valid Stale GP"), races_api.NEXT_RACE_STALE_TTL)
    with _freeze_races_now(now_dt):
        res_ok = client.get("/api/v1/next-race")
    assert res_ok.status_code == 200
    assert res_ok.get_json()["name"] == "Valid Stale GP"
    assert res_ok.get_json()["stale"] is True

    # Caso B: stale encerrado (passado) -> nao retorna stale; preserva erro 503
    cache_mod.clear()
    ended_stale = _stale_sample(
        name="Ended Stale GP",
        weekend_start="2026-07-03",
        weekend_end="2026-07-05",
        race_start="2026-07-05T13:00:00+00:00",
        sessions=[
            {
                "key": 9001,
                "name": "Race",
                "type": "Race",
                "date_start": "2026-07-05T13:00:00+00:00",
                "date_end": "2026-07-05T15:00:00+00:00",
            }
        ],
    )
    cache_mod.set("next-race:f1:stale", ended_stale, races_api.NEXT_RACE_STALE_TTL)
    with _freeze_races_now(now_dt):
        res_err = client.get("/api/v1/next-race")
    assert res_err.status_code == 503
    assert "error" in res_err.get_json()


def test_22_deadline_global_impede_novas_chamadas_e_preserva_stale_vercel(client, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setattr(schedule, "_load_seed", lambda year: None)
    now_dt = datetime(2026, 7, 15, 12, 0, tzinfo=timezone.utc)
    cache_mod.set("next-race:f1:stale", _stale_sample(name="Budget Stale GP"), races_api.NEXT_RACE_STALE_TTL)

    openf1_calls = 0

    def counting_openf1(path, **params):
        nonlocal openf1_calls
        openf1_calls += 1
        return []

    # Simula tempo monotonic: t=100.0 no inicio, t=107.0 (> 6.0s budget) apos f1site
    ticks = iter([100.0, 100.0, 107.0, 107.0, 107.0, 107.0])
    monkeypatch.setattr(races_api.time, "monotonic", lambda: next(ticks, 107.0))
    monkeypatch.setattr(f1site, "upcoming_rounds", lambda ref=None, timeout=None: (_ for _ in ()).throw(f1site.F1SiteError("slow")))
    monkeypatch.setattr(openf1, "get", counting_openf1)

    with _freeze_races_now(now_dt):
        res = client.get("/api/v1/next-race")

    assert openf1_calls == 0
    assert res.status_code == 200
    body = res.get_json()
    assert body["name"] == "Budget Stale GP"
    assert body["stale"] is True
