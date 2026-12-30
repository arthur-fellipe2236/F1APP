"""Coleta oficial de calendários, normalização UTC e cálculo T-30 (F1, F2, F3)."""

from __future__ import annotations

import html as html_lib
import re
from dataclasses import asdict, dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Dict, Iterable, List, Optional, Tuple

from app.extensions import db
from app.f1site import MONTHS, parse_schedule
from app.models import SeasonSyncState

from .contracts import RosterCollectionError, RosterFetchError, RosterParseError
from .http_client import TextFetcher, default_fetch_text, utc_now_iso, wrap_unexpected_fetch_error

F1_CALENDAR_URL = "https://www.formula1.com/en/racing/{season}"
F2_CALENDAR_URL = "https://www.fiaformula2.com/Calendar"
F3_CALENDAR_URL = "https://www.fiaformula3.com/Calendar"

CALENDAR_STATUS_PENDING = "pending"
CALENDAR_STATUS_CONFIRMED = "confirmed"
CALENDAR_STATUS_UNAVAILABLE = "unavailable"
CALENDAR_STATUS_INVALID = "invalid"

T30_DAYS = 30

_TESTING_RE = re.compile(r"\b(pre[- ]?season|testing|test\s+days?)\b", re.I)
_ISO_DT_RE = re.compile(
    r"(\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2}))?)"
)
_TEXT_DATE_RE = re.compile(
    r"(\d{1,2})\s*(?:-\s*\d{1,2}\s*)?"
    r"(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\s*(20\d{2})?",
    re.I,
)


@dataclass(frozen=True)
class FirstRoundInfo:
    series: str
    season: int
    round_name: str
    first_round_at: datetime
    activation_at: datetime
    source: str
    source_url: str
    collected_at: str
    original_datetime_str: Optional[str] = None
    original_timezone: Optional[str] = None

    def to_dict(self) -> Dict[str, object]:
        data = asdict(self)
        data["first_round_at"] = self.first_round_at.isoformat()
        data["activation_at"] = self.activation_at.isoformat()
        return data


@dataclass(frozen=True)
class CalendarCheckOutcome:
    series: str
    season: int
    calendar_status: str
    is_activated: bool
    checked_at: str
    first_round: Optional[FirstRoundInfo] = None
    activation_at: Optional[datetime] = None
    error_type: Optional[str] = None
    error_message: Optional[str] = None

    def to_dict(self) -> Dict[str, object]:
        return {
            "series": self.series,
            "season": self.season,
            "calendar_status": self.calendar_status,
            "is_activated": self.is_activated,
            "checked_at": self.checked_at,
            "first_round": self.first_round.to_dict() if self.first_round else None,
            "activation_at": self.activation_at.isoformat() if self.activation_at else None,
            "error_type": self.error_type,
            "error_message": self.error_message,
        }


def compute_activation_at(first_round_at: datetime) -> datetime:
    """Calcula exatamente ``first_round_at - 30 dias`` em UTC."""
    if first_round_at.tzinfo is None or first_round_at.utcoffset() is None:
        utc_dt = first_round_at.replace(tzinfo=timezone.utc)
    else:
        utc_dt = first_round_at.astimezone(timezone.utc)
    return utc_dt - timedelta(days=T30_DAYS)


def evaluate_t30_activation(
    first_round_at: Optional[datetime],
    now: Optional[datetime] = None,
) -> Tuple[bool, Optional[datetime]]:
    """Retorna ``(is_activated, activation_at)`` de forma determinística."""
    if first_round_at is None:
        return False, None
    activation_at = compute_activation_at(first_round_at)
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None or ref_now.utcoffset() is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)
    else:
        ref_now = ref_now.astimezone(timezone.utc)
    return ref_now >= activation_at, activation_at


def _normalize_datetime_token(raw_token: str) -> Tuple[datetime, str]:
    token = raw_token.strip()
    if len(token) == 10 and re.fullmatch(r"\d{4}-\d{2}-\d{2}", token):
        parsed_date = date.fromisoformat(token)
        return datetime(parsed_date.year, parsed_date.month, parsed_date.day, tzinfo=timezone.utc), "date_only"

    tz_match = re.search(r"(Z|[+-]\d{2}:\d{2})$", token, re.I)
    if not tz_match:
        raise RosterParseError(f"Data/hora sem fuso explícito: '{token}'.")
    orig_tz = tz_match.group(1).upper()
    iso_text = token[:-1] + "+00:00" if orig_tz == "Z" else token
    try:
        parsed_dt = datetime.fromisoformat(iso_text)
    except ValueError as exc:
        raise RosterParseError(f"Data/hora inválida no calendário: '{token}'.") from exc
    return parsed_dt.astimezone(timezone.utc), orig_tz


