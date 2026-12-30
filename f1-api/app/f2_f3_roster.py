"""Resolução dinâmica da temporada vigente, equipes e pilotos de F2 e F3.

Consulta as páginas oficiais da FIA Formula 2 / Formula 3 (`/Teams-and-Drivers`
e `/Standings/Driver`) com cache em memória (TTL) e fallback seguro para os
dados canônicos em `app.mock_data` quando a fonte externa estiver indisponível.

Não cria nem persiste banco histórico de pilotos ou equipes.
"""

from __future__ import annotations

import hashlib
import html as html_lib
import json
import re
import threading
import time
import unicodedata
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

ROSTER_TTL = 3600
FALLBACK_SEASON = 2026

_SERIES_BASE_URL = {
    "f2": "https://www.fiaformula2.com",
    "f3": "https://www.fiaformula3.com",
}

_TEAM_CANONICAL_ALIASES = {
    "prema racing": "Prema Racing",
    "trident": "Trident",
    "hitech": "Hitech Pulse-Eight",
    "hitech pulse-eight": "Hitech Pulse-Eight",
    "hitech tgr": "Hitech Pulse-Eight",
    "campos racing": "Campos Racing",
    "invicta racing": "Invicta Racing",
    "rodin motorsport": "Rodin Motorsport",
    "mp motorsport": "MP Motorsport",
    "art grand prix": "ART Grand Prix",
    "dams lucas oil": "DAMS Lucas Oil",
    "van amersfoort racing": "Van Amersfoort Racing",
    "aix racing": "AIX Racing",
    "phm aix racing": "AIX Racing",
}

_cache: Dict[str, Dict[str, Any]] = {}
_lock = threading.Lock()


def _norm_text(value: str) -> str:
    nfd = unicodedata.normalize("NFD", value or "")
    ascii_text = nfd.encode("ascii", "ignore").decode("ascii")
    return re.sub(r"\s+", " ", ascii_text).strip().lower()


def _slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", _norm_text(value)).strip("-")


def _canonical_team_name(raw_name: str) -> str:
    cleaned = html_lib.unescape(raw_name or "").strip()
    return _TEAM_CANONICAL_ALIASES.get(_norm_text(cleaned), cleaned)


def _stable_id(prefix: str, key: str) -> int:
    digest = hashlib.sha1(f"{prefix}:{key}".encode("utf-8")).hexdigest()
    return 20000 + (int(digest[:8], 16) % 800000)


def _fetch_html(url: str, timeout: float = 8.0) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def _extract_season_from_html(html: str, series: str) -> Optional[int]:
    title_match = re.search(r"<title>\s*(20\d{2})\s+Teams\b", html, re.I)
    if title_match:
        return int(title_match.group(1))
    cloud_match = re.search(
        rf"/common/{re.escape(series)}/(20\d{{2}})/",
        html,
        re.I,
    )
    if cloud_match:
        return int(cloud_match.group(1))
    return None


def _parse_standings_drivers(html: str) -> Dict[str, Dict[str, str]]:
    normalized = html.replace('\\"', '"').replace("\\u00e2", "â").replace("\\u00E2", "â")
    match = re.search(r'"standings":(\[.*?\]),"category":"Driver"', normalized)
    if not match:
        return {}
    try:
        rows = json.loads(match.group(1))
    except Exception:
        return {}

    by_key: Dict[str, Dict[str, str]] = {}
    for row in rows:
        first = (row.get("driverFirstName") or "").strip()
        last = (row.get("driverLastName") or "").strip()
        if not (first and last):
            continue
        info = {
            "first_name": first,
            "last_name": last,
            "code": (row.get("driverTLA") or last[:3]).upper(),
            "ref": (row.get("driverReference") or "").strip().lower(),
        }
        full = f"{first} {last}"
        by_key[_slugify(full)] = info
        if info["ref"]:
            by_key[info["ref"]] = info
        short_key = _norm_text(f"{first[0]}. {last}")
        by_key[short_key] = info
    return by_key


def _name_from_slug(slug: str, short_name: str) -> Tuple[str, str]:
    parts = [p for p in slug.split("-") if p]
    if len(parts) >= 2:
        first = parts[0].capitalize()
        last = " ".join(p.capitalize() for p in parts[1:])
        # Preserve diacritics from short_name on last name when available
        short_parts = short_name.strip().split(None, 1)
        if len(short_parts) == 2 and _norm_text(short_parts[1]) == _norm_text(last):
            last = short_parts[1]
        return first, last
    short_parts = short_name.strip().split(None, 1)
    if len(short_parts) == 2:
        return short_parts[0], short_parts[1]
    return short_name.strip(), ""


