"""Motor central de validação, integridade e hash canônico de elencos (F1, F2, F3)."""

from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from dataclasses import asdict, dataclass, field
from typing import TYPE_CHECKING, Dict, Iterable, List, Optional, Sequence, Set

from .contracts import CollectedRoster, CollectionOutcome, ValidationResult
from .http_client import utc_now_iso

if TYPE_CHECKING:
    from .calendar import CalendarCheckOutcome

VALID_SERIES = frozenset({"f1", "f2", "f3"})

VALIDATION_STATUS_APPROVED = "approved"
VALIDATION_STATUS_REJECTED = "rejected"
VALIDATION_STATUS_INCOMPLETE = "incomplete"
VALIDATION_STATUS_PENDING = "pending"
VALIDATION_STATUS_UNAVAILABLE = "unavailable"

_UNANNOUNCED_SEAT_RE = re.compile(
    r"^(?:tbd|tba|tbc|to\s+be\s+(?:announced|confirmed)|unconfirmed|vacant|empty|slot\s*\d*)$",
    re.I,
)


@dataclass(frozen=True)
class RosterValidationReport:
    series: str
    season: int
    status: str
    is_approved: bool
    errors: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)
    observed_teams_count: int = 0
    observed_drivers_count: int = 0
    expected_teams_count: Optional[int] = None
    expected_drivers_count: Optional[int] = None
    sources_consulted: List[str] = field(default_factory=list)
    validated_at: str = ""
    content_hash: str = ""
    reason: str = ""

    def to_dict(self) -> Dict[str, object]:
        return asdict(self)


def normalize_key(value: str) -> str:
    nfd = unicodedata.normalize("NFD", value or "")
    ascii_text = nfd.encode("ascii", "ignore").decode("ascii")
    return re.sub(r"\s+", " ", ascii_text).strip().lower()


def is_unannounced_placeholder(name: str) -> bool:
    cleaned = re.sub(r"\s+", " ", (name or "")).strip()
    if not cleaned:
        return True
    return bool(_UNANNOUNCED_SEAT_RE.match(cleaned))


