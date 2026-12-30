from flask import Blueprint, jsonify, request

from sqlalchemy import case, func, or_

from ..extensions import db
from ..models import Driver, Race, RaceResult, Team
from ..roster_collection.consumption import (
    get_published_roster_snapshot,
    get_roster_availability_state,
    serialize_published_drivers,
)
from .admin import admin_required
from .driver_photos import resolve_driver_season_photos
from .helpers import (
    ApiError,
    commit_unique,
    get_or_404,
    paginate,
    pagination_args,
    parse_int,
    parse_json_body,
    parse_season_arg,
    validate_fields,
)

bp = Blueprint("drivers", __name__)

ALLOWED_FIELDS = {
    "first_name",
    "last_name",
    "code",
    "permanent_number",
    "nationality",
    "team_id",
}


def _get_f2_f3_drivers(series, team_id=None, season=None):
    from app.f2_f3_roster import get_f2_f3_drivers
    return get_f2_f3_drivers(series, season=season, team_id=team_id)


def _check_team(team_id):
    if team_id is not None and db.session.get(Team, team_id) is None:
        raise ApiError("Equipe informada nao existe")


def _check_uniques(driver, data):
    code = data.get("code")
    if code:
        existing = Driver.query.filter_by(code=code).first()
        if existing and existing.id != driver.id:
            raise ApiError(f"Codigo '{code}' ja esta em uso por outro piloto", 409)
    # permanent_number pode repetir entre eras (Vettel #5, Bortoleto #5),
    # entao nao ha verificacao de unicidade para o numero.


