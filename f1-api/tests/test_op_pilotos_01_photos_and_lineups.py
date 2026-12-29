from datetime import date

from app.extensions import db
from app.models import Driver, DriverSeasonPhoto, Race, RaceResult, Team


def _get_or_create_team(name, **kwargs):
    existing = Team.query.filter_by(name=name, series="f1").first()
    if existing:
        return existing
    team = Team(name=name, series="f1", **kwargs)
    db.session.add(team)
    db.session.flush()
    return team


def _get_or_create_driver(driver_id, first_name, last_name, **kwargs):
    existing = db.session.get(Driver, driver_id)
    if existing:
        for k, v in kwargs.items():
            setattr(existing, k, v)
        return existing
    existing_by_name = Driver.query.filter_by(
        first_name=first_name, last_name=last_name, series="f1"
    ).first()
    if existing_by_name:
        RaceResult.query.filter_by(driver_id=existing_by_name.id).delete()
        DriverSeasonPhoto.query.filter_by(driver_id=existing_by_name.id).delete()
        db.session.delete(existing_by_name)
        db.session.flush()
    driver = Driver(
        id=driver_id,
        first_name=first_name,
        last_name=last_name,
        series="f1",
        **kwargs,
    )
    db.session.add(driver)
    db.session.flush()
    return driver


def test_2026_replaces_highres_legacy_and_outdated_season_photo_while_preserving_history(client, app):
    with app.app_context():
        team_rb = _get_or_create_team("Red Bull Racing", base_country="Austria", engine_manufacturer="Honda", founded_year=2005)
        team_rb_jr = _get_or_create_team("Racing Bulls", base_country="Italy", engine_manufacturer="Honda", founded_year=2024)
        team_audi = _get_or_create_team("Audi", base_country="Germany", engine_manufacturer="Audi", founded_year=2026)
        team_cadillac = _get_or_create_team("Cadillac", base_country="USA", engine_manufacturer="Ferrari", founded_year=2026)

        # URLs antigas em alta resolucao (sem .transform/1col/) e URLs 2025 desatualizadas
        hadjar = _get_or_create_driver(
            46, "Isack", "Hadjar", code="HAD", permanent_number=6, nationality="French",
            team_id=team_rb.id,
            headshot_url="https://media.formula1.com/content/dam/fom-website/drivers/I/ISAHAD01_Isack_Hadjar/isahad01.png",
        )
        lindblad = _get_or_create_driver(
            48, "Arvid", "Lindblad", code="LIN", permanent_number=41, nationality="British",
            team_id=team_rb_jr.id,
            headshot_url="https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/A/ARVLIN01_Arvid_Lindblad/arvlin01.png.transform/1col/image.png",
        )
        hulkenberg = _get_or_create_driver(
            236, "Nico", "Hulkenberg", code="HUL", permanent_number=27, nationality="German",
            team_id=team_audi.id,
            headshot_url="https://media.formula1.com/image/upload/v1740000001/common/f1/2025/kicksauber/nichul01/2025kicksaubernichul01right.webp",
        )
        bortoleto = _get_or_create_driver(
            47, "Gabriel", "Bortoleto", code="BOR", permanent_number=5, nationality="Brazilian",
            team_id=team_audi.id, headshot_url=None,
        )
        perez = _get_or_create_driver(
            237, "Sergio", "Perez", code="PER", permanent_number=11, nationality="Mexican",
            team_id=team_cadillac.id,
            headshot_url="https://media.formula1.com/content/dam/fom-website/drivers/S/SERPER01_Sergio_Perez/serper01.png",
        )
        bottas = _get_or_create_driver(
            18, "Valtteri", "Bottas", code="BOT", permanent_number=77, nationality="Finnish",
            team_id=team_cadillac.id, headshot_url=None,
        )

        # Registro conflitante/desatualizado (rejeitado) para 2026 NAO deve prevalecer
        db.session.add(DriverSeasonPhoto(
            driver_id=hadjar.id,
            season=2026,
            status="rejected",
            photo_url="https://media.formula1.com/image/upload/v1740000001/common/f1/2025/racingbulls/isahad01/2025racingbullsisahad01right.webp",
        ))
        # Registro 2026 com equipe/uniforme incorreto (rejeitado) tambem deve cair no fallback oficial
        db.session.add(DriverSeasonPhoto(
            driver_id=bortoleto.id,
            season=2026,
            status="rejected",
            photo_url="https://media.formula1.com/image/upload/v1740000001/common/f1/2026/kicksauber/gabbor01/2026kicksaubergabbor01right.webp",
        ))
        db.session.add(DriverSeasonPhoto(
            driver_id=hulkenberg.id,
            season=2026,
            status="rejected",
            photo_url="https://media.formula1.com/image/upload/v1740000001/common/f1/2026/haas/nichul01/2026haasnichul01right.webp",
        ))
        # Registro valido 2026 em DriverSeasonPhoto deve ser respeitado
        valid_bottas_2026 = "https://media.formula1.com/image/upload/v1740000001/common/f1/2026/cadillac/valbot01/2026cadillacvalbot01right.webp"
        db.session.add(DriverSeasonPhoto(driver_id=bottas.id, season=2026, photo_url=valid_bottas_2026))
        # Registro historico 2024 permanece intacto
        db.session.add(DriverSeasonPhoto(driver_id=bottas.id, season=2024, photo_url="https://media.formula1.com/legacy/2024/bottas.png"))

        race_2024 = Race(name="Bahrain GP Test", season=2024, round=99, series="f1", date=date(2024, 3, 2))
        db.session.add(race_2024)
        db.session.flush()
        db.session.add(RaceResult(race_id=race_2024.id, driver_id=bottas.id, team_id=team_cadillac.id, position=10, points=1, status="Finished"))
        db.session.commit()

        ids = (hadjar.id, lindblad.id, hulkenberg.id, bortoleto.id, perez.id, bottas.id)

    resp_2026 = client.get("/api/v1/drivers?series=f1&season=2026&per_page=50")
    assert resp_2026.status_code == 200
    by_id = {d["id"]: d for d in resp_2026.get_json()["data"]}
    assert "2026redbullracingisahad01right.webp" in by_id[ids[0]]["headshot_url"]
    assert "2026racingbullsarvlin01right.webp" in by_id[ids[1]]["headshot_url"]
    assert "2026audinichul01right.webp" in by_id[ids[2]]["headshot_url"]
    assert "2026audigabbor01right.webp" in by_id[ids[3]]["headshot_url"]
    assert "2026cadillacserper01right.webp" in by_id[ids[4]]["headshot_url"]
    assert by_id[ids[5]]["headshot_url"] == valid_bottas_2026

    resp_2024 = client.get("/api/v1/drivers?series=f1&season=2024&per_page=50")
    assert resp_2024.status_code == 200
    by_id_2024 = {d["id"]: d for d in resp_2024.get_json()["data"]}
    assert by_id_2024[ids[5]]["headshot_url"] == "https://media.formula1.com/legacy/2024/bottas.png"