def compute_roster_hash(roster: CollectedRoster) -> str:
    canonical = {
        "series": roster.series,
        "season": roster.season,
        "teams": sorted(
            (
                {
                    "canonical_name": t.canonical_name,
                    "name": t.name,
                    "engine_manufacturer": t.engine_manufacturer,
                }
                for t in roster.teams
            ),
            key=lambda item: normalize_key(item["canonical_name"]),
        ),
        "drivers": sorted(
            (
                {
                    "full_name": d.full_name,
                    "canonical_team_name": d.canonical_team_name,
                    "number": d.number,
                    "code": d.code,
                }
                for d in roster.drivers
            ),
            key=lambda item: normalize_key(item["full_name"]),
        ),
    }
    encoded = json.dumps(canonical, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def _compare_official_sources(
    primary: CollectedRoster,
    secondary: CollectedRoster,
) -> List[str]:
    if not secondary.is_official:
        return []
    errors: List[str] = []
    if secondary.season != primary.season or secondary.series != primary.series:
        errors.append(
            f"Divergência entre fontes oficiais: fonte '{secondary.source}' "
            f"retornou {secondary.series}/{secondary.season} vs {primary.series}/{primary.season}."
        )
        return errors

    primary_teams = {normalize_key(t.canonical_name or t.name) for t in primary.teams}
    secondary_teams = {normalize_key(t.canonical_name or t.name) for t in secondary.teams}
    if primary_teams != secondary_teams:
        errors.append(
            f"Divergência de equipes entre fontes oficiais ('{primary.source}' vs '{secondary.source}')."
        )

    primary_drivers = {
        (normalize_key(d.full_name), normalize_key(d.canonical_team_name or d.team_name))
        for d in primary.drivers
    }
    secondary_drivers = {
        (normalize_key(d.full_name), normalize_key(d.canonical_team_name or d.team_name))
        for d in secondary.drivers
    }
    if primary_drivers != secondary_drivers:
        errors.append(
            f"Divergência de pilotos/associações entre fontes oficiais ('{primary.source}' vs '{secondary.source}')."
        )
    return errors


def evaluate_roster_validation(
    roster: Optional[CollectedRoster],
    *,
    expected_series: str,
    expected_season: int,
    calendar_outcome: Optional["CalendarCheckOutcome"] = None,
    expected_teams_count: Optional[int] = None,
    expected_drivers_count: Optional[int] = None,
    secondary_official_roster: Optional[CollectedRoster] = None,
    fetch_error: Optional[str] = None,
    error_type: Optional[str] = None,
    validated_at: Optional[str] = None,
) -> RosterValidationReport:
    """Motor central determinístico de validação de elencos por categoria e temporada."""
    norm_series = (expected_series or "").strip().lower()
    ts = validated_at or utc_now_iso()
    sources: List[str] = []
    if roster and roster.source:
        sources.append(roster.source)
    if calendar_outcome and calendar_outcome.first_round:
        sources.append(calendar_outcome.first_round.source)
    if secondary_official_roster and secondary_official_roster.source:
        sources.append(secondary_official_roster.source)
    sources = list(dict.fromkeys(sources))

    eff_expected_teams = expected_teams_count if expected_teams_count is not None else (
        roster.expected_team_count if roster else None
    )
    eff_expected_drivers = expected_drivers_count if expected_drivers_count is not None else (
        roster.metadata.get("expected_drivers_count") if (roster and isinstance(roster.metadata, dict)) else None
    )

    if error_type == "RosterFetchError" or (fetch_error and roster is None and error_type != "RosterParseError"):
        msg = fetch_error or "Fonte oficial indisponível."
        return RosterValidationReport(
            series=norm_series,
            season=expected_season,
            status=VALIDATION_STATUS_UNAVAILABLE,
            is_approved=False,
            errors=[msg],
            expected_teams_count=eff_expected_teams,
            expected_drivers_count=eff_expected_drivers,
            sources_consulted=sources,
            validated_at=ts,
            reason=f"Fonte oficial indisponível: {msg}",
        )

    if roster is None:
        if error_type == "RosterParseError":
            msg = fetch_error or "Erro de parsing na fonte oficial."
            return RosterValidationReport(
                series=norm_series,
                season=expected_season,
                status=VALIDATION_STATUS_REJECTED,
                is_approved=False,
                errors=[msg],
                expected_teams_count=eff_expected_teams,
                expected_drivers_count=eff_expected_drivers,
                sources_consulted=sources,
                validated_at=ts,
                reason=f"Dados inválidos ou formato incompatível: {msg}",
            )
        return RosterValidationReport(
            series=norm_series,
            season=expected_season,
            status=VALIDATION_STATUS_PENDING,
            is_approved=False,
            errors=[],
            expected_teams_count=eff_expected_teams,
            expected_drivers_count=eff_expected_drivers,
            sources_consulted=sources,
            validated_at=ts,
            reason="Ainda não existem informações oficiais suficientes.",
        )

    rejected_errors: List[str] = []
    incomplete_errors: List[str] = []
    warnings: List[str] = []

    if norm_series not in VALID_SERIES:
        rejected_errors.append(f"Categoria inválida solicitada: '{expected_series}'.")

    if (roster.series or "").strip().lower() != norm_series:
        rejected_errors.append(
            f"Categoria divergente: esperado '{norm_series}', obtido '{roster.series}'."
        )

    if roster.season != expected_season:
        rejected_errors.append(
            f"Temporada divergente: esperado {expected_season}, obtido {roster.season}."
        )

    if roster.raw_season is not None and roster.raw_season != expected_season:
        rejected_errors.append(
            f"Temporada da fonte incompatível: esperado {expected_season}, encontrado {roster.raw_season}."
        )

    if not roster.is_official:
        rejected_errors.append("Fonte não oficial não pode autorizar publicação de elenco.")

    if not roster.source or not roster.source.strip():
        rejected_errors.append("Identificação da fonte ausente.")

    if not roster.source_url or not roster.source_url.strip():
        rejected_errors.append("URL de origem ausente.")

    if not roster.teams:
        incomplete_errors.append("Lista de equipes vazia ou incompleta.")

    if not roster.drivers:
        incomplete_errors.append("Lista de pilotos vazia ou incompleta.")

    team_keys: Set[str] = set()
    for team in roster.teams:
        team_label = (team.canonical_name or team.name or "").strip()
        if not team_label:
            incomplete_errors.append("Equipe com nome ausente.")
            continue
        if is_unannounced_placeholder(team_label):
            incomplete_errors.append(f"Equipe ainda não anunciada: '{team_label}'.")
            continue
        key = normalize_key(team_label)
        if key in team_keys:
            rejected_errors.append(f"Equipe duplicada detectada: '{team_label}'.")
        else:
            team_keys.add(key)

    driver_keys: Set[str] = set()
    seen_numbers: Dict[int, str] = {}
    for driver in roster.drivers:
        full_name = (driver.full_name or "").strip()
        if not full_name:
            incomplete_errors.append("Piloto com nome essencial ausente.")
            continue
        if is_unannounced_placeholder(full_name):
            incomplete_errors.append(f"Vaga de piloto ainda não anunciada: '{full_name}'.")
            continue

        d_key = normalize_key(full_name)
        if d_key in driver_keys:
            rejected_errors.append(f"Piloto duplicado detectado: '{full_name}'.")
        else:
            driver_keys.add(d_key)

        team_ref = (driver.canonical_team_name or driver.team_name or "").strip()
        if not team_ref:
            rejected_errors.append(f"Piloto '{full_name}' sem equipe associada.")
        elif team_keys and normalize_key(team_ref) not in team_keys:
            rejected_errors.append(
                f"Associação piloto-equipe inválida: '{full_name}' -> '{team_ref}' ausente das equipes coletadas."
            )

        if driver.number is None:
            warnings.append(f"Piloto '{full_name}' ainda sem número oficial confirmado.")
        else:
            if driver.number <= 0 or driver.number > 999:
                rejected_errors.append(
                    f"Número de piloto inválido para '{full_name}': {driver.number}."
                )
            elif driver.number in seen_numbers:
                rejected_errors.append(
                    f"Número duplicado ({driver.number}) entre '{seen_numbers[driver.number]}' e '{full_name}'."
                )
            else:
                seen_numbers[driver.number] = full_name

    if eff_expected_teams is not None and len(roster.teams) != eff_expected_teams:
        incomplete_errors.append(
            f"Quantidade de equipes divergente da referência oficial da temporada: "
            f"esperado {eff_expected_teams}, obtido {len(roster.teams)}."
        )

    if eff_expected_drivers is not None and len(roster.drivers) != eff_expected_drivers:
        incomplete_errors.append(
            f"Quantidade de pilotos divergente da referência oficial da temporada: "
            f"esperado {eff_expected_drivers}, obtido {len(roster.drivers)}."
        )

    if secondary_official_roster is not None:
        rejected_errors.extend(_compare_official_sources(roster, secondary_official_roster))

    if calendar_outcome is not None:
        if calendar_outcome.calendar_status == "invalid":
            rejected_errors.append(
                calendar_outcome.error_message or "Calendário oficial inválido ou divergente."
            )

    content_hash = compute_roster_hash(roster)
    all_errors = [*rejected_errors, *incomplete_errors]

    if rejected_errors:
        return RosterValidationReport(
            series=norm_series,
            season=expected_season,
            status=VALIDATION_STATUS_REJECTED,
            is_approved=False,
            errors=all_errors,
            warnings=warnings,
            observed_teams_count=len(roster.teams),
            observed_drivers_count=len(roster.drivers),
            expected_teams_count=eff_expected_teams,
            expected_drivers_count=eff_expected_drivers,
            sources_consulted=sources,
            validated_at=ts,
            content_hash=content_hash,
            reason=rejected_errors[0],
        )

    if calendar_outcome is not None and calendar_outcome.calendar_status == "unavailable":
        msg = calendar_outcome.error_message or "Calendário oficial indisponível."
        return RosterValidationReport(
            series=norm_series,
            season=expected_season,
            status=VALIDATION_STATUS_UNAVAILABLE,
            is_approved=False,
            errors=[msg, *all_errors],
            warnings=warnings,
            observed_teams_count=len(roster.teams),
            observed_drivers_count=len(roster.drivers),
            expected_teams_count=eff_expected_teams,
            expected_drivers_count=eff_expected_drivers,
            sources_consulted=sources,
            validated_at=ts,
            content_hash=content_hash,
            reason=msg,
        )

    if incomplete_errors:
        return RosterValidationReport(
            series=norm_series,
            season=expected_season,
            status=VALIDATION_STATUS_INCOMPLETE,
            is_approved=False,
            errors=incomplete_errors,
            warnings=warnings,
            observed_teams_count=len(roster.teams),
            observed_drivers_count=len(roster.drivers),
            expected_teams_count=eff_expected_teams,
            expected_drivers_count=eff_expected_drivers,
            sources_consulted=sources,
            validated_at=ts,
            content_hash=content_hash,
            reason=incomplete_errors[0],
        )

    if calendar_outcome is not None and calendar_outcome.calendar_status == "pending":
        return RosterValidationReport(
            series=norm_series,
            season=expected_season,
            status=VALIDATION_STATUS_PENDING,
            is_approved=False,
            errors=[],
            warnings=warnings,
            observed_teams_count=len(roster.teams),
            observed_drivers_count=len(roster.drivers),
            expected_teams_count=eff_expected_teams,
            expected_drivers_count=eff_expected_drivers,
            sources_consulted=sources,
            validated_at=ts,
            content_hash=content_hash,
            reason="Calendário oficial da temporada ainda está pendente de confirmação.",
        )

    return RosterValidationReport(
        series=norm_series,
        season=expected_season,
        status=VALIDATION_STATUS_APPROVED,
        is_approved=True,
        errors=[],
        warnings=warnings,
        observed_teams_count=len(roster.teams),
        observed_drivers_count=len(roster.drivers),
        expected_teams_count=eff_expected_teams,
        expected_drivers_count=eff_expected_drivers,
        sources_consulted=sources,
        validated_at=ts,
        content_hash=content_hash,
        reason="Elenco oficial completo e íntegro para publicação futura.",
    )


def evaluate_collection_outcome(
    outcome: CollectionOutcome,
    *,
    calendar_outcome: Optional["CalendarCheckOutcome"] = None,
    expected_teams_count: Optional[int] = None,
    expected_drivers_count: Optional[int] = None,
    secondary_official_roster: Optional[CollectedRoster] = None,
    validated_at: Optional[str] = None,
) -> RosterValidationReport:
    """Avalia um ``CollectionOutcome`` completo retornando ``RosterValidationReport``."""
    return evaluate_roster_validation(
        outcome.roster,
        expected_series=outcome.series,
        expected_season=outcome.season,
        calendar_outcome=calendar_outcome,
        expected_teams_count=expected_teams_count,
        expected_drivers_count=expected_drivers_count,
        secondary_official_roster=secondary_official_roster,
        fetch_error=outcome.error_message if not outcome.ok else None,
        error_type=outcome.error_type if not outcome.ok else None,
        validated_at=validated_at,
    )


def evaluate_all_rosters(
    outcomes: Dict[str, CollectionOutcome],
    *,
    calendars: Optional[Dict[str, "CalendarCheckOutcome"]] = None,
    expected_counts: Optional[Dict[str, Dict[str, int]]] = None,
    validated_at: Optional[str] = None,
) -> Dict[str, RosterValidationReport]:
    """Avalia independentemente todas as categorias coletadas (F1, F2, F3)."""
    reports: Dict[str, RosterValidationReport] = {}
    for series, outcome in outcomes.items():
        counts = (expected_counts or {}).get(series) or {}
        reports[series] = evaluate_collection_outcome(
            outcome,
            calendar_outcome=(calendars or {}).get(series),
            expected_teams_count=counts.get("teams"),
            expected_drivers_count=counts.get("drivers"),
            validated_at=validated_at,
        )
    return reports


def validate_collected_roster(
    roster: CollectedRoster,
    *,
    expected_series: str,
    expected_season: int,
) -> ValidationResult:
    """Mantém compatibilidade com a Fase 3 delegando ao motor central."""
    report = evaluate_roster_validation(
        roster,
        expected_series=expected_series,
        expected_season=expected_season,
    )
    return ValidationResult(
        is_valid=report.is_approved,
        errors=report.errors,
        warnings=report.warnings,
        content_hash=report.content_hash,
    )