@bp.get("/drivers")
def list_drivers():
    """
    Lista pilotos
    ---
    tags:
      - Drivers
    parameters:
      - in: query
        name: page
        schema:
          type: integer
          default: 1
        description: Pagina
      - in: query
        name: per_page
        schema:
          type: integer
          default: 10
          maximum: 50
        description: Itens por pagina
      - in: query
        name: team_id
        schema:
          type: integer
        description: >-
          Filtra por equipe: inclui pilotos que hoje estao na equipe
          e tambem quem ja correu por ela em qualquer temporada
      - in: query
        name: season
        schema:
          type: integer
        description: Filtra por temporada (pilotos com resultado naquele ano)
    responses:
      200:
        description: Lista paginada de pilotos
        content:
          application/json:
            schema:
              type: object
              properties:
                data:
                  type: array
                  items:
                    $ref: '#/components/schemas/Driver'
                meta:
                  $ref: '#/components/schemas/Meta'
    """

    series_param = request.args.get("series")
    series = series_param.lower() if series_param else None
    season = parse_season_arg()
    team_id = parse_int(request.args.get("team_id"), "team_id")

    if series in ("f1", "f2", "f3") and season is not None:
        published_snap = get_published_roster_snapshot(series, season)
        if published_snap is not None:
            page, per_page = pagination_args()
            items = serialize_published_drivers(published_snap, team_id=team_id)
            total = len(items)
            pages = (total + per_page - 1) // per_page if total > 0 else 0
            start = (page - 1) * per_page
            end = start + per_page
            return jsonify({
                "data": items[start:end],
                "meta": {
                    "page": page,
                    "per_page": per_page,
                    "total": total,
                    "pages": pages,
                    "roster_status": "published",
                    "roster_source": published_snap.source,
                },
            })

    if series in ("f2", "f3"):
        page, per_page = pagination_args()
        items = _get_f2_f3_drivers(series, team_id=team_id, season=season)
        total = len(items)
        pages = (total + per_page - 1) // per_page if total > 0 else 0
        start = (page - 1) * per_page
        end = start + per_page
        meta = {
            "page": page,
            "per_page": per_page,
            "total": total,
            "pages": pages,
        }
        if season is not None and total == 0:
            meta.update(get_roster_availability_state(series, season))
        return jsonify({
            "data": items[start:end],
            "meta": meta,
        })

    if series == "f1" and season is not None:
        from ..models import SeasonSyncState

        has_race_results = (
            db.session.query(RaceResult.id)
            .join(Race, RaceResult.race_id == Race.id)
            .filter(Race.series == "f1", Race.season == season)
            .first()
            is not None
        )
        sync_state = SeasonSyncState.query.filter_by(series="f1", season=season).first()
        if not has_race_results and (
            season > 2027 or (sync_state is not None and sync_state.published_snapshot_id is None)
        ):
            page, per_page = pagination_args()
            meta = {
                "page": page,
                "per_page": per_page,
                "total": 0,
                "pages": 0,
                **get_roster_availability_state("f1", season),
            }
            return jsonify({"data": [], "meta": meta})

    query = Driver.query
    if series:
        query = query.filter_by(series=series)
    team_id = parse_int(request.args.get("team_id"), "team_id")
    season = parse_season_arg()

    if season:
        if series == "f1" and season == 2026:
            f1_2026_ids = [34, 39, 36, 238, 13, 46, 32, 1, 35, 9, 20, 29, 31, 49, 27, 43, 236, 47, 45, 48, 237, 18]
            query = query.filter(Driver.id.in_(f1_2026_ids))
            if team_id:
                query = query.filter(Driver.team_id == team_id)
            order_case = case(*[(Driver.id == d_id, idx) for idx, d_id in enumerate(f1_2026_ids)], else_=99)
            query = query.order_by(order_case)
        elif series == "f1" and season == 2027:
            haas_team = Team.query.filter(
                Team.series == "f1",
                func.lower(Team.name).like("%haas%"),
            ).first()
            camara = Driver.query.filter(
                or_(
                    Driver.id == 826,
                    func.lower(Driver.last_name).in_(["camara", "câmara"]),
                )
            ).first()
            # Mantem os 20 pilotos das demais equipes do grid sem excluir nenhum outro piloto,
            # e substitui a dupla da Haas (Ocon/Bearman) exclusivamente por Rafael Camara.
            f1_2027_non_haas_ids = [
                34, 39, 36, 238, 13, 46, 32, 1, 35, 9,
                20, 29, 31, 49, 236, 47, 45, 48, 237, 18,
            ]
            race_2027_ids = [
                row[0]
                for row in (
                    db.session.query(RaceResult.driver_id)
                    .join(Race, RaceResult.race_id == Race.id)
                    .filter(Race.season == 2027, Race.series == "f1")
                    .distinct()
                    .all()
                )
            ]
            excluded_haas_ids = {27, 43}
            if haas_team:
                haas_driver_ids = [
                    row[0]
                    for row in db.session.query(Driver.id)
                    .filter(Driver.team_id == haas_team.id)
                    .all()
                ]
                excluded_haas_ids.update(haas_driver_ids)
            if camara:
                excluded_haas_ids.discard(camara.id)

            f1_2027_ids = list(f1_2027_non_haas_ids)
            if camara and camara.id not in f1_2027_ids:
                f1_2027_ids.insert(14, camara.id)
            for d_id in race_2027_ids:
                if d_id not in excluded_haas_ids and d_id not in f1_2027_ids:
                    f1_2027_ids.append(d_id)

            if team_id:
                if haas_team and team_id == haas_team.id:
                    query = query.filter(Driver.id == camara.id) if camara else query.filter(Driver.id == -1)
                else:
                    query = query.filter(
                        Driver.id.in_(f1_2027_ids),
                        Driver.team_id == team_id,
                    )
                    if camara:
                        query = query.filter(Driver.id != camara.id)
            else:
                query = query.filter(Driver.id.in_(f1_2027_ids))
            order_case = case(*[(Driver.id == d_id, idx) for idx, d_id in enumerate(f1_2027_ids)], else_=99)
            query = query.order_by(order_case)
        else:
            season_sq_query = (
                db.session.query(RaceResult.driver_id)
                .join(Race, RaceResult.race_id == Race.id)
                .filter(Race.season == season)
            )
            if series:
                season_sq_query = season_sq_query.filter(Race.series == series)
            if team_id:
                season_sq_query = season_sq_query.filter(RaceResult.team_id == team_id)
            season_sq = season_sq_query.distinct()
            query = query.filter(Driver.id.in_(season_sq))
            query = query.order_by(Driver.last_name, Driver.first_name)
    else:
        if team_id:
            raced_sq = db.session.query(RaceResult.driver_id).filter(
                RaceResult.team_id == team_id
            )
            query = query.filter(
                or_(
                    Driver.team_id == team_id,
                    Driver.id.in_(raced_sq),
                )
            )
        query = query.order_by(Driver.last_name, Driver.first_name)

    result = paginate(query, Driver.to_dict)
    if season:
        latest = (
            db.session.query(
                RaceResult.driver_id.label("driver_id"),
                func.max(RaceResult.id).label("result_id"),
            )
            .join(Race, RaceResult.race_id == Race.id)
            .filter(Race.season == season)
            .group_by(RaceResult.driver_id)
            .subquery()
        )
        team_rows = (
            db.session.query(RaceResult.driver_id, RaceResult.team_id, Team.name)
            .join(latest, latest.c.result_id == RaceResult.id)
            .outerjoin(Team, Team.id == RaceResult.team_id)
            .all()
        )
        team_by_driver = {driver_id: (t_id, name) for driver_id, t_id, name in team_rows}
        haas_team_2027 = (
            Team.query.filter(
                Team.series == "f1",
                func.lower(Team.name).like("%haas%"),
            ).first()
            if (season == 2027 and series == "f1")
            else None
        )
        driver_teams = {}
        drivers_by_id = {}
        for row in result["data"]:
            d_id = row["id"]
            if season in (2026, 2027) and series == "f1":
                d = db.session.get(Driver, d_id)
                drivers_by_id[d_id] = d
                is_camara_2027 = (
                    season == 2027
                    and haas_team_2027 is not None
                    and d is not None
                    and (d.id == 826 or (d.last_name or "").lower() in ("camara", "câmara"))
                )
                if is_camara_2027:
                    driver_teams[d_id] = haas_team_2027.name
                elif d and d.team:
                    driver_teams[d_id] = d.team.name
            else:
                _, t_name = team_by_driver.get(d_id, (None, None))
                if t_name:
                    driver_teams[d_id] = t_name

        resolved_photos = resolve_driver_season_photos(
            [(row["id"], row.get("name", ""), row.get("headshot_url")) for row in result["data"]],
            season,
            series=series,
            driver_teams=driver_teams,
        )
        for row in result["data"]:
            if row["id"] in resolved_photos:
                row["headshot_url"] = resolved_photos[row["id"]]
            if season in (2026, 2027) and series == "f1":
                d = drivers_by_id.get(row["id"])
                is_camara_2027 = (
                    season == 2027
                    and haas_team_2027 is not None
                    and d is not None
                    and (d.id == 826 or (d.last_name or "").lower() in ("camara", "câmara"))
                )
                if is_camara_2027:
                    row["team_id"] = haas_team_2027.id
                    row["team_name"] = haas_team_2027.name
                    row["team"] = haas_team_2027.to_dict()
                else:
                    row["team_id"] = d.team_id if d else None
                    row["team_name"] = d.team.name if (d and d.team) else None
                    row["team"] = d.team.to_dict() if (d and d.team) else None
            else:
                t_id, t_name = team_by_driver.get(row["id"], (None, None))
                row["team_id"] = t_id
                row["team_name"] = t_name
                t_obj = db.session.get(Team, t_id) if t_id else None
                row["team"] = t_obj.to_dict() if t_obj else None
    return jsonify(result)


