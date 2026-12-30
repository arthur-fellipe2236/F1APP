import importlib.util
import sqlite3
import sys
from pathlib import Path
from unittest.mock import MagicMock

import pytest
import sqlalchemy as sa
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from sqlalchemy.exc import IntegrityError

from app.api.driver_photos import (
    VERIFIED_1950_PORTRAITS,
    resolve_driver_season_photos,
    seed_verified_1950_portraits,
)
from app.extensions import db
from app.models import Driver, DriverSeasonPhoto, Team

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import ingest_driver_portraits as ingest  # noqa: E402


def _make_driver(driver_id, first_name, last_name, series="f1", headshot_url=None):
    existing = db.session.get(Driver, driver_id)
    if existing:
        DriverSeasonPhoto.query.filter_by(driver_id=driver_id).delete()
        existing.first_name = first_name
        existing.last_name = last_name
        existing.series = series
        existing.headshot_url = headshot_url
        db.session.flush()
        return existing
    existing_by_name = Driver.query.filter_by(
        first_name=first_name, last_name=last_name, series=series
    ).first()
    if existing_by_name:
        DriverSeasonPhoto.query.filter_by(driver_id=existing_by_name.id).delete()
        existing_by_name.headshot_url = headshot_url
        db.session.flush()
        return existing_by_name
    d = Driver(
        id=driver_id,
        first_name=first_name,
        last_name=last_name,
        series=series,
        headshot_url=headshot_url,
    )
    db.session.add(d)
    db.session.flush()
    return d


def test_hierarchical_resolution_and_status_blocking(app):
    with app.app_context():
        d = _make_driver(9101, "Charles", "Leclerc", headshot_url="https://example.com/default.jpg")

        # 1. Timeless primary (approved)
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d.id,
                season=None,
                series="f1",
                photo_url="/drivers/leclerc_timeless.jpg",
                is_primary=True,
                status="approved",
            )
        )
        # 2. Season 2025 pending_review primary (must be BLOCKED) and approved alt
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d.id,
                season=2025,
                series="f1",
                photo_url="/drivers/leclerc_2025_pending.jpg",
                is_primary=True,
                status="pending_review",
            )
        )
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d.id,
                season=2025,
                series="f1",
                photo_url="/drivers/leclerc_2025_alt.jpg",
                is_primary=False,
                status="approved",
            )
        )
        # 3. Season 2024 rejected (must be BLOCKED -> falls back to timeless)
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d.id,
                season=2024,
                series="f1",
                photo_url="/drivers/leclerc_2024_rejected.jpg",
                is_primary=True,
                status="rejected",
            )
        )
        db.session.commit()

        # 2025: pending primary blocked -> uses approved 2025 alt
        res_2025 = resolve_driver_season_photos([(d.id, d.full_name, d.headshot_url)], 2025)
        assert res_2025[d.id] == "/drivers/leclerc_2025_alt.jpg"

        # 2024: rejected blocked -> falls back to timeless when allowed
        res_2024 = resolve_driver_season_photos(
            [(d.id, d.full_name, d.headshot_url)], 2024, allow_timeless_fallback=True
        )
        assert res_2024[d.id] == "/drivers/leclerc_timeless.jpg"

        # 2024 strict (no timeless fallback): returns None
        res_2024_strict = resolve_driver_season_photos(
            [(d.id, d.full_name, d.headshot_url)], 2024, allow_timeless_fallback=False
        )
        assert res_2024_strict[d.id] is None


def test_multiple_alternatives_and_single_primary_constraint(app):
    with app.app_context():
        d = _make_driver(9102, "Lando", "Norris")
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d.id,
                season=2025,
                series="f1",
                photo_url="/drivers/norris_primary.jpg",
                is_primary=True,
                status="approved",
            )
        )
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d.id,
                season=2025,
                series="f1",
                photo_url="/drivers/norris_alt1.jpg",
                is_primary=False,
                status="approved",
            )
        )
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d.id,
                season=2025,
                series="f1",
                photo_url="/drivers/norris_alt2.jpg",
                is_primary=False,
                status="approved",
            )
        )
        db.session.commit()

        res = resolve_driver_season_photos([(d.id, d.full_name, None)], 2025)
        assert res[d.id] == "/drivers/norris_primary.jpg"

        # Second primary in same (driver_id, season, series) must violate partial unique index
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d.id,
                season=2025,
                series="f1",
                photo_url="/drivers/norris_primary2.jpg",
                is_primary=True,
                status="approved",
            )
        )
        with pytest.raises(IntegrityError):
            db.session.commit()
        db.session.rollback()


