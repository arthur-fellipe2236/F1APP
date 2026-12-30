"""Testes determinísticos de calendário oficial, normalização UTC e ativação T-30 (Fase 4)."""

import importlib.util
from datetime import datetime, timezone
from pathlib import Path

import sqlalchemy as sa
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from sqlalchemy import inspect

from app.extensions import db
from app.models import SeasonSyncState
from app.roster_collection import (
    CALENDAR_STATUS_CONFIRMED,
    CALENDAR_STATUS_INVALID,
    CALENDAR_STATUS_PENDING,
    CALENDAR_STATUS_UNAVAILABLE,
    check_season_calendar,
    compute_activation_at,
    evaluate_t30_activation,
    sync_all_calendars_t30,
    sync_season_calendar_state,
)


def _f1_calendar_html(season: int, *, include_preseason: bool = True, first_race_iso: str = "2027-03-07T04:00:00Z") -> str:
    pre = (
        f'<a href="/en/racing/{season}/pre-season-testing">Pre-Season Testing 19 - 21 FEB</a>'
        if include_preseason
        else ""
    )
    return f"""
    <html>
      <head><title>F1 Schedule {season} - Official Calendar</title></head>
      <body>
        <h1>{season} FIA Formula One World Championship</h1>
        {pre}
        <a href="/en/racing/{season}/australia">
          <span>ROUND 1 Australia</span>
          <time datetime="{first_race_iso}">07 MAR</time>
        </a>
        <a href="/en/racing/{season}/china">
          <span>ROUND 2 China</span>
          <time datetime="{season}-03-14T07:00:00Z">14 MAR</time>
        </a>
      </body>
    </html>
    """


def _f2_f3_calendar_html(
    series_label: str,
    season: int,
    *,
    first_round_name: str = "Melbourne",
    first_round_dt: str = "2027-03-06T14:15:00+11:00",
    include_testing: bool = True,
) -> str:
    test_block = (
        '<div class="calendar-round">Pre-Season Testing Barcelona 2027-02-10T09:00:00Z</div>'
        if include_testing
        else ""
    )
    return f"""
    <html>
      <head><title>{season} {series_label} Calendar</title></head>
      <body>
        <h1>{season} {series_label} Championship Calendar</h1>
        {test_block}
        <div class="calendar-round" data-round-name="{first_round_name}">
          <span>Round 1 {first_round_name}</span>
          <time datetime="{first_round_dt}">{first_round_dt}</time>
        </div>
      </body>
    </html>
    """


def test_different_dates_and_timezone_normalization_for_f1_f2_f3():
    """F1, F2 e F3 com datas e fusos diferentes são normalizados para UTC com T-30 exato."""
    def fake_fetcher(url: str, timeout: float = 10.0) -> str:
        if "formula1.com" in url:
            # +11:00 -> 2027-03-07T04:00:00+00:00 (15:00+11:00)
            return _f1_calendar_html(2027, first_race_iso="2027-03-07T15:00:00+11:00")
        if "fiaformula2.com" in url:
            # +03:00 -> 2027-03-20T11:30:00+00:00 (14:30+03:00)
            return _f2_f3_calendar_html(
                "Formula 2", 2027, first_round_name="Bahrain", first_round_dt="2027-03-20T14:30:00+03:00"
            )
        if "fiaformula3.com" in url:
            # -03:00 -> 2027-04-03T13:00:00+00:00 (10:00-03:00)
            return _f2_f3_calendar_html(
                "Formula 3", 2027, first_round_name="Imola", first_round_dt="2027-04-03T10:00:00-03:00"
            )
        raise AssertionError(f"URL inesperada: {url}")

    now = datetime(2027, 2, 10, 0, 0, 0, tzinfo=timezone.utc)
    outcomes = sync_all_calendars_t30(2027, fetcher=fake_fetcher, now=now, persist=False)

    # F1: 2027-03-07 04:00Z -> T-30 = 2027-02-05 04:00Z -> ativo em 10/02
    assert outcomes["f1"].calendar_status == CALENDAR_STATUS_CONFIRMED
    assert outcomes["f1"].first_round.first_round_at == datetime(2027, 3, 7, 4, 0, tzinfo=timezone.utc)
    assert outcomes["f1"].first_round.original_timezone == "+11:00"
    assert outcomes["f1"].activation_at == datetime(2027, 2, 5, 4, 0, tzinfo=timezone.utc)
    assert outcomes["f1"].is_activated is True

    # F2: 2027-03-20 11:30Z -> T-30 = 2027-02-18 11:30Z -> ainda não ativo em 10/02
    assert outcomes["f2"].calendar_status == CALENDAR_STATUS_CONFIRMED
    assert outcomes["f2"].first_round.first_round_at == datetime(2027, 3, 20, 11, 30, tzinfo=timezone.utc)
    assert outcomes["f2"].first_round.original_timezone == "+03:00"
    assert outcomes["f2"].activation_at == datetime(2027, 2, 18, 11, 30, tzinfo=timezone.utc)
    assert outcomes["f2"].is_activated is False

    # F3: 2027-04-03 13:00Z -> T-30 = 2027-03-04 13:00Z -> ainda não ativo em 10/02
    assert outcomes["f3"].calendar_status == CALENDAR_STATUS_CONFIRMED
    assert outcomes["f3"].first_round.first_round_at == datetime(2027, 4, 3, 13, 0, tzinfo=timezone.utc)
    assert outcomes["f3"].first_round.original_timezone == "-03:00"
    assert outcomes["f3"].activation_at == datetime(2027, 3, 4, 13, 0, tzinfo=timezone.utc)
    assert outcomes["f3"].is_activated is False


