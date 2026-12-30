from ..extensions import db


class Team(db.Model):
    __tablename__ = "teams"
    __table_args__ = (db.UniqueConstraint("name", "series", name="uq_team_name_series"),)

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False, index=True)
    series = db.Column(db.String(10), default="f1", index=True)
    base_city = db.Column(db.String(80))
    base_country = db.Column(db.String(80))
    engine_manufacturer = db.Column(db.String(80))
    founded_year = db.Column(db.Integer)

    drivers = db.relationship("Driver", back_populates="team", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "series": self.series,
            "base_city": self.base_city,
            "base_country": self.base_country,
            "engine_manufacturer": self.engine_manufacturer,
            "founded_year": self.founded_year,
        }


class Driver(db.Model):
    __tablename__ = "drivers"
    __table_args__ = (db.UniqueConstraint("first_name", "last_name", "series", name="uq_driver_name_series"),)

    id = db.Column(db.Integer, primary_key=True)
    first_name = db.Column(db.String(80), nullable=False)
    last_name = db.Column(db.String(80), nullable=False, index=True)
    code = db.Column(db.String(3))
    series = db.Column(db.String(10), default="f1", index=True)
    permanent_number = db.Column(db.Integer)
    nationality = db.Column(db.String(80))
    headshot_url = db.Column(db.String(300))
    team_id = db.Column(db.Integer, db.ForeignKey("teams.id"))

    team = db.relationship("Team", back_populates="drivers")
    results = db.relationship(
        "RaceResult",
        back_populates="driver",
        cascade="all, delete-orphan",
        lazy="select",
    )

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}"

    def to_dict(self):
        return {
            "id": self.id,
            "first_name": self.first_name,
            "last_name": self.last_name,
            "name": self.full_name,
            "code": self.code,
            "series": self.series,
            "permanent_number": self.permanent_number,
            "nationality": self.nationality,
            "headshot_url": self.headshot_url,
            "team_id": self.team_id,
        }

    def to_dict_detail(self):
        data = self.to_dict()
        data["team"] = self.team.to_dict() if self.team else None
        return data


class Circuit(db.Model):
    __tablename__ = "circuits"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False, index=True)
    series = db.Column(db.String(10), default="f1", index=True)
    city = db.Column(db.String(80))
    country = db.Column(db.String(80))
    length_km = db.Column(db.Float)
    laps = db.Column(db.Integer)

    races = db.relationship("Race", back_populates="circuit", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "series": self.series,
            "city": self.city,
            "country": self.country,
            "length_km": self.length_km,
            "laps": self.laps,
        }


class Race(db.Model):
    __tablename__ = "races"
    __table_args__ = (
        db.UniqueConstraint("season", "round", "series", name="uq_race_season_round_series"),
    )

    id = db.Column(db.Integer, primary_key=True)
    season = db.Column(db.Integer, nullable=False, index=True)
    series = db.Column(db.String(10), default="f1", index=True)
    round = db.Column(db.Integer, nullable=False)
    name = db.Column(db.String(120), nullable=False)
    date = db.Column(db.Date)
    circuit_id = db.Column(db.Integer, db.ForeignKey("circuits.id"))

    circuit = db.relationship("Circuit", back_populates="races")
    results = db.relationship(
        "RaceResult",
        back_populates="race",
        cascade="all, delete-orphan",
        lazy="select",
    )

    def to_dict(self):
        return {
            "id": self.id,
            "season": self.season,
            "series": self.series,
            "round": self.round,
            "name": self.name,
            "series": self.series,
            "date": self.date.isoformat() if self.date else None,
            "circuit_id": self.circuit_id,
            "circuit_name": self.circuit.name if self.circuit else None,
            "circuit_country": self.circuit.country if self.circuit else None,
        }