def test_series_isolation_f1_f2_f3(app):
    with app.app_context():
        d_f1 = _make_driver(9103, "Rafael", "Camara", series="f1")
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d_f1.id,
                season=None,
                series="f1",
                photo_url="/drivers/f1_only.jpg",
                is_primary=True,
                status="approved",
            )
        )
        db.session.commit()

        assert resolve_driver_season_photos([(d_f1.id, d_f1.full_name, None)], 2026, series="f2")[d_f1.id] is None
        assert resolve_driver_season_photos([(d_f1.id, d_f1.full_name, None)], 2026, series="f3")[d_f1.id] is None
        assert resolve_driver_season_photos([(d_f1.id, d_f1.full_name, None)], 2025, series="f1")[d_f1.id] == "/drivers/f1_only.jpg"


def test_seed_1950_portraits_and_aliases_and_stats_endpoint(client, app):
    with app.app_context():
        # Cria os 11 pilotos aprovados de 1950 + os 5 sem retrato (Serafini, Whitehead, Chaboud, Manzon, Bonetto)
        drivers_1950 = [
            (9201, "Luigi", "Fagioli"),
            (9202, "Louis", "Rosier"),
            (9203, "Reg", "Parnell"),
            (9204, "Dorino", "Serafini"),
            (9205, "Peter", "Whitehead"),
            (9206, "Prince", "Bira"),
            (9207, "Louis", "Chiron"),
            (9208, "Raymond", "Sommer"),
            (9209, "Philippe", "Étancelin"),
            (9210, "Yves", "Cabantous"),  # alias de Yves Giraud-Cabantous
            (9211, "Eugène", "Chaboud"),
            (9212, "Giuseppe", "Farina"),  # alias de Nino Farina
            (9213, "Robert", "Manzon"),
            (9214, "Juan Manuel", "Fangio"),  # alias de Juan Fangio
            (9215, "Alberto", "Ascari"),
            (9216, "Felice", "Bonetto"),
        ]
        for did, fn, ln in drivers_1950:
            _make_driver(did, fn, ln, series="f1")
        db.session.commit()

        inserted = seed_verified_1950_portraits(db.session)
        db.session.commit()
        assert inserted == len(VERIFIED_1950_PORTRAITS) == 11

        # Idempotente
        assert seed_verified_1950_portraits(db.session) == 0

        # Rosier tem atribuicao CC BY-SA 3.0 nl obrigatória
        rosier_row = DriverSeasonPhoto.query.filter_by(driver_id=9202, season=1950).one()
        assert rosier_row.license == "CC BY-SA 3.0 nl"
        assert rosier_row.attribution_required is True
        assert "Noske" in (rosier_row.author or "")

        # Os 5 nao aprovados/pendentes nao recebem registro automatico
        for excluded_id in (9204, 9205, 9211, 9213, 9216):
            assert DriverSeasonPhoto.query.filter_by(driver_id=excluded_id).count() == 0

    # /api/v1/drivers/<id>/stats?season=1950 usa resolucao centralizada (Cabantous por alias)
    with app.app_context():
        cabantous = Driver.query.filter_by(first_name="Yves", last_name="Cabantous", series="f1").first()
        manzon = Driver.query.filter_by(first_name="Robert", last_name="Manzon", series="f1").first()
        cabantous_id = cabantous.id
        manzon_id = manzon.id

    resp = client.get(f"/api/v1/drivers/{cabantous_id}/stats?season=1950")
    assert resp.status_code == 200
    assert resp.get_json()["driver"]["headshot_url"] == "/drivers/1950/yves_cabantous_1950.jpg"

    resp_manzon = client.get(f"/api/v1/drivers/{manzon_id}/stats?season=1950")
    assert resp_manzon.status_code == 200
    assert resp_manzon.get_json()["driver"]["headshot_url"] is None


