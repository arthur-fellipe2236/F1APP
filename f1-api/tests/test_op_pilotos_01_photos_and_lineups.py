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
    existing_by_name = Driver.query.filter_by(first_name=first_name, last_name=last_name, series="f1").first()
    if existing_by_name:
        RaceResult.query.filter_by(driver_id=existing_by_name.id).delete()
        DriverSeasonPhoto.query.filter_by(driver_id=existing_by_name.id).delete()
        db.session.delete(existing_by_name)
        db.session.flush()
    driver = Driver(id=driver_id, first_name=first_name, last_name=last_name, series="f1", **kwargs)
    db.session.add(driver)
    db.session.flush()
    return driver


def test_driver_season_photo_takes_precedence_and_preserves_history(client, app):
    with app.app_context():
        team_rb = _get_or_create_team("Red Bull Racing", base_country="Austria", engine_manufacturer="Honda", founded_year=2005)
        team_rb_jr = _get_or_create_team("Racing Bulls", base_country="Italy", engine_manufacturer="Honda", founded_year=2024)
        team_audi = _get_or_create_team("Audi", base_country="Germany", engine_manufacturer="Audi", founded_year=2026)
        team_cadillac = _get_or_create_team("Cadillac", base_country="USA", engine_manufacturer="Ferrari", founded_year=2026)

        hadjar = _get_or_create_driver(46, "Isack", "Hadjar", code="HAD", permanent_number=6, nationality="French", team_id=team_rb.id, headshot_url="https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/I/ISAHAD01_Isack_Hadjar/isahad01.png.transform/1col/image.png")
        lindblad = _get_or_create_driver(48, "Arvid", "Lindblad", code="LIN", permanent_number=41, nationality="British", team_id=team_rb_jr.id, headshot_url="https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/A/ARVLIN01_Arvid_Lindblad/arvlin01.png.transform/1col/image.png")
        hulkenberg = _get_or_create_driver(236, "Nico", "Hulkenberg", code="HUL", permanent_number=27, nationality="German", team_id=team_audi.id, headshot_url=None)
        bortoleto = _get_or_create_driver(47, "Gabriel", "Bortoleto", code="BOR", permanent_number=5, nationality="Brazilian", team_id=team_audi.id, headshot_url=None)
        perez = _get_or_create_driver(237, "Sergio", "Perez", code="PER", permanent_number=11, nationality="Mexican", team_id=team_cadillac.id, headshot_url=None)
        bottas = _get_or_create_driver(18, "Valtteri", "Bottas", code="BOT", permanent_number=77, nationality="Finnish", team_id=team_cadillac.id, headshot_url=None)

        custom_bottas_2026 = "https://media.formula1.com/image/upload/v1740000001/common/f1/2026/cadillac/valbot01/2026cadillacvalbot01right.webp"
        db.session.add(DriverSeasonPhoto(driver_id=bottas.id, season=2026, photo_url=custom_bottas_2026))
        db.session.add(DriverSeasonPhoto(driver_id=bottas.id, season=2024, photo_url="https://media.formula1.com/legacy/2024/bottas.png"))
        race_2024 = Race(name="Bahrain GP Test", season=2024, round=99, series="f1", date=date(2024, 3, 2))
        db.session.add(race_2024)
        db.session.flush()
        db.session.add(RaceResult(race_id=race_2024.id, driver_id=bottas.id, team_id=team_cadillac.id, position=10, points=1, status="Finished"))
        db.session.commit()
        bottas_id = bottas.id
        hadjar_id, lindblad_id, hulkenberg_id, bortoleto_id, perez_id = hadjar.id, lindblad.id, hulkenberg.id, bortoleto.id, perez.id

    resp_2026 = client.get("/api/v1/drivers?series=f1&season=2026&per_page=50")
    assert resp_2026.status_code == 200
    by_id = {d["id"]: d for d in resp_2026.get_json()["data"]}
    assert "2026redbullracingisahad01right.webp" in by_id[hadjar_id]["headshot_url"]
    assert "2026racingbullsarvlin01right.webp" in by_id[lindblad_id]["headshot_url"]
    assert "2026audinichul01right.webp" in by_id[hulkenberg_id]["headshot_url"]
    assert "2026audigabbor01right.webp" in by_id[bortoleto_id]["headshot_url"]
    assert "2026cadillacserper01right.webp" in by_id[perez_id]["headshot_url"]
    assert by_id[bottas_id]["headshot_url"] == "https://media.formula1.com/image/upload/v1740000001/common/f1/2026/cadillac/valbot01/2026cadillacvalbot01right.webp"

    resp_2024 = client.get("/api/v1/drivers?series=f1&season=2024&per_page=50")
    assert resp_2024.status_code == 200
    by_id_2024 = {d["id"]: d for d in resp_2024.get_json()["data"]}
    assert by_id_2024[bottas_id]["headshot_url"] == "https://media.formula1.com/legacy/2024/bottas.png"