def _extract_page_season(html_text: str, series: str) -> Optional[int]:
    title_match = re.search(r"<title>[^<]*\b(20\d{2})\b[^<]*</title>", html_text, re.I)
    if title_match:
        return int(title_match.group(1))
    h1_match = re.search(r"<h1[^>]*>[^<]*\b(20\d{2})\b[^<]*</h1>", html_text, re.I)
    if h1_match:
        return int(h1_match.group(1))
    cloud_match = re.search(rf"/common/{re.escape(series)}/(20\d{{2}})/", html_text, re.I)
    if cloud_match:
        return int(cloud_match.group(1))
    return None


def parse_f1_calendar_first_round(
    html_text: str,
    *,
    expected_season: int,
    source_url: str,
    collected_at: str,
) -> Optional[FirstRoundInfo]:
    """Extrai a primeira etapa oficial do calendário F1 (excluindo pré-temporada)."""
    if not html_text or not html_text.strip():
        raise RosterParseError("HTML do calendário F1 está vazio.")

    if re.search(r"\bFormula\s+[23]\b", html_text, re.I) and not re.search(
        r"\bFormula\s+(?:1|One)\b", html_text, re.I
    ):
        raise RosterParseError("Calendário retornado pertence a outra categoria (não F1).")

    page_season = _extract_page_season(html_text, "f1")
    if page_season is not None and page_season != expected_season:
        raise RosterParseError(
            f"Temporada divergente no calendário F1: esperado {expected_season}, encontrado {page_season}."
        )

    # Tenta blocos estruturados com data/hora ISO explícita (`data-start-utc` ou `<time datetime="...">`)
    structured_rounds: List[Tuple[datetime, str, str, str]] = []
    block_re = re.compile(
        r'<a[^>]*href="[^"]*/en/racing/(\d{4})/([a-z0-9-]+)"[^>]*>(.*?)</a>',
        re.S | re.I,
    )
    for match in block_re.finditer(html_text):
        yr_str, slug, inner = match.groups()
        yr = int(yr_str)
        if yr != expected_season:
            raise RosterParseError(
                f"Temporada divergente no calendário F1: link aponta para {yr}, esperado {expected_season}."
            )
        if _TESTING_RE.search(slug) or _TESTING_RE.search(inner):
            continue
        iso_m = _ISO_DT_RE.search(inner)
        if iso_m:
            raw_tok = iso_m.group(1)
            dt_utc, orig_tz = _normalize_datetime_token(raw_tok)
            if dt_utc.year != expected_season:
                raise RosterParseError(
                    f"Data da primeira etapa F1 ({dt_utc.year}) diverge da temporada {expected_season}."
                )
            title_clean = html_lib.unescape(re.sub(r"<[^>]+>", " ", inner)).strip()
            title_clean = re.sub(r"\s+", " ", title_clean)
            structured_rounds.append((dt_utc, title_clean or slug.replace("-", " ").title(), raw_tok, orig_tz))

    if structured_rounds:
        structured_rounds.sort(key=lambda item: item[0])
        dt_utc, r_name, raw_tok, orig_tz = structured_rounds[0]
        return FirstRoundInfo(
            series="f1",
            season=expected_season,
            round_name=r_name[:160],
            first_round_at=dt_utc,
            activation_at=compute_activation_at(dt_utc),
            source="formula1.com",
            source_url=source_url,
            collected_at=collected_at,
            original_datetime_str=raw_tok,
            original_timezone=orig_tz,
        )

    # Fallback para parser padrão de app.f1site (sem datas de pré-temporada)
    entries = parse_schedule(html_text)
    if not entries:
        if re.search(r"to be announced|tbd|coming soon|em breve", html_text, re.I):
            return None
        if not block_re.search(html_text):
            raise RosterParseError("Formato HTML inesperado no calendário F1.")
        return None

    first = entries[0]
    if first["weekend_start"].year != expected_season:
        raise RosterParseError(
            f"Temporada divergente no calendário F1: etapa em {first['weekend_start'].year}."
        )
    dt_utc = datetime(
        first["weekend_start"].year,
        first["weekend_start"].month,
        first["weekend_start"].day,
        tzinfo=timezone.utc,
    )
    return FirstRoundInfo(
        series="f1",
        season=expected_season,
        round_name=(first.get("country") or first.get("slug") or "Round 1")[:160],
        first_round_at=dt_utc,
        activation_at=compute_activation_at(dt_utc),
        source="formula1.com",
        source_url=source_url,
        collected_at=collected_at,
        original_datetime_str=first["weekend_start"].isoformat(),
        original_timezone="date_only",
    )


