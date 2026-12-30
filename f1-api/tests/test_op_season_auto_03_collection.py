"""Testes da camada de coleta, normalização e validação oficial (Fase 3)."""

import io
import json
import socket
import urllib.error

import pytest

from app.roster_collection import (
    CollectedRoster,
    F1OfficialRosterAdapter,
    F2OfficialRosterAdapter,
    F3OfficialRosterAdapter,
    NormalizedDriver,
    NormalizedTeam,
    RosterFetchError,
    RosterParseError,
    collect_all_rosters,
    collect_series_roster,
    validate_collected_roster,
)
from app.roster_collection.http_client import default_fetch_text


def _f1_entry_list_html(season: int, rows_html: str) -> str:
    return f"""
    <html>
      <head><title>{season} FIA Formula One World Championship Entry List</title></head>
      <body>
        <h1>{season} FIA Formula One World Championship Entry List</h1>
        <table>
          <thead><tr><th>No.</th><th>Driver</th><th>Competitor</th><th>Power Unit</th></tr></thead>
          <tbody>
            {rows_html}
          </tbody>
        </table>
      </body>
    </html>
    """


def _f2_f3_teams_html(season: int, series: str) -> str:
    return f"""
    <html>
      <head><title>{season} Teams &amp; Drivers</title></head>
      <body>
        <div>
          <a href="/en/teams/invicta-racing"><span>Invicta Racing</span></a>
          <div class="drivers">
            <a href="/en/drivers/freddie-slater">
              <span><p>1</p></span>
              <img src="https://res.cloudinary.com/prod-f2f3/v1/common/{series}/{season}/invicta/fresla01/photo.webp" />
              <span class="j0Um5a_name">F. Slater</span>
            </a>
          </div>
        </div>
        <div>
          <a href="/en/teams/campos-racing"><span>Campos Racing</span></a>
          <div class="drivers">
            <a href="/en/drivers/ernesto-rivera">
              <span class="j0Um5a_name">E. Rivera</span>
            </a>
          </div>
        </div>
      </body>
    </html>
    """


def _f2_f3_standings_json() -> str:
    return (
        '{"standings":['
        '{"driverFirstName":"Freddie","driverLastName":"Slater","driverTLA":"SLA","driverReference":"FRESLA01"},'
        '{"driverFirstName":"Ernesto","driverLastName":"Rivera","driverTLA":"RIV","driverReference":"ERNRIV01"}'
        '],"category":"Driver"}'
    )


def test_valid_collection_f1_f2_f3_with_fixtures():
    """Coleta, parsing, normalização e validação válidas para F1, F2 e F3."""
    f1_html = _f1_entry_list_html(
        2027,
        """
        <tr><td>1</td><td>Lando Norris</td><td>McLaren Formula 1 Team</td><td>Mercedes</td></tr>
        <tr><td>TBD</td><td>Rafael Camara</td><td>MoneyGram Haas F1 Team</td><td>Ferrari</td></tr>
        """,
    )
    jolpica_drivers = json.dumps({"MRData": {"DriverTable": {"Drivers": [{"driverId": "norris"}]}}})
    jolpica_constructors = json.dumps({"MRData": {"ConstructorTable": {"Constructors": [{"constructorId": "mclaren"}]}}})

    def fake_fetcher(url: str, timeout: float = 10.0) -> str:
        if "fia.com" in url:
            return f1_html
        if "drivers.json" in url:
            return jolpica_drivers
        if "constructors.json" in url:
            return jolpica_constructors
        if "fiaformula2.com/Teams-and-Drivers" in url:
            return _f2_f3_teams_html(2027, "f2")
        if "fiaformula2.com/Standings/Driver" in url:
            return _f2_f3_standings_json()
        if "fiaformula3.com/Teams-and-Drivers" in url:
            return _f2_f3_teams_html(2027, "f3")
        if "fiaformula3.com/Standings/Driver" in url:
            return _f2_f3_standings_json()
        raise AssertionError(f"Unexpected URL: {url}")

    outcomes = collect_all_rosters(
        2027,
        fetcher=fake_fetcher,
        include_secondary_signals=True,
    )
    assert set(outcomes.keys()) == {"f1", "f2", "f3"}

    f1_out = outcomes["f1"]
    assert f1_out.ok is True
    assert f1_out.roster is not None
    assert f1_out.roster.source == "fia-entry-list"
    assert f1_out.roster.season == 2027
    assert "2027-fia-formula-one-world-championship-entry-list" in f1_out.roster.source_url
    assert f1_out.roster.collected_at
    assert [t.canonical_name for t in f1_out.roster.teams] == ["McLaren", "Haas"]
    # Número confirmado preservado e número TBD preservado como None (não inventado)
    assert f1_out.roster.drivers[0].number == 1
    assert f1_out.roster.drivers[1].number is None
    assert f1_out.validation and f1_out.validation.is_valid is True
    assert len(f1_out.secondary_signals) == 1
    assert f1_out.secondary_signals[0].can_authorize_publication is False

    for series in ("f2", "f3"):
        out = outcomes[series]
        assert out.ok is True
        assert out.roster is not None
        assert out.roster.series == series
        assert out.roster.season == 2027
        assert out.roster.source == f"official-{series}"
        assert len(out.roster.teams) == 2
        assert len(out.roster.drivers) == 2
        assert out.roster.drivers[0].full_name == "Freddie Slater"
        assert out.roster.drivers[0].number == 1
        assert out.roster.drivers[1].number is None
        assert out.validation and out.validation.content_hash