def test_t30_boundary_before_equal_and_after():
    """Valida ativação antes, exatamente em T-30 e depois da data de ativação."""
    first_round = datetime(2027, 3, 31, 12, 0, 0, tzinfo=timezone.utc)
    expected_activation = datetime(2027, 3, 1, 12, 0, 0, tzinfo=timezone.utc)
    assert compute_activation_at(first_round) == expected_activation

    before_active, act1 = evaluate_t30_activation(first_round, now=datetime(2027, 3, 1, 11, 59, 59, tzinfo=timezone.utc))
    assert before_active is False
    assert act1 == expected_activation

    exact_active, act2 = evaluate_t30_activation(first_round, now=expected_activation)
    assert exact_active is True
    assert act2 == expected_activation

    after_active, act3 = evaluate_t30_activation(first_round, now=datetime(2027, 3, 2, 0, 0, 0, tzinfo=timezone.utc))
    assert after_active is True
    assert act3 == expected_activation

    none_active, act_none = evaluate_t30_activation(None, now=expected_activation)
    assert none_active is False
    assert act_none is None


def test_pending_unpublished_calendar_and_date_change_recalculates(app):
    """Calendário não publicado fica pendente; mudança de data recalcula ativação e persiste."""
    with app.app_context():
        SeasonSyncState.query.delete()
        db.session.commit()

        unpublished_html = """
        <html><head><title>2027 Formula 2 Calendar</title></head>
        <body><h1>2027 Formula 2 Calendar</h1><p>Calendar to be announced</p></body></html>
        """
        now = datetime(2027, 2, 10, 12, 0, tzinfo=timezone.utc)
        out_pending = sync_season_calendar_state(
            "f2", 2027, fetcher=lambda u, t: unpublished_html, now=now
        )
        assert out_pending.calendar_status == CALENDAR_STATUS_PENDING
        assert out_pending.is_activated is False
        assert out_pending.activation_at is None

        state = SeasonSyncState.query.filter_by(series="f2", season=2027).one()
        assert state.calendar_status == CALENDAR_STATUS_PENDING
        assert state.first_round_at is None
        assert state.activation_at is None

        # Publicação inicial em 2027-03-20 -> T-30 = 2027-02-18
        html_v1 = _f2_f3_calendar_html("Formula 2", 2027, first_round_dt="2027-03-20T10:00:00Z")
        out_v1 = sync_season_calendar_state("f2", 2027, fetcher=lambda u, t: html_v1, now=now)
        assert out_v1.calendar_status == CALENDAR_STATUS_CONFIRMED
        assert out_v1.activation_at == datetime(2027, 2, 18, 10, 0, tzinfo=timezone.utc)
        assert out_v1.is_activated is False

        # Alteração oficial da primeira etapa para 2027-03-07 -> T-30 recalcula para 2027-02-05 (agora ativo!)
        html_v2 = _f2_f3_calendar_html("Formula 2", 2027, first_round_dt="2027-03-07T10:00:00Z")
        out_v2 = sync_season_calendar_state("f2", 2027, fetcher=lambda u, t: html_v2, now=now)
        assert out_v2.calendar_status == CALENDAR_STATUS_CONFIRMED
        assert out_v2.activation_at == datetime(2027, 2, 5, 10, 0, tzinfo=timezone.utc)
        assert out_v2.is_activated is True

        state_updated = SeasonSyncState.query.filter_by(series="f2", season=2027).one()
        assert state_updated.activation_at.replace(tzinfo=timezone.utc) == datetime(2027, 2, 5, 10, 0, tzinfo=timezone.utc)
        assert "Melbourne" in (state_updated.first_round_name or "")
        assert state_updated.to_dict()["calendar_status"] == CALENDAR_STATUS_CONFIRMED

        SeasonSyncState.query.delete()
        db.session.commit()