def parse_f2_f3_calendar_first_round(
    html_text: str,
    *,
    series: str,
    expected_season: int,
    source_url: str,
    collected_at: str,
) -> Optional[FirstRoundInfo]:
    """Extrai a primeira etapa oficial do calendário F2 ou F3 (excluindo testes)."""
    if not html_text or not html_text.strip():
        raise RosterParseError(f"HTML do calendário {series.upper()} está vazio.")

    expected_label = "Formula 2" if series == "f2" else "Formula 3"
    other_label = "Formula 3" if series == "f2" else "Formula 2"
    if re.search(rf"\b{other_label}\b", html_text, re.I) and not re.search(
        rf"\b{expected_label}\b", html_text, re.I
    ):
        raise RosterParseError(
            f"Calendário incompatível: conteúdo de {other_label} retornado para {series.upper()}."
        )

    page_season = _extract_page_season(html_text, series)
    if page_season is not None and page_season != expected_season:
        raise RosterParseError(
            f"Temporada divergente no calendário {series.upper()}: "
            f"esperado {expected_season}, encontrado {page_season}."
        )

    card_re = re.compile(
        r'<(?:div|article|li|a)[^>]*class="[^"]*(?:calendar|event|round|race)[^"]*"[^>]*>(.*?)</(?:div|article|li|a)>',
        re.S | re.I,
    )
    matches = list(card_re.finditer(html_text))
    if not matches:
        if re.search(r"to be announced|tbd|not yet published|coming soon", html_text, re.I):
            return None
        raise RosterParseError(
            f"Formato HTML inesperado no calendário {series.upper()}: blocos de etapas não encontrados."
        )

    rounds: List[Tuple[datetime, str, str, str]] = []
    for m in matches:
        block = m.group(1)
        plain = html_lib.unescape(re.sub(r"<[^>]+>", " ", block))
        plain = re.sub(r"\s+", " ", plain).strip()
        if not plain or _TESTING_RE.search(plain):
            continue

        iso_m = _ISO_DT_RE.search(block)
        if iso_m:
            raw_tok = iso_m.group(1)
            dt_utc, orig_tz = _normalize_datetime_token(raw_tok)
        else:
            date_m = _TEXT_DATE_RE.search(plain)
            if not date_m:
                continue
            day_num = int(date_m.group(1))
            month_num = MONTHS[date_m.group(2).upper()]
            yr = int(date_m.group(3)) if date_m.group(3) else (page_season or expected_season)
            try:
                parsed_date = date(yr, month_num, day_num)
            except ValueError as exc:
                raise RosterParseError(f"Data inválida no calendário {series.upper()}: '{plain}'.") from exc
            dt_utc = datetime(parsed_date.year, parsed_date.month, parsed_date.day, tzinfo=timezone.utc)
            raw_tok = parsed_date.isoformat()
            orig_tz = "date_only"

        if dt_utc.year != expected_season:
            raise RosterParseError(
                f"Data de etapa {series.upper()} ({dt_utc.year}) diverge da temporada {expected_season}."
            )

        name_match = re.search(r'data-round-name="([^"]+)"', block, re.I)
        round_name = (
            html_lib.unescape(name_match.group(1)).strip()
            if name_match
            else re.sub(r"\d{4}-\d{2}-\d{2}.*$", "", plain).strip() or f"{series.upper()} Round 1"
        )
        rounds.append((dt_utc, round_name[:160], raw_tok, orig_tz))

    if not rounds:
        return None

    rounds.sort(key=lambda item: item[0])
    dt_utc, r_name, raw_tok, orig_tz = rounds[0]
    return FirstRoundInfo(
        series=series,
        season=expected_season,
        round_name=r_name,
        first_round_at=dt_utc,
        activation_at=compute_activation_at(dt_utc),
        source=f"official-{series}-calendar",
        source_url=source_url,
        collected_at=collected_at,
        original_datetime_str=raw_tok,
        original_timezone=orig_tz,
    )


def calendar_url_for_series(series: str, season: int) -> str:
    norm = (series or "").strip().lower()
    if norm == "f1":
        return F1_CALENDAR_URL.format(season=season)
    if norm == "f2":
        return F2_CALENDAR_URL
    if norm == "f3":
        return F3_CALENDAR_URL
    raise ValueError(f"Categoria não suportada para calendário: '{series}'.")


