"""Adaptadores oficiais independentes para coleta de elencos da F2 e F3."""

from __future__ import annotations

import html as html_lib
import re
from typing import Dict, List, Optional, Tuple

from app.f2_f3_roster import (
    _SERIES_BASE_URL,
    _canonical_team_name,
    _extract_season_from_html,
    _name_from_slug,
    _parse_standings_drivers,
)

from .contracts import (
    CollectedRoster,
    NormalizedDriver,
    NormalizedTeam,
    RosterFetchError,
    RosterParseError,
)
from .http_client import (
    TextFetcher,
    default_fetch_text,
    utc_now_iso,
    wrap_unexpected_fetch_error,
)
from .validation import normalize_key


def parse_fia_f2_f3_html(
    teams_html: str,
    *,
    series: str,
    standings_html: Optional[str] = None,
) -> Dict[str, object]:
    """Extrai temporada, equipes e pilotos do HTML oficial da FIA F2/F3."""
    if not teams_html or not teams_html.strip():
        raise RosterParseError(f"HTML oficial de {series.upper()} está vazio.")

    raw_season = _extract_season_from_html(teams_html, series)
    if raw_season is None:
        raise RosterParseError(
            f"Não foi possível identificar a temporada no HTML oficial de {series.upper()}."
        )

    team_anchor_re = re.compile(
        r'href="/en/teams/([^"]+)"[^>]*>.*?<span[^>]*>([^<]+)</span>',
        re.S,
    )
    anchors = list(team_anchor_re.finditer(teams_html))
    if not anchors:
        raise RosterParseError(
            f"Formato HTML inesperado em {series.upper()}: blocos de equipes não encontrados."
        )

    standings_index = _parse_standings_drivers(standings_html) if standings_html else {}
    driver_card_re = re.compile(
        r'<a[^>]+href="/en/drivers/([^"]+)"[^>]*>(.*?)</a>',
        re.S,
    )

    teams: List[Dict[str, Optional[str]]] = []
    drivers: List[Dict[str, object]] = []

    for idx, match in enumerate(anchors):
        raw_team_name = html_lib.unescape(match.group(2)).strip()
        team_name = _canonical_team_name(raw_team_name)
        block_end = anchors[idx + 1].start() if idx + 1 < len(anchors) else min(len(teams_html), match.end() + 8000)
        block = teams_html[match.start():block_end]

        teams.append(
            {
                "name": raw_team_name,
                "canonical_name": team_name,
            }
        )

        for d_match in driver_card_re.finditer(block):
            d_slug = d_match.group(1).strip()
            d_html = d_match.group(2)

            num_match = re.search(r"<p[^>]*>\s*(\d+)\s*</p>", d_html)
            number = int(num_match.group(1)) if num_match else None

            img_match = re.search(
                r'<img[^>]+src="(https://res\.cloudinary\.com/prod-f2f3/[^"]+)"',
                d_html,
            )
            headshot_url: Optional[str] = None
            driver_ref = ""
            if img_match:
                candidate_url = img_match.group(1)
                candidate_lower = candidate_url.lower()
                is_generic_fallback = (
                    "fallbackdriver" in candidate_lower
                    or "fallback:driver" in candidate_lower
                )
                is_season_asset = f"/common/{series}/{raw_season}/" in candidate_lower
                if not is_generic_fallback and is_season_asset:
                    headshot_url = candidate_url
                ref_match = re.search(r"/([a-z]{6}\d{2})/", candidate_url)
                if ref_match:
                    driver_ref = ref_match.group(1).lower()

            short_match = re.search(r"j0Um5a_name[^>]*>([^<]+)<", d_html)
            if not short_match:
                spans = re.findall(r"<span[^>]*>([^<]+)</span>", d_html)
                short_name = html_lib.unescape(spans[-1]).strip() if spans else d_slug.replace("-", " ")
            else:
                short_name = html_lib.unescape(short_match.group(1)).strip()

            st_info = (
                standings_index.get(d_slug.lower())
                or (standings_index.get(driver_ref) if driver_ref else None)
                or standings_index.get(normalize_key(short_name))
            )
            if st_info:
                first_name = st_info["first_name"]
                last_name = st_info["last_name"]
                code = st_info["code"]
            else:
                first_name, last_name = _name_from_slug(d_slug, short_name)
                code = (last_name[:3] if last_name else first_name[:3]).upper() if (first_name or last_name) else None

            full_name = f"{first_name} {last_name}".strip()
            drivers.append(
                {
                    "first_name": first_name,
                    "last_name": last_name,
                    "full_name": full_name,
                    "team_name": raw_team_name,
                    "canonical_team_name": team_name,
                    "number": number,
                    "code": code,
                    "headshot_url": headshot_url,
                    "driver_ref": driver_ref or None,
                }
            )

    if not drivers:
        raise RosterParseError(
            f"Formato HTML inesperado em {series.upper()}: nenhum piloto encontrado nos blocos de equipe."
        )

    return {
        "raw_season": raw_season,
        "teams": teams,
        "drivers": drivers,
    }


