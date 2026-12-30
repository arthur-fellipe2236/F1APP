from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models import Race, RaceResult, Team
from ..roster_collection.consumption import (
    get_published_roster_snapshot,
    get_roster_availability_state,
    serialize_published_teams,
)
from ..sync import TEAM_ENGINES_BY_SEASON
from .admin import admin_required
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

bp = Blueprint("teams", __name__)

ALLOWED_FIELDS = {"name", "base_city", "base_country", "engine_manufacturer", "founded_year"}


def _get_f2_f3_teams(series, season=None):
    from app.f2_f3_roster import get_f2_f3_teams
    return get_f2_f3_teams(series, season=season)


@bp.get("/teams")
def list_teams():
    """
    Lista equipes
    ---
    tags:
      - Teams
    parameters:
      - in: query
        name: page
        schema:
          type: integer
          default: 1
      - in: query
        name: per_page
        schema:
          type: integer
          default: 10
          maximum: 50
      - in: query
        name: season
        schema:
          type: integer
        description: So equipes com resultado registrado naquela temporada
    responses:
      200:
        description: Lista paginada de equipes
        content:
          application/json:
            schema:
              type: object
              properties:
                data:
                  type: array
                  items:
                    $ref: '#/components/schemas/Team'
                meta:
                  $ref: '#/components/schemas/Meta'
    """

    series_param = request.args.get("series")
    series = series_param.lower() if series_param else None
    season = parse_season_arg()

    if series in ("f1", "f2", "f3") and season is not None:
        published_snap = get_published_roster_snapshot(series, season)
        if published_snap is not None:
            page, per_page = pagination_args()
            items = serialize_published_teams(published_snap)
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
        items = _get_f2_f3_teams(series, season=season)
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

    query = Team.query
    if series:
        query = query.filter_by(series=series)
    season = parse_season_arg()

    def serialize(team):
        data = team.to_dict()
        if season:
            override = TEAM_ENGINES_BY_SEASON.get(team.name, {}).get(season)
            if override:
                data["engine_manufacturer"] = override
        return data

    if season:
        if series == "f1" and season == 2026:
            f1_2026_grid = ["McLaren", "Mercedes", "Red Bull Racing", "Ferrari", "Williams", "Aston Martin", "Alpine", "Haas", "Audi", "Racing Bulls", "Cadillac"]
            query = query.filter(Team.name.in_(f1_2026_grid))
        else:
            raced_sq = (
                db.session.query(RaceResult.team_id)
                .join(Race, RaceResult.race_id == Race.id)
                .filter(
                    Race.season == season,
                    RaceResult.team_id.isnot(None),
                )
                .distinct()
            )
            query = query.filter(Team.id.in_(raced_sq))
            
    query = query.order_by(Team.name)
    return jsonify(paginate(query, serialize))


@bp.post("/teams")
@admin_required
def create_team():
    """
    Cria equipe
    ---
    tags:
      - Teams
    requestBody:
      required: true
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/TeamInput'
    responses:
      201:
        description: Equipe criada
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Team'
      400:
        description: Corpo invalido
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
      409:
        description: Equipe com esse nome ja existe
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
    """
    data = parse_json_body()
    validate_fields(data, ALLOWED_FIELDS, required=["name"])
    if Team.query.filter_by(name=data["name"]).first():
        raise ApiError("Equipe com esse nome ja existe", 409)

    team = Team(**data)
    db.session.add(team)
    commit_unique("Equipe com esse nome ja existe")
    return jsonify(team.to_dict()), 201


@bp.get("/teams/<int:team_id>")
def get_team(team_id):
    """
    Detalha equipe
    ---
    tags:
      - Teams
    parameters:
      - in: path
        name: team_id
        required: true
        schema:
          type: integer
    responses:
      200:
        description: Equipe
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Team'
      404:
        description: Equipe nao encontrada
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
    """
    series_param = request.args.get("series")
    series = series_param.lower() if series_param else None

    if series in ("f2", "f3"):
        for t in _get_f2_f3_teams(series):
            if t["id"] == team_id:
                return jsonify(t)
        raise ApiError("Equipe nao encontrada", 404)

    team = db.session.get(Team, team_id)
    if team and (series is None or team.series == series):
        return jsonify(team.to_dict())

    if series != "f1":
        for s in ("f2", "f3"):
            for t in _get_f2_f3_teams(s):
                if t["id"] == team_id:
                    return jsonify(t)

    raise ApiError("Equipe nao encontrada", 404)


@bp.put("/teams/<int:team_id>")
@admin_required
def update_team(team_id):
    """
    Atualiza equipe
    ---
    tags:
      - Teams
    parameters:
      - in: path
        name: team_id
        required: true
        schema:
          type: integer
    requestBody:
      required: true
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/TeamInput'
    responses:
      200:
        description: Equipe atualizada
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Team'
      400:
        description: Corpo invalido
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
      404:
        description: Equipe nao encontrada
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
      409:
        description: Nome ja em uso
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
    """
    team = get_or_404(Team, team_id, "Equipe nao encontrada")
    data = parse_json_body()
    validate_fields(data, ALLOWED_FIELDS)
    new_name = data.get("name")
    if new_name:
        other = Team.query.filter_by(name=new_name).first()
        if other and other.id != team.id:
            raise ApiError("Equipe com esse nome ja existe", 409)
    for field in ALLOWED_FIELDS & data.keys():
        setattr(team, field, data[field])
    commit_unique("Equipe com esse nome ja existe")
    return jsonify(team.to_dict())


@bp.delete("/teams/<int:team_id>")
@admin_required
def delete_team(team_id):
    """
    Remove equipe
    ---
    tags:
      - Teams
    parameters:
      - in: path
        name: team_id
        required: true
        schema:
          type: integer
    responses:
      204:
        description: Equipe removida
      404:
        description: Equipe nao encontrada
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
    """
    team = get_or_404(Team, team_id, "Equipe nao encontrada")
    for driver in team.drivers:
        driver.team_id = None
    db.session.delete(team)
    db.session.commit()
    return "", 204
