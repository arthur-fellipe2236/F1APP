"""Testes determinísticos do Motor de Validação (OP-SEASON-AUTO.03 Fase 5)."""

from app.roster_collection import (
    CALENDAR_STATUS_CONFIRMED,
    CALENDAR_STATUS_PENDING,
    CALENDAR_STATUS_UNAVAILABLE,
    CalendarCheckOutcome,
    CollectedRoster,
    CollectionOutcome,
    NormalizedDriver,
    NormalizedTeam,
    VALIDATION_STATUS_APPROVED,
    VALIDATION_STATUS_INCOMPLETE,
    VALIDATION_STATUS_PENDING,
    VALIDATION_STATUS_REJECTED,
    VALIDATION_STATUS_UNAVAILABLE,
    compute_roster_hash,
    evaluate_all_rosters,
    evaluate_roster_validation,
)


def _make_roster(
    *,
    series: str = "f2",
    season: int = 2027,
    raw_season: int | None = 2027,
    source: str = "official-f2",
    is_official: bool = True,
    teams: list[NormalizedTeam] | None = None,
    drivers: list[NormalizedDriver] | None = None,
) -> CollectedRoster:
    default_teams = [
        NormalizedTeam(name="Invicta Racing", canonical_name="Invicta Racing"),
        NormalizedTeam(name="Campos Racing", canonical_name="Campos Racing"),
    ]
    default_drivers = [
        NormalizedDriver(
            first_name="Freddie",
            last_name="Slater",
            full_name="Freddie Slater",
            team_name="Invicta Racing",
            canonical_team_name="Invicta Racing",
            number=1,
            headshot_url=None,
        ),
        NormalizedDriver(
            first_name="Ernesto",
            last_name="Rivera",
            full_name="Ernesto Rivera",
            team_name="Campos Racing",
            canonical_team_name="Campos Racing",
            number=5,
            headshot_url=None,
        ),
    ]
    return CollectedRoster(
        series=series,
        season=season,
        raw_season=raw_season,
        source=source,
        source_url=f"https://www.fiaformula2.com/{series}/Teams-and-Drivers",
        collected_at="2027-02-10T00:00:00+00:00",
        is_official=is_official,
        teams=default_teams if teams is None else teams,
        drivers=default_drivers if drivers is None else drivers,
    )


def _confirmed_calendar(series: str = "f2", season: int = 2027) -> CalendarCheckOutcome:
    return CalendarCheckOutcome(
        series=series,
        season=season,
        calendar_status=CALENDAR_STATUS_CONFIRMED,
        is_activated=True,
        checked_at="2027-02-10T00:00:00+00:00",
    )


def test_complete_valid_grid_approved_without_photos_or_logos():
    """Grid completo e válido é aprovado; ausência de fotos/logos não bloqueia."""
    roster = _make_roster()
    report = evaluate_roster_validation(
        roster,
        expected_series="f2",
        expected_season=2027,
        calendar_outcome=_confirmed_calendar("f2", 2027),
        expected_teams_count=2,
        expected_drivers_count=2,
        validated_at="2027-02-10T00:00:00+00:00",
    )
    assert report.status == VALIDATION_STATUS_APPROVED
    assert report.is_approved is True
    assert report.errors == []
    assert report.observed_teams_count == 2
    assert report.observed_drivers_count == 2
    assert report.expected_teams_count == 2
    assert report.expected_drivers_count == 2
    assert "official-f2" in report.sources_consulted
    assert len(report.content_hash) == 64