def normalize_fia_f2_f3_data(
    parsed: Dict[str, object],
    *,
    series: str,
    source_url: str,
    collected_at: str,
) -> CollectedRoster:
    raw_season = int(parsed["raw_season"])
    teams = [
        NormalizedTeam(
            name=str(t["name"]),
            canonical_name=str(t["canonical_name"]),
            engine_manufacturer="Mecachrome",
        )
        for t in (parsed.get("teams") or [])
    ]
    drivers = [
        NormalizedDriver(
            first_name=str(d["first_name"]),
            last_name=str(d["last_name"]),
            full_name=str(d["full_name"]),
            team_name=str(d["team_name"]),
            canonical_team_name=str(d["canonical_team_name"]),
            number=d.get("number"),
            code=d.get("code"),
            headshot_url=d.get("headshot_url"),
            driver_ref=d.get("driver_ref"),
        )
        for d in (parsed.get("drivers") or [])
    ]
    return CollectedRoster(
        series=series,
        season=raw_season,
        source=f"official-{series}",
        source_url=source_url,
        collected_at=collected_at,
        teams=teams,
        drivers=drivers,
        is_official=True,
        raw_season=raw_season,
    )


class _FiaFeederRosterAdapter:
    """Adaptador base parametrizado para F2 e F3 (sem fallback para temporadas futuras)."""

    def __init__(self, series: str, fetcher: TextFetcher = default_fetch_text) -> None:
        if series not in ("f2", "f3"):
            raise ValueError(f"Série inválida para adaptador FIA F2/F3: {series}")
        self.series = series
        self.fetcher = fetcher
        self.base_url = _SERIES_BASE_URL[series]

    def fetch_raw(self, timeout: float = 10.0) -> Tuple[str, str, Optional[str]]:
        teams_url = f"{self.base_url}/Teams-and-Drivers"
        try:
            teams_html = self.fetcher(teams_url, timeout)
        except Exception as exc:
            raise wrap_unexpected_fetch_error(exc, teams_url) from exc
        if not teams_html or not teams_html.strip():
            raise RosterFetchError(
                f"Resposta vazia recebida de {teams_url}",
                reason="empty_response",
                url=teams_url,
            )

        standings_html: Optional[str] = None
        standings_url = f"{self.base_url}/Standings/Driver"
        try:
            standings_html = self.fetcher(standings_url, timeout)
        except Exception:
            standings_html = None

        return teams_url, teams_html, standings_html

    def collect(self, season: int, timeout: float = 10.0) -> CollectedRoster:
        # `season` é validado posteriormente contra `raw_season` por `validate_collected_roster`.
        _ = season
        teams_url, teams_html, standings_html = self.fetch_raw(timeout=timeout)
        parsed = parse_fia_f2_f3_html(
            teams_html,
            series=self.series,
            standings_html=standings_html,
        )
        return normalize_fia_f2_f3_data(
            parsed,
            series=self.series,
            source_url=teams_url,
            collected_at=utc_now_iso(),
        )


class F2OfficialRosterAdapter(_FiaFeederRosterAdapter):
    def __init__(self, fetcher: TextFetcher = default_fetch_text) -> None:
        super().__init__("f2", fetcher=fetcher)


class F3OfficialRosterAdapter(_FiaFeederRosterAdapter):
    def __init__(self, fetcher: TextFetcher = default_fetch_text) -> None:
        super().__init__("f3", fetcher=fetcher)