def test_2026_ocon_camara_and_full_2027_grid_haas_only_camara(client, app):
    with app.app_context():
        RaceResult.query.delete()
        DriverSeasonPhoto.query.delete()
        Driver.query.delete()
        db.session.flush()
        teams = {
            "McLaren": _get_or_create_team("McLaren", base_country="UK", engine_manufacturer="Mercedes", founded_year=1966),
            "Mercedes": _get_or_create_team("Mercedes", base_country="Germany", engine_manufacturer="Mercedes", founded_year=1954),
            "Red Bull Racing": _get_or_create_team("Red Bull Racing", base_country="Austria", engine_manufacturer="Honda", founded_year=2005),
            "Ferrari": _get_or_create_team("Ferrari", base_country="Italy", engine_manufacturer="Ferrari", founded_year=1950),
            "Williams": _get_or_create_team("Williams", base_country="UK", engine_manufacturer="Mercedes", founded_year=1977),
            "Aston Martin": _get_or_create_team("Aston Martin", base_country="UK", engine_manufacturer="Honda", founded_year=2021),
            "Alpine": _get_or_create_team("Alpine", base_country="France", engine_manufacturer="Mercedes", founded_year=2021),
            "Haas": _get_or_create_team("Haas", base_country="USA", engine_manufacturer="Ferrari", founded_year=2016),
            "Audi": _get_or_create_team("Audi", base_country="Germany", engine_manufacturer="Audi", founded_year=2026),
            "Racing Bulls": _get_or_create_team("Racing Bulls", base_country="Italy", engine_manufacturer="Honda", founded_year=2024),
            "Cadillac": _get_or_create_team("Cadillac", base_country="USA", engine_manufacturer="Ferrari", founded_year=2026),
        }

        full_grid_2026 = [
            (34, "Lando", "Norris", "NOR", 1, "British", "McLaren"),
            (39, "Oscar", "Piastri", "PIA", 81, "Australian", "McLaren"),
            (36, "George", "Russell", "RUS", 63, "British", "Mercedes"),
            (238, "Andrea Kimi", "Antonelli", "ANT", 12, "Italian", "Mercedes"),
            (13, "Max", "Verstappen", "VER", 3, "Dutch", "Red Bull Racing"),
            (46, "Isack", "Hadjar", "HAD", 6, "French", "Red Bull Racing"),
            (32, "Charles", "Leclerc", "LEC", 16, "Monegasque", "Ferrari"),
            (1, "Lewis", "Hamilton", "HAM", 44, "British", "Ferrari"),
            (35, "Alexander", "Albon", "ALB", 23, "Thai", "Williams"),
            (9, "Carlos", "Sainz", "SAI", 55, "Spanish", "Williams"),
            (20, "Fernando", "Alonso", "ALO", 14, "Spanish", "Aston Martin"),
            (29, "Lance", "Stroll", "STR", 18, "Canadian", "Aston Martin"),
            (31, "Pierre", "Gasly", "GAS", 10, "French", "Alpine"),
            (49, "Franco", "Colapinto", "COL", 43, "Argentine", "Alpine"),
            (27, "Esteban", "Ocon", "OCO", 31, "French", "Haas"),
            (43, "Oliver", "Bearman", "BEA", 87, "British", "Haas"),
            (236, "Nico", "Hulkenberg", "HUL", 27, "German", "Audi"),
            (47, "Gabriel", "Bortoleto", "BOR", 5, "Brazilian", "Audi"),
            (45, "Liam", "Lawson", "LAW", 30, "New Zealander", "Racing Bulls"),
            (48, "Arvid", "Lindblad", "LIN", 41, "British", "Racing Bulls"),
            (237, "Sergio", "Perez", "PER", 11, "Mexican", "Cadillac"),
            (18, "Valtteri", "Bottas", "BOT", 77, "Finnish", "Cadillac"),
        ]
        for d_id, fn, ln, code, num, nat, t_name in full_grid_2026:
            _get_or_create_driver(d_id, fn, ln, code=code, permanent_number=num, nationality=nat, team_id=teams[t_name].id)

        camara = _get_or_create_driver(
            826, "Rafael", "Camara", code="CAM", permanent_number=50,
            nationality="Brazilian", team_id=teams["Haas"].id,
            headshot_url="https://media.formula1.com/image/upload/v1740000001/common/f1/2026/haas/rafcam01/2026haasrafcam01right.webp",
        )

        r1 = Race(name="GP 1 Test", season=2026, round=91, series="f1", date=date(2026, 3, 8))
        r2 = Race(name="GP 2 Test", season=2026, round=92, series="f1", date=date(2026, 3, 15))
        db.session.add_all([r1, r2])
        db.session.flush()
        db.session.add_all([
            RaceResult(race_id=r1.id, driver_id=27, team_id=teams["Haas"].id, position=9, points=2, status="Finished"),
            RaceResult(race_id=r2.id, driver_id=camara.id, team_id=teams["Haas"].id, position=11, points=0, status="Finished"),
        ])
        db.session.commit()
        haas_id = teams["Haas"].id

    # 2026 standings preserva Ocon e Rafael Camara; Camara ainda nao tem retrato confirmado com o macacao de 2026.
    st_2026 = client.get("/api/v1/standings/drivers?series=f1&season=2026")
    assert st_2026.status_code == 200
    st_ids = {row["driver_id"]: row for row in st_2026.get_json()["data"]}
    assert 27 in st_ids and 826 in st_ids
    assert "2026haasestoco01right.webp" in st_ids[27]["headshot_url"]
    assert st_ids[826]["headshot_url"] is None

    # 2027 grid completo: 20 pilotos das demais equipes + Rafael Camara (21 no total), sem Ocon
    resp_2027 = client.get("/api/v1/drivers?series=f1&season=2027&per_page=50")
    assert resp_2027.status_code == 200
    data_2027 = resp_2027.get_json()["data"]
    ids_2027 = {d["id"] for d in data_2027}
    expected_non_haas = {34, 39, 36, 238, 13, 46, 32, 1, 35, 9, 20, 29, 31, 49, 236, 47, 45, 48, 237, 18}
    assert expected_non_haas.issubset(ids_2027)
    assert 826 in ids_2027
    assert 27 not in ids_2027
    assert 43 not in ids_2027
    assert len(ids_2027) == 21

    resp_2027_haas = client.get(f"/api/v1/drivers?series=f1&season=2027&team_id={haas_id}&per_page=50")
    assert resp_2027_haas.status_code == 200
    haas_2027 = resp_2027_haas.get_json()["data"]
    assert len(haas_2027) == 1
    assert haas_2027[0]["id"] == 826
    assert haas_2027[0]["headshot_url"] is None