def test_divergent_season_rejected():
    """Página oficial retornando temporada 2026 quando 2027 foi solicitado deve falhar."""
    stale_2026_html = _f2_f3_teams_html(2026, "f2")

    def fake_fetcher(url: str, timeout: float = 10.0) -> str:
        if "Teams-and-Drivers" in url:
            return stale_2026_html
        return "{}"

    outcome = collect_series_roster("f2", 2027, fetcher=fake_fetcher)
    assert outcome.ok is False
    assert outcome.error_type == "RosterValidationError"
    assert outcome.validation is not None
    assert outcome.validation.is_valid is False
    assert any("Temporada divergente" in err for err in outcome.validation.errors)


def test_validation_rejects_incomplete_duplicates_invalid_association_and_non_official():
    """Validação bloqueia dados incompletos, duplicados, associação inválida e fonte não oficial."""
    # 1. Dados incompletos e fonte não oficial
    incomplete = CollectedRoster(
        series="f1",
        season=2027,
        source="secondary-mock",
        source_url="https://example.com",
        collected_at="2026-12-30T00:00:00+00:00",
        is_official=False,
        teams=[],
        drivers=[],
    )
    res_inc = validate_collected_roster(incomplete, expected_series="f1", expected_season=2027)
    assert res_inc.is_valid is False
    assert any("não oficial" in e for e in res_inc.errors)
    assert any("equipes vazia" in e for e in res_inc.errors)
    assert any("pilotos vazia" in e for e in res_inc.errors)

    # 2. Equipe duplicada, piloto duplicado, associação inválida e divergência de contagem esperada
    broken = CollectedRoster(
        series="f2",
        season=2027,
        source="official-f2",
        source_url="https://www.fiaformula2.com/Teams-and-Drivers",
        collected_at="2026-12-30T00:00:00+00:00",
        is_official=True,
        expected_team_count=11,
        teams=[
            NormalizedTeam(name="Invicta Racing", canonical_name="Invicta Racing"),
            NormalizedTeam(name="INVICTA RACING", canonical_name="Invicta Racing"),
        ],
        drivers=[
            NormalizedDriver(
                first_name="Alex",
                last_name="Dunne",
                full_name="Alex Dunne",
                team_name="Invicta Racing",
                canonical_team_name="Invicta Racing",
            ),
            NormalizedDriver(
                first_name="Alex",
                last_name="Dunne",
                full_name="Alex Dunne",
                team_name="Unknown Team",
                canonical_team_name="Unknown Team",
            ),
            NormalizedDriver(
                first_name="",
                last_name="",
                full_name="",
                team_name="Invicta Racing",
                canonical_team_name="Invicta Racing",
            ),
        ],
    )
    res_broken = validate_collected_roster(broken, expected_series="f2", expected_season=2027)
    assert res_broken.is_valid is False
    assert any("Equipe duplicada" in e for e in res_broken.errors)
    assert any("Piloto duplicado" in e for e in res_broken.errors)
    assert any("Associação piloto-equipe inválida" in e for e in res_broken.errors)
    assert any("nome essencial ausente" in e for e in res_broken.errors)
    assert any("Quantidade de equipes divergente" in e for e in res_broken.errors)