class RaceResult(db.Model):
    __tablename__ = "race_results"
    __table_args__ = (
        db.UniqueConstraint("race_id", "driver_id", name="uq_race_driver"),
    )

    id = db.Column(db.Integer, primary_key=True)
    race_id = db.Column(db.Integer, db.ForeignKey("races.id"), nullable=False)
    driver_id = db.Column(db.Integer, db.ForeignKey("drivers.id"), nullable=False)
    team_id = db.Column(db.Integer, db.ForeignKey("teams.id"))
    position = db.Column(db.Integer)
    points = db.Column(db.Float, default=0.0, nullable=False)
    sprint_points = db.Column(db.Float, default=0.0, nullable=False)
    grid = db.Column(db.Integer)
    laps = db.Column(db.Integer)
    status = db.Column(db.String(40), default="finished")
    fastest_lap = db.Column(db.Boolean, default=False)

    race = db.relationship("Race", back_populates="results")
    driver = db.relationship("Driver", back_populates="results")
    team = db.relationship("Team")

    def to_dict(self):
        return {
            "id": self.id,
            "race_id": self.race_id,
            "driver_id": self.driver_id,
            "driver_name": self.driver.full_name if self.driver else None,
            "driver_code": self.driver.code if self.driver else None,
            "driver_nationality": self.driver.nationality if self.driver else None,
            "team_id": self.team_id,
            "team_name": self.team.name if self.team else None,
            "position": self.position,
            "points": self.points,
            "sprint_points": self.sprint_points,
            "grid": self.grid,
            "laps": self.laps,
            "status": self.status,
            "fastest_lap": self.fastest_lap,
        }


class SeriesState(db.Model):
    __tablename__ = "series_states"
    __table_args__ = (
        db.UniqueConstraint("series", name="uq_series_state"),
    )

    id = db.Column(db.Integer, primary_key=True)
    series = db.Column(db.String(10), nullable=False, index=True) # f1, f2, f3
    status = db.Column(db.String(40), default="active") # active, offseason
    season = db.Column(db.Integer) # e.g. 2027
    message = db.Column(db.String(255)) # custom message for offseason
    
    def to_dict(self):
        return {
            "id": self.id,
            "series": self.series,
            "status": self.status,
            "season": self.season,
            "message": self.message,
            "offseason": self.status == "offseason"
        }

class TeamSeasonLogo(db.Model):
    __tablename__ = "team_season_logos"
    __table_args__ = (
        db.UniqueConstraint("team_id", "season", name="uq_team_season_logo"),
    )
    
    id = db.Column(db.Integer, primary_key=True)
    team_id = db.Column(db.Integer, db.ForeignKey("teams.id"), nullable=False)
    season = db.Column(db.Integer, nullable=False, index=True)
    logo_url = db.Column(db.String(300), nullable=False)
    
    team = db.relationship("Team")

