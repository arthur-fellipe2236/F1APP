"""Orquestração isolada de coleta e validação por categoria (F1, F2, F3)."""

from __future__ import annotations

from typing import Dict, Iterable, List, Optional

from .contracts import CollectionOutcome, RosterCollectionError, SecondarySignal
from .f1_adapter import F1OfficialRosterAdapter
from .f2_f3_adapter import F2OfficialRosterAdapter, F3OfficialRosterAdapter
from .http_client import TextFetcher, default_fetch_text
from .validation import validate_collected_roster


def build_default_adapters(fetcher: TextFetcher = default_fetch_text) -> Dict[str, object]:
    return {
        "f1": F1OfficialRosterAdapter(fetcher=fetcher),
        "f2": F2OfficialRosterAdapter(fetcher=fetcher),
        "f3": F3OfficialRosterAdapter(fetcher=fetcher),
    }


def collect_series_roster(
    series: str,
    season: int,
    *,
    fetcher: TextFetcher = default_fetch_text,
    adapter: Optional[object] = None,
    timeout: float = 10.0,
    include_secondary_signals: bool = False,
) -> CollectionOutcome:
    """Coleta, normaliza e valida uma categoria de forma isolada.

    Falhas de rede, timeout, HTML inesperado ou validação nunca são convertidas em
    snapshot aprovado e não afetam outras categorias.
    """
    norm_series = (series or "").strip().lower()
    target_adapter = adapter or build_default_adapters(fetcher=fetcher).get(norm_series)
    if target_adapter is None:
        return CollectionOutcome(
            series=norm_series,
            season=season,
            ok=False,
            error_type="UnsupportedSeries",
            error_message=f"Categoria não suportada para coleta: '{series}'.",
        )

    secondary_signals: List[SecondarySignal] = []
    if include_secondary_signals and hasattr(target_adapter, "collect_secondary_signals"):
        secondary_signals = target_adapter.collect_secondary_signals(season, timeout=timeout)

    try:
        roster = target_adapter.collect(season, timeout=timeout)
    except RosterCollectionError as exc:
        return CollectionOutcome(
            series=norm_series,
            season=season,
            ok=False,
            error_type=type(exc).__name__,
            error_message=str(exc),
            secondary_signals=secondary_signals,
        )
    except Exception as exc:
        return CollectionOutcome(
            series=norm_series,
            season=season,
            ok=False,
            error_type=type(exc).__name__,
            error_message=f"Erro inesperado na coleta de {norm_series.upper()}: {exc}",
            secondary_signals=secondary_signals,
        )

    validation = validate_collected_roster(
        roster,
        expected_series=norm_series,
        expected_season=season,
    )
    if not validation.is_valid:
        return CollectionOutcome(
            series=norm_series,
            season=season,
            ok=False,
            roster=roster,
            validation=validation,
            error_type="RosterValidationError",
            error_message="; ".join(validation.errors),
            secondary_signals=secondary_signals,
        )

    return CollectionOutcome(
        series=norm_series,
        season=season,
        ok=True,
        roster=roster,
        validation=validation,
        secondary_signals=secondary_signals,
    )


def collect_all_rosters(
    season: int,
    *,
    series_list: Iterable[str] = ("f1", "f2", "f3"),
    fetcher: TextFetcher = default_fetch_text,
    adapters: Optional[Dict[str, object]] = None,
    timeout: float = 10.0,
    include_secondary_signals: bool = False,
) -> Dict[str, CollectionOutcome]:
    """Coleta elencos de F1, F2 e F3 isoladamente por categoria."""
    resolved_adapters = adapters or build_default_adapters(fetcher=fetcher)
    outcomes: Dict[str, CollectionOutcome] = {}
    for series in series_list:
        norm = (series or "").strip().lower()
        outcomes[norm] = collect_series_roster(
            norm,
            season,
            fetcher=fetcher,
            adapter=resolved_adapters.get(norm),
            timeout=timeout,
            include_secondary_signals=include_secondary_signals,
        )
    return outcomes