def test_alembic_migration_upgrade_downgrade_upgrade(tmp_path):
    db_file = tmp_path / "migration_test.db"
    mig_path = (
        Path(__file__).resolve().parents[1]
        / "migrations"
        / "versions"
        / "f5a1c9d3e820_evolve_driver_season_photos_governance.py"
    )
    spec = importlib.util.spec_from_file_location("mig_f5a1c9d3e820", mig_path)
    mig = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mig)

    engine = sa.create_engine(f"sqlite:///{db_file}")
    with engine.begin() as conn:
        conn.execute(
            sa.text(
                "CREATE TABLE drivers (id INTEGER PRIMARY KEY, first_name VARCHAR(80), last_name VARCHAR(80), series VARCHAR(10))"
            )
        )
        conn.execute(
            sa.text(
                """
                CREATE TABLE driver_season_photos (
                    id INTEGER PRIMARY KEY,
                    driver_id INTEGER NOT NULL REFERENCES drivers(id),
                    season INTEGER NOT NULL,
                    photo_url VARCHAR(300) NOT NULL,
                    CONSTRAINT uq_driver_season_photo UNIQUE (driver_id, season)
                )
                """
            )
        )
        conn.execute(sa.text("INSERT INTO drivers (id, first_name, last_name, series) VALUES (1, 'Nino', 'Farina', 'f1')"))
        conn.execute(sa.text("INSERT INTO driver_season_photos (driver_id, season, photo_url) VALUES (1, 1950, '/drivers/farina.jpg')"))

    def _run_op(fn):
        with engine.begin() as conn:
            ctx = MigrationContext.configure(conn)
            with Operations.context(ctx):
                fn()

    _run_op(mig.upgrade)
    with engine.connect() as conn:
        cols = {row[1] for row in conn.execute(sa.text("PRAGMA table_info(driver_season_photos)")).fetchall()}
        assert {"is_primary", "status", "source_url", "author", "license", "license_url", "attribution_required", "sha256"}.issubset(cols)
        legacy_row = conn.execute(
            sa.text("SELECT photo_url, status, is_primary FROM driver_season_photos WHERE driver_id = 1")
        ).fetchone()
        assert legacy_row == ("/drivers/farina.jpg", "approved", 1)

    _run_op(mig.downgrade)
    with engine.connect() as conn:
        cols_after_down = {row[1] for row in conn.execute(sa.text("PRAGMA table_info(driver_season_photos)")).fetchall()}
        assert "status" not in cols_after_down
        assert "is_primary" not in cols_after_down

    _run_op(mig.upgrade)
    with engine.connect() as conn:
        cols_reup = {row[1] for row in conn.execute(sa.text("PRAGMA table_info(driver_season_photos)")).fetchall()}
        assert "status" in cols_reup
    engine.dispose()


def test_ingest_script_discovery_dedup_and_no_auto_approval():
    session = MagicMock()
    session.headers = {}

    def fake_get(url, params=None, timeout=15, stream=False):
        resp = MagicMock()
        resp.raise_for_status = MagicMock()
        if "en.wikipedia.org" in url:
            title = params["titles"]
            if title == "Yves Giraud-Cabantous":
                resp.json.return_value = {"query": {"pages": {"1": {"pageimage": "Cabantous.jpg"}}}}
            else:
                resp.json.return_value = {"query": {"pages": {"-1": {}}}}
        elif "commons.wikimedia.org" in url:
            resp.json.return_value = {
                "query": {
                    "pages": {
                        "10": {
                            "title": "File:Cabantous.jpg",
                            "imageinfo": [
                                {
                                    "url": "https://upload.wikimedia.org/wikipedia/commons/d/d0/Cabantous.jpg",
                                    "descriptionurl": "https://commons.wikimedia.org/wiki/File:Cabantous.jpg",
                                    "width": 1602,
                                    "height": 1602,
                                    "extmetadata": {
                                        "Artist": {"value": "Agence Rol"},
                                        "LicenseShortName": {"value": "Public domain"},
                                        "LicenseUrl": {"value": ""},
                                        "AttributionRequired": {"value": "false"},
                                        "DateTimeOriginal": {"value": "1930-06-09"},
                                    },
                                }
                            ],
                        }
                    }
                }
            }
        return resp

    session.get.side_effect = fake_get
    candidates = ingest.discover_candidates(
        [
            {"name": "Yves Cabantous", "aliases": ["Yves Giraud-Cabantous"]},
            {"name": "Duplicate Test", "aliases": ["Yves Giraud-Cabantous"]},
        ],
        delay=0.0,
        session=session,
    )
    assert len(candidates) == 2
    assert candidates[0]["status"] == "pending_review"
    assert candidates[0]["duplicate"] is False
    assert candidates[0]["license_conflict"] is False
    assert candidates[1]["status"] == "pending_review"
    assert candidates[1]["duplicate"] is True

    # Licença ausente ou restrita nunca aprova e sinaliza conflito
    status, conflict, _ = ingest.evaluate_license("", "Unknown", "")
    assert status == "pending_review"
    assert conflict is True
    md = ingest.render_markdown_report(candidates)
    assert "pending_review" in md