def test_missing_team_and_missing_driver_marked_incomplete():
    """Equipe ausente ou piloto ausente em relação à referência oficial marca incomplete."""
    roster_missing_team = _make_roster(
        teams=[NormalizedTeam(name="Invicta Racing", canonical_name="Invicta Racing")],
        drivers=[
            NormalizedDriver(
                first_name="Freddie",
                last_name="Slater",
                full_name="Freddie Slater",
                team_name="Invicta Racing",
                canonical_team_name="Invicta Racing",
                number=1,
            )
        ],
    )
    rep_team = evaluate_roster_validation(
        roster_missing_team,
        expected_series="f2",
        expected_season=2027,
        calendar_outcome=_confirmed_calendar(),
        expected_teams_count=2,
        expected_drivers_count=2,
    )
    assert rep_team.status == VALIDATION_STATUS_INCOMPLETE
    assert rep_team.is_approved is False

    roster_missing_driver = _make_roster(
        drivers=[
            NormalizedDriver(
                first_name="Freddie",
                last_name="Slater",
                full_name="Freddie Slater",
                team_name="Invicta Racing",
                canonical_team_name="Invicta Racing",
                number=1,
            )
        ]
    )
    rep_driver = evaluate_roster_validation(
        roster_missing_driver,
        expected_series="f2",
        expected_season=2027,
        calendar_outcome=_confirmed_calendar(),
        expected_teams_count=2,
        expected_drivers_count=2,
    )
    assert rep_driver.status == VALIDATION_STATUS_INCOMPLETE
    assert rep_driver.is_approved is False


def test_unannounced_seat_marked_incomplete():
    """Vaga não anunciada (TBD / TBA / To Be Announced) impede aprovação."""
    roster = _make_roster(
        drivers=[
            NormalizedDriver(
                first_name="Freddie",
                last_name="Slater",
                full_name="Freddie Slater",
                team_name="Invicta Racing",
                canonical_team_name="Invicta Racing",
                number=1,
            ),
            NormalizedDriver(
                first_name="TBA",
                last_name="",
                full_name="TBA",
                team_name="Campos Racing",
                canonical_team_name="Campos Racing",
                number=None,
            ),
        ]
    )
    report = evaluate_roster_validation(
        roster,
        expected_series="f2",
        expected_season=2027,
        calendar_outcome=_confirmed_calendar(),
    )
    assert report.status == VALIDATION_STATUS_INCOMPLETE
    assert report.is_approved is False
    assert any("não anunciada" in e for e in report.errors)


def test_duplicates_numbers_invalid_association_divergent_season_and_non_official_rejected():
    """Duplicidades, número duplicado, associação inválida, temporada divergente e fonte não oficial -> rejected."""
    # 1. Piloto duplicado
    dup_driver = evaluate_roster_validation(
        _make_roster(
            drivers=[
                NormalizedDriver("Freddie", "Slater", "Freddie Slater", "Invicta Racing", "Invicta Racing", number=1),
                NormalizedDriver("Freddie", "Slater", "Freddie Slater", "Campos Racing", "Campos Racing", number=2),
            ]
        ),
        expected_series="f2",
        expected_season=2027,
    )
    assert dup_driver.status == VALIDATION_STATUS_REJECTED

    # 2. Equipe duplicada
    dup_team = evaluate_roster_validation(
        _make_roster(
            teams=[
                NormalizedTeam("Invicta Racing", "Invicta Racing"),
                NormalizedTeam("INVICTA RACING", "Invicta Racing"),
            ],
            drivers=[
                NormalizedDriver("Freddie", "Slater", "Freddie Slater", "Invicta Racing", "Invicta Racing", number=1),
            ],
        ),
        expected_series="f2",
        expected_season=2027,
    )
    assert dup_team.status == VALIDATION_STATUS_REJECTED

    # 3. Número duplicado
    dup_num = evaluate_roster_validation(
        _make_roster(
            drivers=[
                NormalizedDriver("Freddie", "Slater", "Freddie Slater", "Invicta Racing", "Invicta Racing", number=7),
                NormalizedDriver("Ernesto", "Rivera", "Ernesto Rivera", "Campos Racing", "Campos Racing", number=7),
            ]
        ),
        expected_series="f2",
        expected_season=2027,
    )
    assert dup_num.status == VALIDATION_STATUS_REJECTED
    assert any("Número duplicado" in e for e in dup_num.errors)

    # 4. Associação inválida
    bad_assoc = evaluate_roster_validation(
        _make_roster(
            drivers=[
                NormalizedDriver("Freddie", "Slater", "Freddie Slater", "Ghost Team", "Ghost Team", number=1),
            ]
        ),
        expected_series="f2",
        expected_season=2027,
    )
    assert bad_assoc.status == VALIDATION_STATUS_REJECTED

    # 5. Temporada divergente (2026 tratado como 2027)
    divergent = evaluate_roster_validation(
        _make_roster(season=2026, raw_season=2026),
        expected_series="f2",
        expected_season=2027,
    )
    assert divergent.status == VALIDATION_STATUS_REJECTED

    # 6. Fonte não oficial / secundária
    non_official = evaluate_roster_validation(
        _make_roster(source="jolpica-secondary", is_official=False),
        expected_series="f2",
        expected_season=2027,
    )
    assert non_official.status == VALIDATION_STATUS_REJECTED