def _parse_teams_and_drivers(
    html: str,
    series: str,
    standings_index: Dict[str, Dict[str, str]],
) -> Optional[Dict[str, Any]]:
    season = _extract_season_from_html(html, series)
    if season is None:
        return None

    team_anchor_re = re.compile(
        r'href="/en/teams/([^"]+)"[^>]*>.*?<span[^>]*>([^<]+)</span>',
        re.S,
    )
    anchors = list(team_anchor_re.finditer(html))
    if not anchors:
        return None

    from .mock_data import (
        F2_2026_DRIVERS,
        F2_2026_TEAMS,
        F3_2026_DRIVERS,
        F3_2026_TEAMS,
    )
    from .scraper import get_driver_meta

    fallback_teams = F2_2026_TEAMS if series == "f2" else F3_2026_TEAMS
    fallback_drivers = F2_2026_DRIVERS if series == "f2" else F3_2026_DRIVERS
    team_meta_by_norm = {_norm_text(t["name"]): t for t in fallback_teams}
    driver_meta_by_norm = {
        _norm_text(f"{d['first_name']} {d['last_name']}"): d for d in fallback_drivers
    }

    teams: List[Dict[str, Any]] = []
    drivers: List[Dict[str, Any]] = []
    seen_teams = set()
    seen_drivers = set()

    driver_card_re = re.compile(
        r'<a[^>]+href="/en/drivers/([^"]+)"[^>]*>(.*?)</a>',
        re.S,
    )

    for idx, match in enumerate(anchors):
        team_slug = match.group(1).strip()
        raw_team_name = html_lib.unescape(match.group(2)).strip()
        team_name = _canonical_team_name(raw_team_name)
        norm_team = _norm_text(team_name)
        if not team_name or norm_team in seen_teams:
            continue
        seen_teams.add(norm_team)

        block_end = anchors[idx + 1].start() if idx + 1 < len(anchors) else min(len(html), match.end() + 8000)
        block = html[match.start():block_end]

        t_meta = team_meta_by_norm.get(norm_team, {})
        team_id = t_meta.get("id") or _stable_id(f"{series}-team-{season}", norm_team)
        teams.append(
            {
                "id": team_id,
                "name": team_name,
                "color": t_meta.get("color"),
                "base_city": t_meta.get("base_city"),
                "base_country": t_meta.get("base_country"),
                "engine_manufacturer": t_meta.get("engine_manufacturer", "Mecachrome"),
                "founded_year": t_meta.get("founded_year"),
                "series": series,
                "season": season,
            }
        )

        for d_match in driver_card_re.finditer(block):
            d_slug = d_match.group(1).strip()
            d_html = d_match.group(2)

            num_match = re.search(r"<p[^>]*>\s*(\d+)\s*</p>", d_html)
            season_number = int(num_match.group(1)) if num_match else None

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
                is_season_asset = f"/common/{series}/{season}/" in candidate_lower
                if not is_generic_fallback and is_season_asset:
                    headshot_url = candidate_url
                ref_match = re.search(r"/([a-z]{6}\d{2})/", candidate_url)
                if ref_match:
                    driver_ref = ref_match.group(1).lower()

            short_match = re.search(r'j0Um5a_name[^>]*>([^<]+)<', d_html)
            if not short_match:
                spans = re.findall(r"<span[^>]*>([^<]+)</span>", d_html)
                short_name = html_lib.unescape(spans[-1]).strip() if spans else d_slug.replace("-", " ")
            else:
                short_name = html_lib.unescape(short_match.group(1)).strip()

            st_info = (
                standings_index.get(d_slug.lower())
                or (standings_index.get(driver_ref) if driver_ref else None)
                or standings_index.get(_norm_text(short_name))
            )
            if st_info:
                first_name = st_info["first_name"]
                last_name = st_info["last_name"]
                code = st_info["code"]
            else:
                first_name, last_name = _name_from_slug(d_slug, short_name)
                code = (last_name[:3] if last_name else first_name[:3]).upper()

            full_name = f"{first_name} {last_name}".strip()
            norm_driver = _norm_text(full_name)
            if not full_name or norm_driver in seen_drivers:
                continue
            seen_drivers.add(norm_driver)

            d_meta = driver_meta_by_norm.get(norm_driver, {})
            scraper_meta = get_driver_meta(series, full_name)
            nationality = d_meta.get("nationality") or scraper_meta.get("nationality")

            drivers.append(
                {
                    "id": d_meta.get("id") or _stable_id(f"{series}-driver-{season}", norm_driver),
                    "first_name": first_name,
                    "last_name": last_name,
                    "name": full_name,
                    "code": code,
                    "nationality": nationality,
                    "team_id": team_id,
                    "team_name": team_name,
                    "headshot_url": headshot_url,
                    "permanent_number": None,
                    "season_number": season_number,
                    "series": series,
                    "season": season,
                    "roster_status": "official",
                }
            )

    if not teams or not drivers:
        return None

    return {
        "season": season,
        "teams": teams,
        "drivers": drivers,
        "source": f"official-{series}",
    }


def _resolve_current_year(current_year: Optional[int] = None) -> int:
    if current_year is not None:
        return int(current_year)
    return datetime.now(timezone.utc).year