class DriverSeasonPhoto(db.Model):
    __tablename__ = "driver_season_photos"
    __table_args__ = (
        db.Index(
            "uq_driver_primary_portrait_ctx",
            "driver_id",
            db.text("COALESCE(season, 0)"),
            "series",
            unique=True,
            sqlite_where=db.text("is_primary"),
            postgresql_where=db.text("is_primary"),
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    driver_id = db.Column(db.Integer, db.ForeignKey("drivers.id"), nullable=False, index=True)
    season = db.Column(db.Integer, nullable=True, index=True)
    series = db.Column(db.String(10), nullable=False, default="f1", server_default="f1")
    photo_url = db.Column(db.String(500), nullable=False)
    is_primary = db.Column(db.Boolean, nullable=False, default=True, server_default=db.text("true"))
    status = db.Column(
        db.String(32), nullable=False, default="approved", server_default="approved", index=True
    )
    team_name = db.Column(db.String(120), nullable=True)
    source_url = db.Column(db.String(500), nullable=True)
    author = db.Column(db.String(200), nullable=True)
    license = db.Column(db.String(120), nullable=True)
    license_url = db.Column(db.String(500), nullable=True)
    attribution_required = db.Column(
        db.Boolean, nullable=False, default=False, server_default=db.text("false")
    )
    width = db.Column(db.Integer, nullable=True)
    height = db.Column(db.Integer, nullable=True)
    adaptation_notes = db.Column(db.String(500), nullable=True)
    sha256 = db.Column(db.String(64), nullable=True, index=True)
    created_at = db.Column(db.DateTime, nullable=False, server_default=db.func.now())
    updated_at = db.Column(
        db.DateTime, nullable=False, server_default=db.func.now(), onupdate=db.func.now()
    )

    driver = db.relationship("Driver")

    def to_dict(self):
        return {
            "id": self.id,
            "driver_id": self.driver_id,
            "season": self.season,
            "series": self.series,
            "photo_url": self.photo_url,
            "is_primary": self.is_primary,
            "status": self.status,
            "team_name": self.team_name,
            "source_url": self.source_url,
            "author": self.author,
            "license": self.license,
            "license_url": self.license_url,
            "attribution_required": self.attribution_required,
            "width": self.width,
            "height": self.height,
            "adaptation_notes": self.adaptation_notes,
            "sha256": self.sha256,
        }

from .user import User
from .fantasy import Prediction
from .league import League, league_members


class SeasonRosterSnapshot(db.Model):
    __tablename__ = "season_roster_snapshots"
    __table_args__ = (
        db.UniqueConstraint("series", "season", "version", name="uq_season_roster_snapshot_version"),
        db.Index("ix_season_roster_snapshots_series_season_status", "series", "season", "status"),
        db.Index("ix_season_roster_snapshots_series_season_hash", "series", "season", "content_hash"),
        db.CheckConstraint("version >= 1", name="ck_season_roster_snapshot_version_pos"),
        db.CheckConstraint("drivers_count >= 0", name="ck_season_roster_snapshot_drivers_nonneg"),
        db.CheckConstraint("teams_count >= 0", name="ck_season_roster_snapshot_teams_nonneg"),
    )

    id = db.Column(db.Integer, primary_key=True)
    series = db.Column(db.String(10), nullable=False, index=True)
    season = db.Column(db.Integer, nullable=False, index=True)
    version = db.Column(db.Integer, nullable=False)
    source = db.Column(db.String(64), nullable=False, index=True)
    source_url = db.Column(db.String(500), nullable=True)
    payload_json = db.Column(db.JSON, nullable=False)
    content_hash = db.Column(db.String(64), nullable=False, index=True)
    validation_status = db.Column(
        db.String(32), nullable=False, default="pending", server_default="pending", index=True
    )
    validation_errors = db.Column(db.JSON, nullable=True)
    status = db.Column(
        db.String(32), nullable=False, default="staged", server_default="staged", index=True
    )
    drivers_count = db.Column(db.Integer, nullable=False, default=0, server_default="0")
    teams_count = db.Column(db.Integer, nullable=False, default=0, server_default="0")
    fetched_at = db.Column(db.DateTime(timezone=True), nullable=False, server_default=db.func.now())
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, server_default=db.func.now())

    publications = db.relationship("SeasonRosterPublication", back_populates="snapshot", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "series": self.series,
            "season": self.season,
            "version": self.version,
            "source": self.source,
            "source_url": self.source_url,
            "payload_json": self.payload_json,
            "content_hash": self.content_hash,
            "validation_status": self.validation_status,
            "validation_errors": self.validation_errors,
            "status": self.status,
            "drivers_count": self.drivers_count,
            "teams_count": self.teams_count,
            "fetched_at": self.fetched_at.isoformat() if self.fetched_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class SeasonSyncState(db.Model):
    __tablename__ = "season_sync_states"
    __table_args__ = (
        db.UniqueConstraint("series", "season", name="uq_season_sync_state_series_season"),
        db.CheckConstraint("consecutive_failures >= 0", name="ck_season_sync_state_nonneg_failures"),
    )

    id = db.Column(db.Integer, primary_key=True)
    series = db.Column(db.String(10), nullable=False, index=True)
    season = db.Column(db.Integer, nullable=False, index=True)
    sync_status = db.Column(
        db.String(32), nullable=False, default="pending", server_default="pending", index=True
    )
    active_source = db.Column(db.String(64), nullable=True)
    last_attempted_at = db.Column(db.DateTime(timezone=True), nullable=True)
    last_succeeded_at = db.Column(db.DateTime(timezone=True), nullable=True)
    last_failed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    consecutive_failures = db.Column(db.Integer, nullable=False, default=0, server_default="0")
    last_error = db.Column(db.String(255), nullable=True)
    latest_snapshot_id = db.Column(
        db.Integer,
        db.ForeignKey("season_roster_snapshots.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    published_snapshot_id = db.Column(
        db.Integer,
        db.ForeignKey("season_roster_snapshots.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    calendar_status = db.Column(
        db.String(32), nullable=False, default="pending", server_default="pending", index=True
    )
    first_round_name = db.Column(db.String(160), nullable=True)
    first_round_at = db.Column(db.DateTime(timezone=True), nullable=True)
    first_round_source_tz = db.Column(db.String(64), nullable=True)
    activation_at = db.Column(db.DateTime(timezone=True), nullable=True, index=True)
    calendar_source = db.Column(db.String(64), nullable=True)
    calendar_url = db.Column(db.String(500), nullable=True)
    calendar_checked_at = db.Column(db.DateTime(timezone=True), nullable=True)
    next_retry_at = db.Column(db.DateTime(timezone=True), nullable=True, index=True)
    last_result = db.Column(db.String(64), nullable=True)
    last_collected_hash = db.Column(db.String(64), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, server_default=db.func.now())
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        server_default=db.func.now(),
        onupdate=db.func.now(),
    )

    latest_snapshot = db.relationship("SeasonRosterSnapshot", foreign_keys=[latest_snapshot_id])
    published_snapshot = db.relationship("SeasonRosterSnapshot", foreign_keys=[published_snapshot_id])

    def to_dict(self):
        return {
            "id": self.id,
            "series": self.series,
            "season": self.season,
            "sync_status": self.sync_status,
            "active_source": self.active_source,
            "last_attempted_at": self.last_attempted_at.isoformat() if self.last_attempted_at else None,
            "last_succeeded_at": self.last_succeeded_at.isoformat() if self.last_succeeded_at else None,
            "last_failed_at": self.last_failed_at.isoformat() if self.last_failed_at else None,
            "consecutive_failures": self.consecutive_failures,
            "last_error": self.last_error,
            "latest_snapshot_id": self.latest_snapshot_id,
            "published_snapshot_id": self.published_snapshot_id,
            "calendar_status": self.calendar_status,
            "first_round_name": self.first_round_name,
            "first_round_at": self.first_round_at.isoformat() if self.first_round_at else None,
            "first_round_source_tz": self.first_round_source_tz,
            "activation_at": self.activation_at.isoformat() if self.activation_at else None,
            "calendar_source": self.calendar_source,
            "calendar_url": self.calendar_url,
            "calendar_checked_at": self.calendar_checked_at.isoformat() if self.calendar_checked_at else None,
            "next_retry_at": self.next_retry_at.isoformat() if self.next_retry_at else None,
            "last_result": self.last_result,
            "last_collected_hash": self.last_collected_hash,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class SeasonRosterPublication(db.Model):
    __tablename__ = "season_roster_publications"
    __table_args__ = (
        db.Index(
            "uq_season_roster_active_publication",
            "series",
            "season",
            unique=True,
            sqlite_where=db.text("is_active"),
            postgresql_where=db.text("is_active"),
        ),
        db.Index(
            "ix_season_roster_publications_series_season_published",
            "series",
            "season",
            "published_at",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    series = db.Column(db.String(10), nullable=False, index=True)
    season = db.Column(db.Integer, nullable=False, index=True)
    snapshot_id = db.Column(
        db.Integer,
        db.ForeignKey("season_roster_snapshots.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    is_active = db.Column(
        db.Boolean, nullable=False, default=True, server_default=db.text("true"), index=True
    )
    published_by = db.Column(db.String(64), nullable=False, default="system", server_default="system")
    publication_notes = db.Column(db.String(255), nullable=True)
    published_at = db.Column(db.DateTime(timezone=True), nullable=False, server_default=db.func.now(), index=True)
    superseded_at = db.Column(db.DateTime(timezone=True), nullable=True)

    snapshot = db.relationship("SeasonRosterSnapshot", back_populates="publications")

    def to_dict(self):
        return {
            "id": self.id,
            "series": self.series,
            "season": self.season,
            "snapshot_id": self.snapshot_id,
            "is_active": self.is_active,
            "published_by": self.published_by,
            "publication_notes": self.publication_notes,
            "published_at": self.published_at.isoformat() if self.published_at else None,
            "superseded_at": self.superseded_at.isoformat() if self.superseded_at else None,
        }