def test_2026_replaces_14_thumbnail_urls_with_official_highres_portraits(client, app):
    with app.app_context():
        RaceResult.query.delete()
        DriverSeasonPhoto.query.delete()
        Driver.query.delete()
        db.session.flush()

        teams = {
            "McLaren": _get_or_create_team("McLaren", base_country="UK", engine_manufacturer="Mercedes", founded_year=1966),
            "Mercedes": _get_or_create_team("Mercedes", base_country="Germany", engine_manufacturer="Mercedes", founded_year=1954),
            "Red Bull Racing": _get_or_create_team("Red Bull Racing", base_country="Austria", engine_manufacturer="Honda", founded_year=2005),
            "Ferrari": _get_or_create_team("Ferrari", base_country="Italy", engine_manufacturer="Ferrari", founded_year=1950),
            "Williams": _get_or_create_team("Williams", base_country="UK", engine_manufacturer="Mercedes", founded_year=1977),
            "Aston Martin": _get_or_create_team("Aston Martin", base_country="UK", engine_manufacturer="Honda", founded_year=2021),
            "Alpine": _get_or_create_team("Alpine", base_country="France", engine_manufacturer="Mercedes", founded_year=2021),
            "Haas": _get_or_create_team("Haas", base_country="USA", engine_manufacturer="Ferrari", founded_year=2016),
            "Racing Bulls": _get_or_create_team("Racing Bulls", base_country="Italy", engine_manufacturer="Honda", founded_year=2024),
        }

        drivers_14 = [
            (34, "Lando", "Norris", "NOR", 1, "British", "McLaren", "2026mclarenlannor01right.webp"),
            (39, "Oscar", "Piastri", "PIA", 81, "Australian", "McLaren", "2026mclarenoscpia01right.webp"),
            (36, "George", "Russell", "RUS", 63, "British", "Mercedes", "2026mercedesgeorus01right.webp"),
            (238, "Andrea Kimi", "Antonelli", "ANT", 12, "Italian", "Mercedes", "2026mercedesandant01right.webp"),
            (13, "Max", "Verstappen", "VER", 3, "Dutch", "Red Bull Racing", "2026redbullracingmaxver01right.webp"),
            (32, "Charles", "Leclerc", "LEC", 16, "Monegasque", "Ferrari", "2026ferrarichalec01right.webp"),
            (1, "Lewis", "Hamilton", "HAM", 44, "British", "Ferrari", "2026ferrarilewham01right.webp"),
            (35, "Alexander", "Albon", "ALB", 23, "Thai", "Williams", "2026williamsalealb01right.webp"),
            (9, "Carlos", "Sainz", "SAI", 55, "Spanish", "Williams", "2026williamscarsai01right.webp"),
            (20, "Fernando", "Alonso", "ALO", 14, "Spanish", "Aston Martin", "2026astonmartinferalo01right.webp"),
            (29, "Lance", "Stroll", "STR", 18, "Canadian", "Aston Martin", "2026astonmartinlanstr01right.webp"),
            (31, "Pierre", "Gasly", "GAS", 10, "French", "Alpine", "2026alpinepiegas01right.webp"),
            (49, "Franco", "Colapinto", "COL", 43, "Argentine", "Alpine", "2026alpinefracol01right.webp"),
            (43, "Oliver", "Bearman", "BEA", 87, "British", "Haas", "2026haasolibea01right.webp"),
            (45, "Liam", "Lawson", "LAW", 30, "New Zealander", "Racing Bulls", "2026racingbullslialaw01right.webp"),
        ]
        for d_id, fn, ln, code, num, nat, t_name, _ in drivers_14:
            thumb = f"https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/{fn[0]}/{code}_{fn}_{ln}/{code.lower()}.png.transform/1col/image.png"
            _get_or_create_driver(d_id, fn, ln, code=code, permanent_number=num, nationality=nat, team_id=teams[t_name].id, headshot_url=thumb)
            db.session.add(DriverSeasonPhoto(driver_id=d_id, season=2026, status="rejected", photo_url=thumb))
        db.session.commit()

    resp = client.get("/api/v1/drivers?series=f1&season=2026&per_page=50")
    assert resp.status_code == 200
    by_id = {d["id"]: d for d in resp.get_json()["data"]}
    for d_id, _, _, _, _, _, _, expected_file in drivers_14:
        url = by_id[d_id]["headshot_url"]
        assert ".transform/1col/image.png" not in url
        assert expected_file in url
