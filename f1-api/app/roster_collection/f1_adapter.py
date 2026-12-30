"""Adaptador oficial FIA para coleta de elenco da Fórmula 1."""

from __future__ import annotations

import html as html_lib
import re
from typing import Dict, List, Optional, Tuple

from .contracts import (
    CollectedRoster,
    NormalizedDriver,
    NormalizedTeam,
    RosterParseError,
    SecondarySignal,
)
from .http_client import (
    TextFetcher,
    default_fetch_text,
    fetch_json_with,
    utc_now_iso,
    wrap_unexpected_fetch_error,
)
from .validation import normalize_key

FIA_F1_ENTRY_LIST_URL = (
    "https://www.fia.com/events/fia-formula-one-world-championship/"
    "season-{season}/{season}-fia-formula-one-world-championship-entry-list"
)
JOLPICA_F1_DRIVERS_URL = "https://api.jolpi.ca/ergast/f1/{season}/drivers.json"
JOLPICA_F1_CONSTRUCTORS_URL = "https://api.jolpi.ca/ergast/f1/{season}/constructors.json"

_F1_TEAM_CANONICAL_ALIASES = {
    "oracle red bull racing": "Red Bull Racing",
    "red bull racing": "Red Bull Racing",
    "scuderia ferrari": "Ferrari",
    "scuderia ferrari hp": "Ferrari",
    "mercedes-amg petronas formula one team": "Mercedes",
    "mercedes-amg petronas f1 team": "Mercedes",
    "mclaren formula 1 team": "McLaren",
    "aston martin aramco formula one team": "Aston Martin",
    "bwt alpine formula one team": "Alpine",
    "bwt alpine f1 team": "Alpine",
    "williams racing": "Williams",
    "atlassian williams racing": "Williams",
    "moneygram haas f1 team": "Haas",
    "haas f1 team": "Haas",
    "visa cash app racing bulls formula one team": "Racing Bulls",
    "racing bulls": "Racing Bulls",
    "audi f1 team": "Audi",
    "sauber": "Kick Sauber",
    "stake f1 team kick sauber": "Kick Sauber",
    "cadillac formula 1 team": "Cadillac",
    "cadillac f1 team": "Cadillac",
}


def canonical_f1_team_name(raw_name: str) -> str:
    cleaned = html_lib.unescape(re.sub(r"\s+", " ", raw_name or "")).strip()
    return _F1_TEAM_CANONICAL_ALIASES.get(normalize_key(cleaned), cleaned)


def _strip_tags(fragment: str) -> str:
    text = re.sub(r"<[^>]+>", " ", fragment or "")
    return html_lib.unescape(re.sub(r"\s+", " ", text)).strip()


def _split_full_name(full_name: str) -> Tuple[str, str]:
    parts = [p for p in full_name.strip().split() if p]
    if len(parts) >= 2:
        return parts[0], " ".join(parts[1:])
    if len(parts) == 1:
        return parts[0], ""
    return "", ""


def _extract_f1_entry_season(html_text: str) -> Optional[int]:
    match = re.search(r"\b(20\d{2})\s+FIA\s+Formula\s+One\b", html_text, re.I)
    if match:
        return int(match.group(1))
    title_match = re.search(r"<title>[^<]*\b(20\d{2})\b[^<]*</title>", html_text, re.I)
    if title_match:
        return int(title_match.group(1))
    return None


def parse_fia_f1_entry_list_html(html_text: str) -> Dict[str, object]:
    """Extrai temporada, equipes e pilotos da página oficial de Entry List da FIA."""
    if not html_text or not html_text.strip():
        raise RosterParseError("HTML da Entry List FIA está vazio.")

    raw_season = _extract_f1_entry_season(html_text)
    rows = re.findall(r"<tr[^>]*>(.*?)</tr>", html_text, re.S | re.I)
    if not rows:
        raise RosterParseError("Formato HTML inesperado: nenhuma tabela de inscritos encontrada na FIA.")

    parsed_entries: List[Dict[str, Optional[str]]] = []
    for row_html in rows:
        cells = re.findall(r"<td[^>]*>(.*?)</td>", row_html, re.S | re.I)
        if len(cells) < 3:
            continue
        values = [_strip_tags(cell) for cell in cells]
        # Formatos suportados:
        # [number, driver_name, competitor/team, engine?] OU [competitor/team, driver_name, number?, engine?]
        if re.fullmatch(r"\d{1,3}", values[0]) or values[0] in ("-", "TBD", ""):
            raw_number = values[0] if re.fullmatch(r"\d{1,3}", values[0]) else None
            driver_name = values[1]
            team_name = values[2]
            engine = values[3] if len(values) > 3 else None
        else:
            team_name = values[0]
            driver_name = values[1]
            raw_number = values[2] if len(values) > 2 and re.fullmatch(r"\d{1,3}", values[2]) else None
            engine = values[3] if len(values) > 3 else None

        if not team_name and not driver_name:
            continue
        parsed_entries.append(
            {
                "team_name": team_name,
                "driver_name": driver_name,
                "number": raw_number,
                "engine": engine or None,
            }
        )

    if not parsed_entries:
        raise RosterParseError("Formato HTML inesperado: linhas válidas de inscritos não encontradas na FIA.")

    return {
        "raw_season": raw_season,
        "entries": parsed_entries,
    }