def _fallback_snapshot(
    series: str,
    current_year: Optional[int] = None,
) -> Dict[str, Any]:
    resolved_year = _resolve_current_year(current_year)
    if resolved_year != FALLBACK_SEASON:
        return {
            "season": resolved_year,
            "teams": [],
            "drivers": [],
            "source": "empty",
        }

    from .mock_data import (
        F2_2026_DRIVERS,
        F2_2026_TEAMS,
        F3_2026_DRIVERS,
        F3_2026_TEAMS,
    )

    if series == "f2":
        raw_teams = F2_2026_TEAMS
        raw_drivers = F2_2026_DRIVERS
    elif series == "f3":
        raw_teams = F3_2026_TEAMS
        raw_drivers = F3_2026_DRIVERS
    else:
        return {"season": resolved_year, "teams": [], "drivers": [], "source": "empty"}

    team_map = {t["name"]: t["id"] for t in raw_teams}
    teams = []
    for t in raw_teams:
        item = dict(t)
        item["series"] = series
        item["season"] = FALLBACK_SEASON
        item.setdefault("base_city", None)
        teams.append(item)

    drivers = []
    for d in raw_drivers:
        item = dict(d)
        photo_url = item.get("headshot_url")
        photo_lower = (photo_url or "").lower()
        if (
            not photo_url
            or "fallbackdriver" in photo_lower
            or "fallback:driver" in photo_lower
            or f"/common/{series}/{FALLBACK_SEASON}/" not in photo_lower
        ):
            item["headshot_url"] = None
        item["code"] = re.sub(r"\s+", "", str(item.get("code") or "")).upper() or None
        item["first_name"] = str(item.get("first_name") or "").strip()
        item["last_name"] = str(item.get("last_name") or "").strip()
        item["name"] = f"{item['first_name']} {item['last_name']}".strip()
        item["series"] = series
        item["season"] = FALLBACK_SEASON
        item["team_id"] = team_map.get(d.get("team_name"))
        item.setdefault("permanent_number", None)
        item.setdefault("season_number", None)
        drivers.append(item)

    return {
        "season": FALLBACK_SEASON,
        "teams": teams,
        "drivers": drivers,
        "source": "canonical_fallback",
    }


def _fetch_official_snapshot(series: str) -> Optional[Dict[str, Any]]:
    base_url = _SERIES_BASE_URL.get(series)
    if not base_url:
        return None
    teams_html = _fetch_html(f"{base_url}/Teams-and-Drivers")
    standings_index: Dict[str, Dict[str, str]] = {}
    try:
        standings_html = _fetch_html(f"{base_url}/Standings/Driver")
        standings_index = _parse_standings_drivers(standings_html)
    except Exception:
        standings_index = {}
    return _parse_teams_and_drivers(teams_html, series, standings_index)


def get_f2_f3_roster_snapshot(
    series: str,
    current_year: Optional[int] = None,
) -> Dict[str, Any]:
    """Retorna snapshot cacheado da temporada vigente de F2 ou F3."""
    norm = (series or "").lower()
    resolved_year = _resolve_current_year(current_year)
    if norm not in _SERIES_BASE_URL:
        return {"season": resolved_year, "teams": [], "drivers": [], "source": "empty"}

    now = time.time()
    with _lock:
        hit = _cache.get(norm)
        if hit and (now - hit["time"]) < ROSTER_TTL:
            cached_data = hit["data"]
            if not (
                cached_data.get("source") == "canonical_fallback"
                and cached_data.get("season") != resolved_year
            ):
                return cached_data

    snapshot: Optional[Dict[str, Any]] = None
    try:
        snapshot = _fetch_official_snapshot(norm)
    except Exception:
        snapshot = None

    is_official = snapshot is not None
    if snapshot is None:
        snapshot = _fallback_snapshot(norm, current_year=resolved_year)

    with _lock:
        if is_official:
            _cache[norm] = {"time": now, "data": snapshot}
        elif snapshot.get("source") == "canonical_fallback":
            # Se a fonte oficial falhou, cacheia o fallback válido por apenas 5 minutos
            _cache[norm] = {"time": now - ROSTER_TTL + 300, "data": snapshot}
        else:
            # Não manter fallback vencido ("empty") em cache
            _cache.pop(norm, None)

    return snapshot


def invalidate_roster_cache(series: Optional[str] = None) -> None:
    with _lock:
        if series is None:
            _cache.clear()
        else:
            _cache.pop(series.lower(), None)


def get_f2_f3_current_season(series: str) -> int:
    return int(get_f2_f3_roster_snapshot(series)["season"])


def get_f2_f3_teams(series: str, season: Optional[int] = None) -> List[Dict[str, Any]]:
    snapshot = get_f2_f3_roster_snapshot(series)
    if season is not None and season != snapshot["season"]:
        return []
    return [dict(t) for t in snapshot["teams"]]


def get_f2_f3_drivers(
    series: str,
    season: Optional[int] = None,
    team_id: Optional[int] = None,
) -> List[Dict[str, Any]]:
    snapshot = get_f2_f3_roster_snapshot(series)
    if season is not None and season != snapshot["season"]:
        return []
    drivers = []
    for d in snapshot["drivers"]:
        if team_id is not None and d.get("team_id") != team_id:
            continue
        drivers.append(dict(d))
    return drivers