@bp.post("/drivers")
@admin_required
def create_driver():
    """
    Cria piloto
    ---
    tags:
      - Drivers
    requestBody:
      required: true
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/DriverInput'
    responses:
      201:
        description: Piloto criado
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/DriverDetail'
      400:
        description: Corpo invalido ou campos obrigatorios ausentes
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
      409:
        description: Codigo ou numero permanente duplicado
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
    """
    data = parse_json_body()
    validate_fields(data, ALLOWED_FIELDS, required=["first_name", "last_name"])
    data["team_id"] = parse_int(data.get("team_id"), "team_id")
    data["permanent_number"] = parse_int(
        data.get("permanent_number"), "permanent_number"
    )
    _check_team(data["team_id"])

    driver = Driver(
        first_name=data["first_name"],
        last_name=data["last_name"],
        code=data.get("code"),
        permanent_number=data["permanent_number"],
        nationality=data.get("nationality"),
        team_id=data["team_id"],
    )
    _check_uniques(driver, data)
    db.session.add(driver)
    commit_unique("Codigo ou numero permanente ja cadastrado")
    return jsonify(driver.to_dict_detail()), 201


@bp.get("/drivers/<int:driver_id>")
def get_driver(driver_id):
    """
    Detalha piloto
    ---
    tags:
      - Drivers
    parameters:
      - in: path
        name: driver_id
        required: true
        schema:
          type: integer
        description: ID do piloto
    responses:
      200:
        description: Piloto
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/DriverDetail'
      404:
        description: Piloto nao encontrado
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
    """
    series_param = request.args.get("series")
    series = series_param.lower() if series_param else None

    if series in ("f2", "f3"):
        from app.f2_f3_roster import get_f2_f3_teams
        teams_list = get_f2_f3_teams(series)
        for d in _get_f2_f3_drivers(series):
            if d["id"] == driver_id:
                team_obj = next((t for t in teams_list if t["id"] == d.get("team_id")), None)
                detail = dict(d)
                detail["team"] = team_obj
                return jsonify(detail)
        raise ApiError("Piloto nao encontrado", 404)

    driver = db.session.get(Driver, driver_id)
    if driver and (series is None or driver.series == series):
        return jsonify(driver.to_dict_detail())

    if series != "f1":
        from app.f2_f3_roster import get_f2_f3_teams
        for s in ("f2", "f3"):
            teams_list = get_f2_f3_teams(s)
            for d in _get_f2_f3_drivers(s):
                if d["id"] == driver_id:
                    team_obj = next((t for t in teams_list if t["id"] == d.get("team_id")), None)
                    detail = dict(d)
                    detail["team"] = team_obj
                    return jsonify(detail)

    raise ApiError("Piloto nao encontrado", 404)


