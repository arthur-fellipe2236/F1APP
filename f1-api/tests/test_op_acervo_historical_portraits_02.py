from pathlib import Path

from app.api.driver_photos import (
    VERIFIED_2026_SEASON_PHOTOS,
    VERIFIED_SEASON_PHOTOS,
    resolve_driver_season_photos,
    seed_verified_season_portraits,
)
from app.extensions import db
from app.models import Driver, DriverSeasonPhoto


def _make_driver(driver_id, first_name, last_name, series="f1"):
    existing = db.session.get(Driver, driver_id)
    if existing:
        DriverSeasonPhoto.query.filter_by(driver_id=driver_id).delete()
        existing.first_name = first_name
        existing.last_name = last_name
        existing.series = series
        db.session.flush()
        return existing
    existing_by_name = Driver.query.filter_by(
        first_name=first_name, last_name=last_name, series=series
    ).first()
    if existing_by_name:
        DriverSeasonPhoto.query.filter_by(driver_id=existing_by_name.id).delete()
        db.session.flush()
        return existing_by_name
    d = Driver(id=driver_id, first_name=first_name, last_name=last_name, series=series)
    db.session.add(d)
    db.session.flush()
    return d


def test_2025_verified_portraits_metadata_and_open_licenses():
    catalog_2025 = VERIFIED_SEASON_PHOTOS[2025]
    assert len(catalog_2025) == 21
    public_root = Path(__file__).resolve().parents[2] / "f1-app" / "public"
    for name, entry in catalog_2025.items():
        assert entry["restricted_editorial"] is False, f"{name} deve ter licenca aberta"
        assert entry["license"].startswith("CC BY") or entry["license"] == "CC0"
        assert entry["author"]
        assert entry["source_url"].startswith("https://commons.wikimedia.org/")
        photo_url = entry["photo_url"]
        assert photo_url.startswith("https://upload.wikimedia.org/") or photo_url.startswith("/drivers/2025/")
        if photo_url.startswith("/drivers/2025/"):
            assert (public_root / photo_url.lstrip("/")).is_file(), f"Arquivo local ausente para {name}: {photo_url}"
        assert entry["width"] > 0 and entry["height"] > 0
        assert entry["team_name"]


def test_2025_seasonal_resolution_team_changes_and_pending_drivers(app):
    with app.app_context():
        norris = _make_driver(9401, "Lando", "Norris", series="f1")
        lawson = _make_driver(9402, "Liam", "Lawson", series="f1")
        tsunoda = _make_driver(9403, "Yuki", "Tsunoda", series="f1")
        hadjar = _make_driver(9404, "Isack", "Hadjar", series="f1")
        russell = _make_driver(9405, "George", "Russell", series="f1")
        bortoleto = _make_driver(9407, "Gabriel", "Bortoleto", series="f1")
        norris_f2 = _make_driver(9406, "Lando", "Norris", series="f2")
        db.session.commit()

        res_2025 = resolve_driver_season_photos(
            [
                (norris.id, norris.full_name, None),
                (lawson.id, lawson.full_name, None),
                (tsunoda.id, tsunoda.full_name, None),
                (hadjar.id, hadjar.full_name, None),
                (russell.id, russell.full_name, None),
                (bortoleto.id, bortoleto.full_name, None),
            ],
            2025,
            series="f1",
            driver_teams={
                norris.id: "McLaren",
                lawson.id: "Racing Bulls",
                tsunoda.id: "Red Bull Racing",
                hadjar.id: "Racing Bulls",
                russell.id: "Mercedes",
                bortoleto.id: "Kick Sauber",
            },
        )
        assert "commons.wikimedia.org" not in (res_2025[norris.id] or "")
        assert "upload.wikimedia.org" in (res_2025[norris.id] or "")
        assert "Liam_Lawson_2025" in (res_2025[lawson.id] or "")
        assert "Yuki_Tsunoda_2025" in (res_2025[tsunoda.id] or "")
        assert "Gabriel_Bortoleto" in (res_2025[bortoleto.id] or "")
        assert res_2025[hadjar.id] == "/drivers/2025/isack_hadjar_2025.jpg"
        assert "upload.wikimedia.org" in (res_2025[russell.id] or "")

        # Se consultado com equipe errada em 2025 (ex: Hadjar como Red Bull Racing), retorna None
        res_hadjar_rbr = resolve_driver_season_photos(
            [(hadjar.id, hadjar.full_name, None)],
            2025,
            series="f1",
            driver_teams={hadjar.id: "Red Bull Racing"},
        )
        assert res_hadjar_rbr[hadjar.id] is None

        # Mudanca de equipe: se Tsunoda for consultado no periodo inicial da Racing Bulls,
        # nao deve exibir foto de uniforme Red Bull Racing.
        res_tsunoda_rb = resolve_driver_season_photos(
            [(tsunoda.id, tsunoda.full_name, None)],
            2025,
            series="f1",
            driver_teams={tsunoda.id: "Racing Bulls"},
        )
        assert res_tsunoda_rb[tsunoda.id] is None

        # Isolamento F2/F3: nunca herda retrato F1 de 2025
        res_f2 = resolve_driver_season_photos(
            [(norris_f2.id, norris_f2.full_name, None)],
            2025,
            series="f2",
        )
        assert res_f2[norris_f2.id] is None

        # Regressao 2026 preservada intacta
        res_2026 = resolve_driver_season_photos(
            [(norris.id, norris.full_name, None)],
            2026,
            series="f1",
        )
        assert res_2026[norris.id] == VERIFIED_2026_SEASON_PHOTOS["lando norris"]


def test_seed_verified_season_portraits_2025_idempotent(app):
    with app.app_context():
        for idx, (fn, ln) in enumerate(
            [
                ("Lando", "Norris"),
                ("Max", "Verstappen"),
                ("Oscar", "Piastri"),
                ("Lewis", "Hamilton"),
                ("Andrea Kimi", "Antonelli"),
                ("Alexander", "Albon"),
                ("Fernando", "Alonso"),
                ("Oliver", "Bearman"),
                ("Liam", "Lawson"),
                ("Lance", "Stroll"),
                ("Yuki", "Tsunoda"),
                ("Gabriel", "Bortoleto"),
                ("George", "Russell"),
                ("Franco", "Colapinto"),
                ("Charles", "Leclerc"),
                ("Carlos", "Sainz"),
                ("Nico", "Hulkenberg"),
                ("Isack", "Hadjar"),
                ("Esteban", "Ocon"),
                ("Pierre", "Gasly"),
                ("Jack", "Doohan"),
            ],
            start=9501,
        ):
            _make_driver(idx, fn, ln, series="f1")
        db.session.commit()

        inserted = seed_verified_season_portraits(db.session, 2025)
        db.session.commit()
        assert inserted == 21
        assert seed_verified_season_portraits(db.session, 2025) == 0
