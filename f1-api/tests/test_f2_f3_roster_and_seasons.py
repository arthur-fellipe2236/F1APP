import urllib.error

from app import f2_f3_roster
from app.mock_data import (
    F2_2026_DRIVERS,
    F2_2026_TEAMS,
    F3_2026_DRIVERS,
    F3_2026_TEAMS,
)
from app.scraper import get_driver_meta


def _sample_teams_html(year: int, series: str, team_name: str, team_slug: str, driver_slug: str, driver_short: str, car_no: int, driver_ref: str) -> str:
    team_folder = team_slug.replace("-", "")
    return f"""
    <html>
      <head><title>{year} Teams</title></head>
      <body>
        <div>
          <a href="/en/teams/{team_slug}"><span>{team_name}</span></a>
          <div class="IQ8IlW_drivers">
            <a href="/en/drivers/{driver_slug}">
              <span class="j0Um5a_number"><p>{car_no}</p></span>
              <span class="iX-y9W_driveravatar"><img src="https://res.cloudinary.com/prod-f2f3/c_lfill,w_40/q_auto/v1770000000/common/{series}/{year}/{team_folder}/{driver_ref}/{year}{team_folder}{driver_ref}right.webp" alt=""/></span>
              <span class="j0Um5a_name">{driver_short}</span>
            </a>
          </div>
        </div>
      </body>
    </html>
    """


def _sample_standings_html(first: str, last: str, tla: str, ref: str) -> str:
    return (
        '{"standings":[{"driverFirstName":"' + first + '","driverLastName":"' + last +
        '","driverTLA":"' + tla + '","driverReference":"' + ref +
        '","championshipPoints":10,"points":[[10,0]]}],"category":"Driver"}'
    )


def test_f2_f3_dynamic_season_2026_to_2027_and_cache(client, monkeypatch):
    f2_f3_roster.invalidate_roster_cache()
    calls = []

    def fake_fetch_2026(url: str, timeout: float = 8.0) -> str:
        calls.append(url)
        if url.endswith("/Teams-and-Drivers"):
            return _sample_teams_html(
                2026, "f2", "Invicta Racing", "invicta-racing",
                "freddie-slater", "F. Slater", 1, "fresla01",
            )
        return _sample_standings_html("Freddie", "Slater", "SLA", "FRESLA01")

    monkeypatch.setattr(f2_f3_roster, "_fetch_html", fake_fetch_2026)

    # 2026 active
    r_seasons = client.get("/api/v1/seasons?series=f2")
    assert r_seasons.status_code == 200
    assert r_seasons.get_json()["data"] == [2026]

    r_drivers = client.get("/api/v1/drivers?series=f2&season=2026&per_page=50")
    assert r_drivers.status_code == 200
    d_body = r_drivers.get_json()
    assert len(d_body["data"]) == 1
    assert d_body["data"][0]["name"] == "Freddie Slater"
    assert d_body["data"][0]["team_name"] == "Invicta Racing"
    assert d_body["data"][0]["season"] == 2026

    r_teams = client.get("/api/v1/teams?series=f2&season=2026&per_page=50")
    assert r_teams.status_code == 200
    assert len(r_teams.get_json()["data"]) == 1
    assert r_teams.get_json()["data"][0]["name"] == "Invicta Racing"

    # Cache hit: calling again should not hit _fetch_html
    calls_before = len(calls)
    assert client.get("/api/v1/drivers?series=f2&season=2026").status_code == 200
    assert len(calls) == calls_before

    # Transition to 2027 (simulate new official season)
    f2_f3_roster.invalidate_roster_cache("f2")

    def fake_fetch_2027(url: str, timeout: float = 8.0) -> str:
        if url.endswith("/Teams-and-Drivers"):
            return _sample_teams_html(
                2027, "f2", "Campos Racing", "campos-racing",
                "ernesto-rivera", "E. Rivera", 5, "ernriv01",
            )
        return _sample_standings_html("Ernesto", "Rivera", "RIV", "ERNRIV01")

    monkeypatch.setattr(f2_f3_roster, "_fetch_html", fake_fetch_2027)

    r_seasons_2027 = client.get("/api/v1/seasons?series=f2")
    assert r_seasons_2027.status_code == 200
    assert r_seasons_2027.get_json()["data"] == [2027]

    r_drivers_2027 = client.get("/api/v1/drivers?series=f2&season=2027")
    assert r_drivers_2027.status_code == 200
    assert r_drivers_2027.get_json()["data"][0]["name"] == "Ernesto Rivera"

    # Old season 2026 must return empty (no historical F2/F3 DB)
    r_drivers_old = client.get("/api/v1/drivers?series=f2&season=2026")
    assert r_drivers_old.status_code == 200
    assert r_drivers_old.get_json()["data"] == []

    r_teams_old = client.get("/api/v1/teams?series=f2&season=2026")
    assert r_teams_old.status_code == 200
    assert r_teams_old.get_json()["data"] == []