def check_season_calendar(
    series: str,
    season: int,
    *,
    fetcher: TextFetcher = default_fetch_text,
    now: Optional[datetime] = None,
    timeout: float = 10.0,
) -> CalendarCheckOutcome:
    """Consulta calendário oficial de uma categoria e calcula ativação T-30."""
    norm = (series or "").strip().lower()
    checked_at_dt = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
    checked_at = checked_at_dt.isoformat()

    try:
        url = calendar_url_for_series(norm, season)
        html_text = fetcher(url, timeout)
        if not html_text or not html_text.strip():
            raise RosterFetchError(
                f"Resposta vazia ao consultar calendário de {norm.upper()}",
                reason="empty_response",
                url=url,
            )
        if norm == "f1":
            first_round = parse_f1_calendar_first_round(
                html_text,
                expected_season=season,
                source_url=url,
                collected_at=checked_at,
            )
        else:
            first_round = parse_f2_f3_calendar_first_round(
                html_text,
                series=norm,
                expected_season=season,
                source_url=url,
                collected_at=checked_at,
            )
    except RosterFetchError as exc:
        return CalendarCheckOutcome(
            series=norm,
            season=season,
            calendar_status=CALENDAR_STATUS_UNAVAILABLE,
            is_activated=False,
            checked_at=checked_at,
            error_type=type(exc).__name__,
            error_message=str(exc),
        )
    except RosterCollectionError as exc:
        return CalendarCheckOutcome(
            series=norm,
            season=season,
            calendar_status=CALENDAR_STATUS_INVALID,
            is_activated=False,
            checked_at=checked_at,
            error_type=type(exc).__name__,
            error_message=str(exc),
        )
    except Exception as exc:
        wrapped = wrap_unexpected_fetch_error(exc, calendar_url_for_series(norm, season) if norm in ("f1", "f2", "f3") else "")
        return CalendarCheckOutcome(
            series=norm,
            season=season,
            calendar_status=CALENDAR_STATUS_UNAVAILABLE,
            is_activated=False,
            checked_at=checked_at,
            error_type=type(wrapped).__name__,
            error_message=str(wrapped),
        )

    if first_round is None:
        return CalendarCheckOutcome(
            series=norm,
            season=season,
            calendar_status=CALENDAR_STATUS_PENDING,
            is_activated=False,
            checked_at=checked_at,
        )

    is_activated, activation_at = evaluate_t30_activation(
        first_round.first_round_at,
        now=checked_at_dt,
    )
    return CalendarCheckOutcome(
        series=norm,
        season=season,
        calendar_status=CALENDAR_STATUS_CONFIRMED,
        is_activated=is_activated,
        checked_at=checked_at,
        first_round=first_round,
        activation_at=activation_at,
    )


def sync_season_calendar_state(
    series: str,
    season: int,
    *,
    fetcher: TextFetcher = default_fetch_text,
    now: Optional[datetime] = None,
    timeout: float = 10.0,
) -> CalendarCheckOutcome:
    """Consulta o calendário e persiste o estado T-30 em ``SeasonSyncState``."""
    outcome = check_season_calendar(series, season, fetcher=fetcher, now=now, timeout=timeout)
    norm = (series or "").strip().lower()
    checked_dt = datetime.fromisoformat(outcome.checked_at)

    state = SeasonSyncState.query.filter_by(series=norm, season=season).first()
    if state is None:
        state = SeasonSyncState(series=norm, season=season, sync_status="pending")
        db.session.add(state)

    state.calendar_status = outcome.calendar_status
    state.calendar_checked_at = checked_dt
    state.calendar_url = calendar_url_for_series(norm, season) if norm in ("f1", "f2", "f3") else None

    if outcome.first_round is not None:
        state.first_round_name = outcome.first_round.round_name
        state.first_round_at = outcome.first_round.first_round_at
        state.first_round_source_tz = outcome.first_round.original_timezone
        state.activation_at = outcome.first_round.activation_at
        state.calendar_source = outcome.first_round.source
        state.calendar_url = outcome.first_round.source_url
    elif outcome.calendar_status == CALENDAR_STATUS_PENDING:
        state.first_round_name = None
        state.first_round_at = None
        state.first_round_source_tz = None
        state.activation_at = None

    db.session.commit()
    return outcome


def sync_all_calendars_t30(
    season: int,
    *,
    series_list: Iterable[str] = ("f1", "f2", "f3"),
    fetcher: TextFetcher = default_fetch_text,
    now: Optional[datetime] = None,
    persist: bool = True,
    timeout: float = 10.0,
) -> Dict[str, CalendarCheckOutcome]:
    """Verifica calendários e calcula T-30 isoladamente para F1, F2 e F3."""
    results: Dict[str, CalendarCheckOutcome] = {}
    for series in series_list:
        norm = (series or "").strip().lower()
        if persist:
            results[norm] = sync_season_calendar_state(
                norm, season, fetcher=fetcher, now=now, timeout=timeout
            )
        else:
            results[norm] = check_season_calendar(
                norm, season, fetcher=fetcher, now=now, timeout=timeout
            )
    return results
