import concurrent.futures
import io
from datetime import date
from unittest.mock import patch

from PIL import Image

from app.api import media
from app.extensions import db
from app.models import Circuit, Driver, Race, RaceResult, Team


def _png_bytes(color=(220, 20, 20)):
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), color).save(buf, format="PNG")
    return buf.getvalue()


class _FakeResponse:
    def __init__(self, status_code, content=b"", headers=None):
        self.status_code = status_code
        self.content = content
        self.headers = headers or {}


def _reset_media_state(tmp_path, monkeypatch):
    monkeypatch.setenv("MEDIA_CACHE_DIR", str(tmp_path))
    media._image_cache.clear()
    media._inflight_events.clear()
    media._wikimedia_last_request_ts = 0.0


def test_wikimedia_user_agent_has_identity_and_contact():
    ua = media.USER_AGENT
    assert "F1APP-MediaProxy/" in ua
    assert "https://" in ua
    assert "@" in ua


def test_media_proxy_persistent_disk_cache_avoids_second_upstream_fetch(app, tmp_path, monkeypatch):
    _reset_media_state(tmp_path, monkeypatch)
    url = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Test_2025.jpg/500px-Test_2025.jpg"
    calls = []

    def fake_get(req_url, headers=None, timeout=30):
        calls.append((req_url, headers))
        return _FakeResponse(200, _png_bytes())

    with patch("app.api.media.requests.get", side_effect=fake_get):
        with app.test_client() as client:
            r1 = client.get(f"/api/v1/media/proxy?url={url}&w=500")
            assert r1.status_code == 200
            assert r1.mimetype == "image/webp"
            assert len(calls) == 1

            # Simula restart limpando apenas cache em memoria
            media._image_cache.clear()
            r2 = client.get(f"/api/v1/media/proxy?url={url}&w=500")
            assert r2.status_code == 200
            assert r2.mimetype == "image/webp"
            assert len(calls) == 1


def test_media_proxy_singleflight_concurrency(app, tmp_path, monkeypatch):
    _reset_media_state(tmp_path, monkeypatch)
    monkeypatch.setattr(media, "WIKIMEDIA_MIN_INTERVAL_SECONDS", 0.0)
    url = "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Concurrent_2025.jpg/500px-Concurrent_2025.jpg"
    calls = []

    def fake_get(req_url, headers=None, timeout=30):
        import time as _t
        _t.sleep(0.05)
        calls.append(req_url)
        return _FakeResponse(200, _png_bytes((20, 120, 220)))

    with patch("app.api.media.requests.get", side_effect=fake_get):
        def hit():
            with app.test_client() as client:
                return client.get(f"/api/v1/media/proxy?url={url}&w=500").status_code

        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
            statuses = list(ex.map(lambda _: hit(), range(5)))

    assert statuses == [200, 200, 200, 200, 200]
    assert len(calls) == 1


def test_media_proxy_429_retries_then_succeeds(app, tmp_path, monkeypatch):
    _reset_media_state(tmp_path, monkeypatch)
    monkeypatch.setattr(media, "WIKIMEDIA_MIN_INTERVAL_SECONDS", 0.0)
    monkeypatch.setattr(media.time, "sleep", lambda _s: None)
    url = "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c3/Retry_2025.jpg/500px-Retry_2025.jpg"
    attempts = {"n": 0}

    def fake_get(req_url, headers=None, timeout=30):
        attempts["n"] += 1
        if attempts["n"] < 3:
            return _FakeResponse(429, b"rate limited", headers={"Retry-After": "0.1"})
        return _FakeResponse(200, _png_bytes((10, 200, 10)))

    with patch("app.api.media.requests.get", side_effect=fake_get):
        with app.test_client() as client:
            res = client.get(f"/api/v1/media/proxy?url={url}&w=500")
            assert res.status_code == 200
            assert res.mimetype == "image/webp"
            assert attempts["n"] == 3


def test_media_proxy_429_exhausted_does_not_redirect_to_wikimedia(app, tmp_path, monkeypatch):
    _reset_media_state(tmp_path, monkeypatch)
    monkeypatch.setattr(media, "WIKIMEDIA_MIN_INTERVAL_SECONDS", 0.0)
    monkeypatch.setattr(media.time, "sleep", lambda _s: None)
    url = "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Exhausted_2025.jpg/500px-Exhausted_2025.jpg"
    attempts = {"n": 0}

    def fake_get(req_url, headers=None, timeout=30):
        attempts["n"] += 1
        return _FakeResponse(429, b"too many requests", headers={"Retry-After": "1"})

    with patch("app.api.media.requests.get", side_effect=fake_get):
        with app.test_client() as client:
            res = client.get(f"/api/v1/media/proxy?url={url}&w=500")
            assert res.status_code == 429
            assert attempts["n"] == media.MAX_RETRIES_429 + 1