def test_f2_f3_fallback_when_official_source_unavailable(client, monkeypatch):
    f2_f3_roster.invalidate_roster_cache()

    def fake_fail(url: str, timeout: float = 8.0) -> str:
        raise urllib.error.URLError("network down")

    monkeypatch.setattr(f2_f3_roster, "_fetch_html", fake_fail)

    r_seasons = client.get("/api/v1/seasons?series=f3")
    assert r_seasons.status_code == 200
    assert r_seasons.get_json()["data"] == [2026]

    r_drivers = client.get("/api/v1/drivers?series=f3&season=2026&per_page=50")
    assert r_drivers.status_code == 200
    data = r_drivers.get_json()["data"]
    assert len(data) == len(F3_2026_DRIVERS)

    r_teams = client.get("/api/v1/teams?series=f3&season=2026&per_page=50")
    assert r_teams.status_code == 200
    assert len(r_teams.get_json()["data"]) == len(F3_2026_TEAMS)


def test_f2_f3_data_correspondence_and_no_scraper_collisions():
    f2_team_names = {t["name"] for t in F2_2026_TEAMS}
    f3_team_names = {t["name"] for t in F3_2026_TEAMS}

    # F2: 11 teams x 2 = 22 drivers, no Hiyu Yamakoshi duplicate
    assert len(F2_2026_DRIVERS) == 22
    assert all(d["team_name"] in f2_team_names for d in F2_2026_DRIVERS)
    assert not any(
        d["first_name"] == "Hiyu" and d["last_name"] == "Yamakoshi"
        for d in F2_2026_DRIVERS
    )

    # F3: no mismatched Cloudinary team folders in headshot_url
    for d in F3_2026_DRIVERS:
        assert d["team_name"] in f3_team_names
        url = d.get("headshot_url")
        if url and "res.cloudinary.com" in url:
            team_slug = d["team_name"].lower().replace(" ", "").replace("-", "")[:6]
            assert team_slug in url.lower(), (
                f"Headshot URL mismatch for {d['first_name']} {d['last_name']}: {url}"
            )

    # Pending confirmation entries preserved as pending
    pending = [d for d in F3_2026_DRIVERS if d.get("roster_status") == "pending_confirmation"]
    assert len(pending) == 5

    # No cross-series collision in scraper DRIVER_DATA_BY_SERIES
    assert get_driver_meta("f2", "Roman Bilinski")["team"] == "DAMS Lucas Oil"
    assert get_driver_meta("f3", "Roman Bilinski")["team"] == "Rodin Motorsport"
    assert get_driver_meta("f2", "Cian Shields")["team"] == "AIX Racing"
    assert get_driver_meta("f3", "Cian Shields")["team"] == "Jenzer Motorsport"


def test_f1_endpoints_preserved(client):
    assert client.get("/api/v1/seasons?series=f1").status_code == 200
    assert client.get("/api/v1/drivers?series=f1").status_code == 200
    assert client.get("/api/v1/teams?series=f1").status_code == 200