def normalize_fia_f1_entries(
    parsed: Dict[str, object],
    *,
    requested_season: int,
    source_url: str,
    collected_at: str,
) -> CollectedRoster:
    raw_season = parsed.get("raw_season")
    resolved_season = int(raw_season) if isinstance(raw_season, int) else requested_season
    entries = parsed.get("entries") or []

    teams: List[NormalizedTeam] = []
    drivers: List[NormalizedDriver] = []
    seen_teams = set()

    for entry in entries:
        raw_team = (entry.get("team_name") or "").strip()
        canonical_team = canonical_f1_team_name(raw_team)
        driver_name = (entry.get("driver_name") or "").strip()
        raw_num = entry.get("number")
        number = int(raw_num) if isinstance(raw_num, str) and raw_num.isdigit() else None
        engine = (entry.get("engine") or None)

        if raw_team:
            t_key = normalize_key(canonical_team)
            if t_key not in seen_teams:
                seen_teams.add(t_key)
                teams.append(
                    NormalizedTeam(
                        name=raw_team,
                        canonical_name=canonical_team,
                        engine_manufacturer=engine,
                    )
                )

        first_name, last_name = _split_full_name(driver_name)
        drivers.append(
            NormalizedDriver(
                first_name=first_name,
                last_name=last_name,
                full_name=driver_name,
                team_name=raw_team,
                canonical_team_name=canonical_team,
                number=number,
            )
        )

    return CollectedRoster(
        series="f1",
        season=resolved_season,
        source="fia-entry-list",
        source_url=source_url,
        collected_at=collected_at,
        teams=teams,
        drivers=drivers,
        is_official=True,
        raw_season=raw_season if isinstance(raw_season, int) else None,
    )


class F1OfficialRosterAdapter:
    """Adaptador oficial independente para coleta do elenco da Fórmula 1."""

    series = "f1"

    def __init__(self, fetcher: TextFetcher = default_fetch_text) -> None:
        self.fetcher = fetcher

    def entry_list_url(self, season: int) -> str:
        return FIA_F1_ENTRY_LIST_URL.format(season=season)

    def fetch_raw(self, season: int, timeout: float = 10.0) -> Tuple[str, str]:
        url = self.entry_list_url(season)
        try:
            html_text = self.fetcher(url, timeout)
        except Exception as exc:
            raise wrap_unexpected_fetch_error(exc, url) from exc
        if not html_text or not html_text.strip():
            from .contracts import RosterFetchError

            raise RosterFetchError(f"Resposta vazia recebida de {url}", reason="empty_response", url=url)
        return url, html_text

    def collect(self, season: int, timeout: float = 10.0) -> CollectedRoster:
        url, html_text = self.fetch_raw(season, timeout=timeout)
        parsed = parse_fia_f1_entry_list_html(html_text)
        return normalize_fia_f1_entries(
            parsed,
            requested_season=season,
            source_url=url,
            collected_at=utc_now_iso(),
        )

    def collect_secondary_signals(self, season: int, timeout: float = 10.0) -> List[SecondarySignal]:
        """Consulta fonte secundária (Jolpica) apenas para sinalização de mudanças."""
        drivers_url = JOLPICA_F1_DRIVERS_URL.format(season=season)
        constructors_url = JOLPICA_F1_CONSTRUCTORS_URL.format(season=season)
        try:
            d_payload = fetch_json_with(drivers_url, fetcher=self.fetcher, timeout=timeout)
            c_payload = fetch_json_with(constructors_url, fetcher=self.fetcher, timeout=timeout)
            d_list = (((d_payload or {}).get("MRData") or {}).get("DriverTable") or {}).get("Drivers") or []
            c_list = (((c_payload or {}).get("MRData") or {}).get("ConstructorTable") or {}).get("Constructors") or []
            return [
                SecondarySignal(
                    source="jolpica-f1-secondary",
                    source_url=drivers_url,
                    season=season,
                    series="f1",
                    collected_at=utc_now_iso(),
                    drivers_detected=len(d_list),
                    teams_detected=len(c_list),
                    can_authorize_publication=False,
                )
            ]
        except Exception:
            return []