def _get_or_create_team(team_id, name, series):
    existing = Team.query.filter_by(name=name, series=series).first()
    if existing:
        return existing
    t = Team(id=team_id, name=name, series=series)
    db.session.add(t)
    db.session.flush()
    return t


def _get_or_create_driver(driver_id, first_name, last_name, code, series, team_id):
    existing = Driver.query.filter_by(first_name=first_name, last_name=last_name, series=series).first()
    if existing:
        existing.team_id = team_id
        existing.code = code
        db.session.flush()
        return existing
    d = Driver(id=driver_id, first_name=first_name, last_name=last_name, code=code, series=series, team_id=team_id)
    db.session.add(d)
    db.session.flush()
    return d


def test_endpoints_pass_driver_teams_for_2025_lawson_tsunoda_and_f2_isolation(app):
    with app.app_context():
        rb = _get_or_create_team(9601, "Racing Bulls", "f1")
        rbr = _get_or_create_team(9602, "Red Bull Racing", "f1")
        f2_team = _get_or_create_team(9603, "Campos Racing", "f2")

        lawson = _get_or_create_driver(9701, "Liam", "Lawson", "LAW", "f1", rbr.id)
        tsunoda = _get_or_create_driver(9702, "Yuki", "Tsunoda", "TSU", "f1", rb.id)
        tsunoda_f2 = _get_or_create_driver(9703, "Yuki", "Tsunoda", "TSU", "f2", f2_team.id)

        circuit = db.session.get(Circuit, 9801) or Circuit(id=9801, name="Suzuka Circuit Test", country="Japan")
        db.session.add(circuit)
        db.session.flush()

        # Round 1: Lawson na Red Bull Racing, Tsunoda na Racing Bulls
        # Round 3: Lawson na Racing Bulls, Tsunoda na Red Bull Racing
        def _get_or_create_race(race_id, season, rnd, name, series, dt):
            existing = Race.query.filter_by(season=season, round=rnd, series=series).first()
            if existing:
                return existing
            race = Race(id=race_id, season=season, round=rnd, name=name, circuit_id=circuit.id, series=series, date=dt)
            db.session.add(race)
            db.session.flush()
            return race

        r1 = _get_or_create_race(9901, 2025, 1, "Australian GP", "f1", date(2025, 3, 16))
        r3 = _get_or_create_race(9902, 2025, 3, "Japanese GP", "f1", date(2025, 4, 6))
        r_f2 = _get_or_create_race(9903, 2025, 1, "F2 Round 1", "f2", date(2025, 3, 16))

        RaceResult.query.filter(
            RaceResult.driver_id.in_([lawson.id, tsunoda.id, tsunoda_f2.id]),
            RaceResult.race_id.in_([r1.id, r3.id, r_f2.id]),
        ).delete(synchronize_session=False)
        db.session.flush()

        db.session.add_all([
            RaceResult(race_id=r1.id, driver_id=lawson.id, team_id=rbr.id, position=15, points=0),
            RaceResult(race_id=r1.id, driver_id=tsunoda.id, team_id=rb.id, position=12, points=0),
            RaceResult(race_id=r3.id, driver_id=lawson.id, team_id=rb.id, position=10, points=1),
            RaceResult(race_id=r3.id, driver_id=tsunoda.id, team_id=rbr.id, position=9, points=2),
            RaceResult(race_id=r_f2.id, driver_id=tsunoda_f2.id, team_id=f2_team.id, position=1, points=25),
        ])
        db.session.commit()

        with app.test_client() as client:
            drv_res = client.get("/api/v1/drivers?season=2025&series=f1&per_page=50")
            assert drv_res.status_code == 200
            by_id = {d["id"]: d for d in drv_res.get_json()["data"]}
            assert by_id[lawson.id]["team_name"] == "Racing Bulls"
            assert "Liam_Lawson_2025" in (by_id[lawson.id]["headshot_url"] or "")
            assert by_id[tsunoda.id]["team_name"] == "Red Bull Racing"
            assert "Yuki_Tsunoda_2025" in (by_id[tsunoda.id]["headshot_url"] or "")

            st_res = client.get("/api/v1/standings/drivers?season=2025&series=f1")
            assert st_res.status_code == 200
            st_by_id = {d["driver_id"]: d for d in st_res.get_json()["data"]}
            assert "Liam_Lawson_2025" in (st_by_id[lawson.id]["headshot_url"] or "")
            assert "Yuki_Tsunoda_2025" in (st_by_id[tsunoda.id]["headshot_url"] or "")

            stats_res = client.get(f"/api/v1/drivers/{lawson.id}/stats?season=2025")
            assert stats_res.status_code == 200
            assert "Liam_Lawson_2025" in (stats_res.get_json()["driver"]["headshot_url"] or "")

            # Isolamento F2: nunca herda retrato F1 de 2025
            f2_stats_res = client.get(f"/api/v1/drivers/{tsunoda_f2.id}/stats?season=2025")
            assert f2_stats_res.status_code == 200
            assert f2_stats_res.get_json()["driver"]["headshot_url"] is None