def test_pending_calendar_and_source_divergence_and_hash_stability():
    """Calendário pendente -> pending; divergência entre fontes -> rejected; hash determinístico."""
    roster = _make_roster()
    pending_cal = CalendarCheckOutcome(
        series="f2",
        season=2027,
        calendar_status=CALENDAR_STATUS_PENDING,
        is_activated=False,
        checked_at="2027-01-15T00:00:00+00:00",
    )
    rep_pending = evaluate_roster_validation(
        roster,
        expected_series="f2",
        expected_season=2027,
        calendar_outcome=pending_cal,
    )
    assert rep_pending.status == VALIDATION_STATUS_PENDING
    assert rep_pending.is_approved is False

    # Divergência entre duas fontes oficiais
    alt_official = _make_roster(
        source="fia-entry-list-alt",
        drivers=[
            NormalizedDriver("Freddie", "Slater", "Freddie Slater", "Invicta Racing", "Invicta Racing", number=1),
            NormalizedDriver("Other", "Driver", "Other Driver", "Campos Racing", "Campos Racing", number=5),
        ],
    )
    rep_div = evaluate_roster_validation(
        roster,
        expected_series="f2",
        expected_season=2027,
        calendar_outcome=_confirmed_calendar(),
        secondary_official_roster=alt_official,
    )
    assert rep_div.status == VALIDATION_STATUS_REJECTED
    assert any("Divergência" in e for e in rep_div.errors)

    # Hash estável para mesma entrada e alterado quando conteúdo muda
    h1 = compute_roster_hash(roster)
    h2 = compute_roster_hash(_make_roster())
    h3 = compute_roster_hash(alt_official)
    assert h1 == h2
    assert h1 != h3


def test_isolated_category_failure_and_recovery_after_incomplete():
    """Falha isolada em F1 não bloqueia F2/F3; recuperação após dados incompletos aprova."""
    outcomes = {
        "f1": CollectionOutcome(
            series="f1",
            season=2027,
            ok=False,
            error_type="RosterFetchError",
            error_message="Timeout F1",
        ),
        "f2": CollectionOutcome(
            series="f2",
            season=2027,
            ok=True,
            roster=_make_roster(series="f2"),
        ),
        "f3": CollectionOutcome(
            series="f3",
            season=2027,
            ok=True,
            roster=_make_roster(
                series="f3",
                source="official-f3",
                drivers=[
                    NormalizedDriver("Freddie", "Slater", "Freddie Slater", "Invicta Racing", "Invicta Racing", number=1),
                ],
            ),
        ),
    }
    calendars = {
        "f1": CalendarCheckOutcome("f1", 2027, CALENDAR_STATUS_UNAVAILABLE, False, "2027-02-10T00:00:00+00:00"),
        "f2": _confirmed_calendar("f2", 2027),
        "f3": _confirmed_calendar("f3", 2027),
    }
    reports = evaluate_all_rosters(
        outcomes,
        calendars=calendars,
        expected_counts={"f2": {"teams": 2, "drivers": 2}, "f3": {"teams": 2, "drivers": 2}},
    )

    assert reports["f1"].status == VALIDATION_STATUS_UNAVAILABLE
    assert reports["f1"].is_approved is False
    assert reports["f2"].status == VALIDATION_STATUS_APPROVED
    assert reports["f2"].is_approved is True
    assert reports["f3"].status == VALIDATION_STATUS_INCOMPLETE
    assert reports["f3"].is_approved is False

    # Recuperação de F3 após completar o piloto faltante
    recovered_f3 = evaluate_roster_validation(
        _make_roster(series="f3", source="official-f3"),
        expected_series="f3",
        expected_season=2027,
        calendar_outcome=_confirmed_calendar("f3", 2027),
        expected_teams_count=2,
        expected_drivers_count=2,
    )
    assert recovered_f3.status == VALIDATION_STATUS_APPROVED
    assert recovered_f3.is_approved is True