@bp.put("/drivers/<int:driver_id>")
@admin_required
def update_driver(driver_id):
    """
    Atualiza piloto
    ---
    tags:
      - Drivers
    parameters:
      - in: path
        name: driver_id
        required: true
        schema:
          type: integer
        description: ID do piloto
    requestBody:
      required: true
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/DriverInput'
    responses:
      200:
        description: Piloto atualizado
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/DriverDetail'
      400:
        description: Corpo invalido
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
      404:
        description: Piloto nao encontrado
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
      409:
        description: Codigo ou numero permanente duplicado
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
    """
    driver = get_or_404(Driver, driver_id, "Piloto nao encontrado")
    data = parse_json_body()
    validate_fields(data, ALLOWED_FIELDS)

    if "team_id" in data:
        data["team_id"] = parse_int(data["team_id"], "team_id")
        _check_team(data["team_id"])
    if "permanent_number" in data:
        data["permanent_number"] = parse_int(
            data["permanent_number"], "permanent_number"
        )
    _check_uniques(driver, data)

    for field in ALLOWED_FIELDS & data.keys():
        setattr(driver, field, data[field])
    commit_unique("Codigo ou numero permanente ja cadastrado")
    return jsonify(driver.to_dict_detail())


@bp.delete("/drivers/<int:driver_id>")
@admin_required
def delete_driver(driver_id):
    """
    Remove piloto
    ---
    tags:
      - Drivers
    parameters:
      - in: path
        name: driver_id
        required: true
        schema:
          type: integer
        description: ID do piloto
    responses:
      204:
        description: Piloto removido
      404:
        description: Piloto nao encontrado
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
    """
    driver = get_or_404(Driver, driver_id, "Piloto nao encontrado")
    db.session.delete(driver)
    db.session.commit()
    return "", 204

@bp.get('/drivers/<int:driver_id>/stats')
def get_driver_stats(driver_id):
    from sqlalchemy import func, case
    from ..models import RaceResult
    driver = get_or_404(Driver, driver_id, 'Piloto nao encontrado')
    season = request.args.get('season', type=int)

    stats = db.session.query(
        func.count(RaceResult.id).label('total_races'),
        func.sum(RaceResult.points + func.coalesce(RaceResult.sprint_points, 0)).label('total_points'),
        func.sum(case((RaceResult.position == 1, 1), else_=0)).label('total_wins'),
        func.sum(case((RaceResult.position <= 3, 1), else_=0)).label('total_podiums'),
        func.sum(case((RaceResult.grid == 1, 1), else_=0)).label('total_poles')
    ).filter(RaceResult.driver_id == driver_id, RaceResult.status != 'Dummy').first()

    driver_payload = driver.to_dict()
    driver_teams = {}
    if season is not None:
        from ..models import Race, Team
        if season in (2026, 2027) and (driver.series or 'f1') == 'f1':
            if driver.team:
                driver_teams[driver.id] = driver.team.name
        else:
            latest_team_row = (
                db.session.query(Team.name)
                .join(RaceResult, RaceResult.team_id == Team.id)
                .join(Race, RaceResult.race_id == Race.id)
                .filter(RaceResult.driver_id == driver_id, Race.season == season)
                .order_by(Race.round.desc(), RaceResult.id.desc())
                .first()
            )
            if latest_team_row and latest_team_row[0]:
                driver_teams[driver.id] = latest_team_row[0]

    resolved_photos = resolve_driver_season_photos(
        [(driver.id, driver.full_name, driver.headshot_url)],
        season,
        series=driver.series or 'f1',
        driver_teams=driver_teams or None,
    )
    driver_payload['headshot_url'] = resolved_photos.get(driver.id, driver.headshot_url)

    return jsonify({
        'driver': driver_payload,
        'total_races': int(stats.total_races or 0),
        'total_points': float(stats.total_points or 0),
        'total_wins': int(stats.total_wins or 0),
        'total_podiums': int(stats.total_podiums or 0),
        'total_poles': int(stats.total_poles or 0)
    })
