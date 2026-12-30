"""Contratos e estruturas normalizadas para coleta oficial de elencos (F1, F2, F3)."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Optional


class RosterCollectionError(Exception):
    """Erro base da camada de coleta e validação de elencos."""


class RosterFetchError(RosterCollectionError):
    """Erro de transporte/HTTP ao consultar fonte externa."""

    def __init__(
        self,
        message: str,
        *,
        reason: str = "network_error",
        status_code: Optional[int] = None,
        url: Optional[str] = None,
    ) -> None:
        super().__init__(message)
        self.reason = reason
        self.status_code = status_code
        self.url = url


class RosterParseError(RosterCollectionError):
    """Erro ao interpretar o formato HTML/JSON retornado pela fonte."""


@dataclass(frozen=True)
class NormalizedTeam:
    name: str
    canonical_name: str
    short_name: Optional[str] = None
    engine_manufacturer: Optional[str] = None
    country: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class NormalizedDriver:
    first_name: str
    last_name: str
    full_name: str
    team_name: str
    canonical_team_name: str
    number: Optional[int] = None
    code: Optional[str] = None
    nationality: Optional[str] = None
    headshot_url: Optional[str] = None
    driver_ref: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class CollectedRoster:
    series: str
    season: int
    source: str
    source_url: str
    collected_at: str
    teams: List[NormalizedTeam] = field(default_factory=list)
    drivers: List[NormalizedDriver] = field(default_factory=list)
    is_official: bool = True
    raw_season: Optional[int] = None
    expected_team_count: Optional[int] = None
    calendar_round_count: Optional[int] = None
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "series": self.series,
            "season": self.season,
            "source": self.source,
            "source_url": self.source_url,
            "collected_at": self.collected_at,
            "is_official": self.is_official,
            "raw_season": self.raw_season,
            "expected_team_count": self.expected_team_count,
            "calendar_round_count": self.calendar_round_count,
            "teams": [t.to_dict() for t in self.teams],
            "drivers": [d.to_dict() for d in self.drivers],
            "metadata": dict(self.metadata),
        }


@dataclass(frozen=True)
class ValidationResult:
    is_valid: bool
    errors: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)
    content_hash: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class SecondarySignal:
    source: str
    source_url: str
    season: int
    series: str
    collected_at: str
    drivers_detected: int
    teams_detected: int
    can_authorize_publication: bool = False

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class CollectionOutcome:
    series: str
    season: int
    ok: bool
    roster: Optional[CollectedRoster] = None
    validation: Optional[ValidationResult] = None
    error_type: Optional[str] = None
    error_message: Optional[str] = None
    secondary_signals: List[SecondarySignal] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "series": self.series,
            "season": self.season,
            "ok": self.ok,
            "roster": self.roster.to_dict() if self.roster else None,
            "validation": self.validation.to_dict() if self.validation else None,
            "error_type": self.error_type,
            "error_message": self.error_message,
            "secondary_signals": [s.to_dict() for s in self.secondary_signals],
        }