def test_divergent_season_wrong_category_and_invalid_dates():
    """Rejeita temporada divergente, categoria errada, data inválida e resposta incompleta."""
    # 1. Temporada divergente (2026 em vez de 2027)
    stale_f1 = _f1_calendar_html(2026, first_race_iso="2026-03-08T04:00:00Z")
    out_stale = check_season_calendar("f1", 2027, fetcher=lambda u, t: stale_f1)
    assert out_stale.calendar_status == CALENDAR_STATUS_INVALID
    assert out_stale.is_activated is False

    # 2. Categoria incorreta (HTML de Formula 3 ao consultar F2)
    wrong_cat = _f2_f3_calendar_html("Formula 3", 2027)
    out_wrong_cat = check_season_calendar("f2", 2027, fetcher=lambda u, t: wrong_cat)
    assert out_wrong_cat.calendar_status == CALENDAR_STATUS_INVALID
    assert out_wrong_cat.is_activated is False

    # 3. Data inválida (2027-02-30)
    bad_date = _f2_f3_calendar_html("Formula 2", 2027, first_round_dt="2027-02-30T10:00:00Z")
    out_bad_date = check_season_calendar("f2", 2027, fetcher=lambda u, t: bad_date)
    assert out_bad_date.calendar_status == CALENDAR_STATUS_INVALID
    assert out_bad_date.is_activated is False

    # 4. Formato inesperado / resposta incompleta
    broken = "<html><body><div>Sem calendário</div></body></html>"
    out_broken = check_season_calendar("f3", 2027, fetcher=lambda u, t: broken)
    assert out_broken.calendar_status == CALENDAR_STATUS_INVALID


def test_unavailable_timeout_and_isolation_between_categories(app):
    """Indisponibilidade e timeout não ativam T-30 nem bloqueiam outras categorias."""
    with app.app_context():
        SeasonSyncState.query.delete()
        db.session.commit()

        def fake_fetcher(url: str, timeout: float = 10.0) -> str:
            if "formula1.com" in url:
                raise TimeoutError("F1 calendar timeout")
            if "fiaformula2.com" in url:
                return _f2_f3_calendar_html("Formula 2", 2027, first_round_dt="2027-03-07T10:00:00Z")
            if "fiaformula3.com" in url:
                return "   "  # resposta vazia
            return ""

        now = datetime(2027, 2, 10, 12, 0, tzinfo=timezone.utc)
        outcomes = sync_all_calendars_t30(2027, fetcher=fake_fetcher, now=now, persist=True)

        assert outcomes["f1"].calendar_status == CALENDAR_STATUS_UNAVAILABLE
        assert outcomes["f1"].is_activated is False

        assert outcomes["f2"].calendar_status == CALENDAR_STATUS_CONFIRMED
        assert outcomes["f2"].is_activated is True

        assert outcomes["f3"].calendar_status == CALENDAR_STATUS_UNAVAILABLE
        assert outcomes["f3"].is_activated is False

        SeasonSyncState.query.delete()
        db.session.commit()


def test_migration_b8d2f4a1c309_upgrade_and_downgrade():
    """Valida upgrade e downgrade da migration b8d2f4a1c309 sobre a7c4e1b9d203."""
    versions_dir = Path(__file__).resolve().parents[1] / "migrations" / "versions"
    spec_prev = importlib.util.spec_from_file_location(
        "mig_a7c4", versions_dir / "a7c4e1b9d203_add_season_roster_orchestration_tables.py"
    )
    mod_prev = importlib.util.module_from_spec(spec_prev)
    spec_prev.loader.exec_module(mod_prev)

    spec_curr = importlib.util.spec_from_file_location(
        "mig_b8d2", versions_dir / "b8d2f4a1c309_add_calendar_t30_fields_to_season_sync_state.py"
    )
    mod_curr = importlib.util.module_from_spec(spec_curr)
    spec_curr.loader.exec_module(mod_curr)

    assert mod_curr.revision == "b8d2f4a1c309"
    assert mod_curr.down_revision == "a7c4e1b9d203"

    engine = sa.create_engine("sqlite:///:memory:")
    with engine.connect() as conn:
        ctx = MigrationContext.configure(conn)
        with Operations.context(ctx):
            mod_prev.upgrade()
            mod_curr.upgrade()

        cols = {c["name"] for c in inspect(conn).get_columns("season_sync_states")}
        assert {
            "calendar_status",
            "first_round_name",
            "first_round_at",
            "first_round_source_tz",
            "activation_at",
            "calendar_source",
            "calendar_url",
            "calendar_checked_at",
        }.issubset(cols)

        with Operations.context(ctx):
            mod_curr.downgrade()

        cols_after = {c["name"] for c in inspect(conn).get_columns("season_sync_states")}
        assert "activation_at" not in cols_after
        assert "calendar_status" not in cols_after