def test_db_approved_and_timeless_precedence_over_2026_editorial_fallback(app):
    with app.app_context():
        # Piloto presente em VERIFIED_2026_SEASON_PHOTOS
        d = _make_driver(9301, "Lando", "Norris", series="f1")
        # Outro piloto em VERIFIED_2026_SEASON_PHOTOS apenas com foto atemporal (primary + alt)
        d_timeless = _make_driver(9302, "Oscar", "Piastri", series="f1")
        # Piloto em F2/F3 com nome coincidente ao catalogo F1 de 2026
        d_f2 = _make_driver(9303, "Lando", "Norris", series="f2")
        d_f3 = _make_driver(9304, "Oscar", "Piastri", series="f3")

        db.session.add(
            DriverSeasonPhoto(
                driver_id=d.id,
                season=None,
                series="f1",
                photo_url="/drivers/norris_timeless_primary.jpg",
                is_primary=True,
                status="approved",
            )
        )
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d.id,
                season=2026,
                series="f1",
                photo_url="/drivers/norris_2026_approved_db.jpg",
                is_primary=True,
                status="approved",
            )
        )
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d_timeless.id,
                season=None,
                series="f1",
                photo_url="/drivers/piastri_timeless_alt.jpg",
                is_primary=False,
                status="approved",
            )
        )
        db.session.add(
            DriverSeasonPhoto(
                driver_id=d_timeless.id,
                season=None,
                series="f1",
                photo_url="/drivers/piastri_timeless_primary.jpg",
                is_primary=True,
                status="approved",
            )
        )
        db.session.commit()

        # 1. Foto aprovada 2026 do banco prevalece sobre fallback editorial 2026 e sobre atemporal
        res_f1_2026 = resolve_driver_season_photos(
            [(d.id, d.full_name, None), (d_timeless.id, d_timeless.full_name, None)],
            2026,
            series="f1",
            allow_timeless_fallback=True,
        )
        assert res_f1_2026[d.id] == "/drivers/norris_2026_approved_db.jpg"
        # 2. Foto atemporal principal aprovada prevalece sobre alternativa e sobre fallback editorial 2026
        assert res_f1_2026[d_timeless.id] == "/drivers/piastri_timeless_primary.jpg"

        # 3. Sem timeless fallback em 2026: Piastri cai no fallback editorial 2026 de F1
        res_f1_strict = resolve_driver_season_photos(
            [(d_timeless.id, d_timeless.full_name, None)],
            2026,
            series="f1",
            allow_timeless_fallback=False,
        )
        assert "2026mclarenoscpia01right.webp" in (res_f1_strict[d_timeless.id] or "")

        # 4. F2 e F3 nunca recebem o fallback editorial F1 de 2026
        assert resolve_driver_season_photos([(d_f2.id, d_f2.full_name, None)], 2026, series="f2")[d_f2.id] is None
        assert resolve_driver_season_photos([(d_f3.id, d_f3.full_name, None)], 2026, series="f3")[d_f3.id] is None