def test_2026_preserves_ocon_and_camara_while_2027_haas_has_only_camara(client, app):
    with app.app_context():
        haas = _get_or_create_team("Haas", base_country="USA", engine_manufacturer="Ferrari", founded_year=2016)
        mclaren = _get_or_create_team("McLaren", base_country="UK", engine_manufacturer="Mercedes", founded_year=1966)

        _get_or_create_driver(34, "Lando", "Norris", code="NOR", permanent_number=1, nationality="British", team_id=mclaren.id)
        ocon = _get_or_create_driver(27, "Esteban", "Ocon", code="OCO", permanent_number=31, nationality="French", team_id=haas.id)
        bearman = _get_or_create_driver(43, "Oliver", "Bearman", code="BEA", permanent_number=87, nationality="British", team_id=haas.id)
        camara = _get_or_create_driver(826, "Rafael", "Camara", code="CAM", permanent_number=50, nationality="Brazilian", team_id=haas.id)

        r1 = Race(name="GP 1 Test", season=2026, round=91, series="f1", date=date(2026, 3, 8))
        r2 = Race(name="GP 2 Test", season=2026, round=92, series="f1", date=date(2026, 3, 15))
        db.session.add_all([r1, r2])
        db.session.flush()
        db.session.add_all([
            RaceResult(race_id=r1.id, driver_id=ocon.id, team_id=haas.id, position=9, points=2, status="Finished"),
            RaceResult(race_id=r2.id, driver_id=camara.id, team_id=haas.id, position=11, points=0, status="Finished"),
        ])
        db.session.commit()
        ocon_id, bearman_id, camara_id, haas_id = ocon.id, bearman.id, camara.id, haas.id

    st_2026 = client.get("/api/v1/standings/drivers?series=f1&season=2026")
    assert st_2026.status_code == 200
    st_ids = {row["driver_id"]: row for row in st_2026.get_json()["data"]}
    assert ocon_id in st_ids
    assert camara_id in st_ids
    assert "2026haasestoco01right.webp" in st_ids[ocon_id]["headshot_url"]
    assert "2026haasrafcam01right.webp" in st_ids[camara_id]["headshot_url"]

    resp_2027 = client.get("/api/v1/drivers?series=f1&season=2027&per_page=50")
    assert resp_2027.status_code == 200
    data_2027 = resp_2027.get_json()["data"]
    ids_2027 = {d["id"] for d in data_2027}
    assert camara_id in ids_2027
    assert ocon_id not in ids_2027
    assert bearman_id not in ids_2027

    resp_2027_haas = client.get(f"/api/v1/drivers?series=f1&season=2027&team_id={haas_id}&per_page=50")
    assert resp_2027_haas.status_code == 200
    haas_2027 = resp_2027_haas.get_json()["data"]
    assert len(haas_2027) == 1
    assert haas_2027[0]["id"] == camara_id
    assert "2026haasrafcam01right.webp" in haas_2027[0]["headshot_url"]