def test_http_client_handles_4xx_5xx_timeout_empty_and_network_error(monkeypatch):
    """Cliente HTTP classifica 4xx/5xx, timeout, resposta vazia e indisponibilidade."""
    # HTTP 503
    def fake_503(req, timeout=10.0):
        raise urllib.error.HTTPError(req.full_url, 503, "Service Unavailable", {}, io.BytesIO(b""))

    monkeypatch.setattr(urllib.request, "urlopen", fake_503)
    with pytest.raises(RosterFetchError) as exc_503:
        default_fetch_text("https://www.fia.com/test")
    assert exc_503.value.reason == "http_error"
    assert exc_503.value.status_code == 503

    # Timeout
    def fake_timeout(req, timeout=10.0):
        raise socket.timeout("timed out")

    monkeypatch.setattr(urllib.request, "urlopen", fake_timeout)
    with pytest.raises(RosterFetchError) as exc_to:
        default_fetch_text("https://www.fia.com/test")
    assert exc_to.value.reason == "timeout"

    # Resposta vazia
    class _EmptyResp:
        status = 200

        def read(self):
            return b"   \n  "

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    monkeypatch.setattr(urllib.request, "urlopen", lambda req, timeout=10.0: _EmptyResp())
    with pytest.raises(RosterFetchError) as exc_empty:
        default_fetch_text("https://www.fia.com/test")
    assert exc_empty.value.reason == "empty_response"

    # Fonte indisponível (URLError)
    monkeypatch.setattr(
        urllib.request,
        "urlopen",
        lambda req, timeout=10.0: (_ for _ in ()).throw(urllib.error.URLError("DNS failure")),
    )
    with pytest.raises(RosterFetchError) as exc_net:
        default_fetch_text("https://www.fia.com/test")
    assert exc_net.value.reason == "network_error"


def test_unexpected_html_format_raises_parse_error_and_never_approves():
    """Mudanças inesperadas no formato HTML geram RosterParseError e ok=False."""
    bad_html = "<html><head><title>2027 Teams</title></head><body><div>Layout mudou</div></body></html>"

    f1_adapter = F1OfficialRosterAdapter(fetcher=lambda u, t: bad_html)
    with pytest.raises(RosterParseError):
        f1_adapter.collect(2027)

    f2_adapter = F2OfficialRosterAdapter(fetcher=lambda u, t: bad_html)
    with pytest.raises(RosterParseError):
        f2_adapter.collect(2027)

    out_f1 = collect_series_roster("f1", 2027, fetcher=lambda u, t: bad_html)
    assert out_f1.ok is False
    assert out_f1.error_type == "RosterParseError"
    assert out_f1.roster is None


def test_isolation_between_f1_f2_f3_on_failure_and_timeout():
    """Falha/timeout em uma categoria não impede a coleta das demais."""
    def fake_fetcher(url: str, timeout: float = 10.0) -> str:
        if "fia.com" in url:
            raise TimeoutError("F1 timeout")
        if "fiaformula2.com/Teams-and-Drivers" in url:
            return _f2_f3_teams_html(2027, "f2")
        if "fiaformula2.com/Standings/Driver" in url:
            raise RuntimeError("Standings optional failure")
        if "fiaformula3.com/Teams-and-Drivers" in url:
            raise urllib.error.HTTPError(url, 502, "Bad Gateway", {}, io.BytesIO(b""))
        return ""

    outcomes = collect_all_rosters(2027, fetcher=fake_fetcher)

    assert outcomes["f1"].ok is False
    assert outcomes["f1"].error_type == "RosterFetchError"
    assert outcomes["f1"].roster is None

    # F2 continua coletada e aprovada mesmo com F1 em timeout, F3 em 502 e Standings indisponível
    assert outcomes["f2"].ok is True
    assert outcomes["f2"].roster is not None
    assert outcomes["f2"].roster.season == 2027
    assert len(outcomes["f2"].roster.drivers) == 2

    assert outcomes["f3"].ok is False
    assert outcomes["f3"].error_type == "RosterFetchError"
