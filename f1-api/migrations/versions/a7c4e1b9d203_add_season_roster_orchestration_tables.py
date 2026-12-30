"""add season_roster_snapshots, season_sync_states, and season_roster_publications

Revision ID: a7c4e1b9d203
Revises: f5a1c9d3e820
Create Date: 2026-12-30 13:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "a7c4e1b9d203"
down_revision = "f5a1c9d3e820"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "season_roster_snapshots",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("series", sa.String(length=10), nullable=False),
        sa.Column("season", sa.Integer(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("source", sa.String(length=64), nullable=False),
        sa.Column("source_url", sa.String(length=500), nullable=True),
        sa.Column("payload_json", sa.JSON(), nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False),
        sa.Column("validation_status", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("validation_errors", sa.JSON(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="staged"),
        sa.Column("drivers_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("teams_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("version >= 1", name="ck_season_roster_snapshot_version_pos"),
        sa.CheckConstraint("drivers_count >= 0", name="ck_season_roster_snapshot_drivers_nonneg"),
        sa.CheckConstraint("teams_count >= 0", name="ck_season_roster_snapshot_teams_nonneg"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("series", "season", "version", name="uq_season_roster_snapshot_version"),
    )
    op.create_index("ix_season_roster_snapshots_series", "season_roster_snapshots", ["series"], unique=False)
    op.create_index("ix_season_roster_snapshots_season", "season_roster_snapshots", ["season"], unique=False)
    op.create_index("ix_season_roster_snapshots_source", "season_roster_snapshots", ["source"], unique=False)
    op.create_index("ix_season_roster_snapshots_content_hash", "season_roster_snapshots", ["content_hash"], unique=False)
    op.create_index(
        "ix_season_roster_snapshots_validation_status",
        "season_roster_snapshots",
        ["validation_status"],
        unique=False,
    )
    op.create_index("ix_season_roster_snapshots_status", "season_roster_snapshots", ["status"], unique=False)
    op.create_index(
        "ix_season_roster_snapshots_series_season_status",
        "season_roster_snapshots",
        ["series", "season", "status"],
        unique=False,
    )
    op.create_index(
        "ix_season_roster_snapshots_series_season_hash",
        "season_roster_snapshots",
        ["series", "season", "content_hash"],
        unique=False,
    )

    op.create_table(
        "season_sync_states",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("series", sa.String(length=10), nullable=False),
        sa.Column("season", sa.Integer(), nullable=False),
        sa.Column("sync_status", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("active_source", sa.String(length=64), nullable=True),
        sa.Column("last_attempted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_succeeded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_failed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("consecutive_failures", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_error", sa.String(length=255), nullable=True),
        sa.Column("latest_snapshot_id", sa.Integer(), nullable=True),
        sa.Column("published_snapshot_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("consecutive_failures >= 0", name="ck_season_sync_state_nonneg_failures"),
        sa.ForeignKeyConstraint(["latest_snapshot_id"], ["season_roster_snapshots.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["published_snapshot_id"], ["season_roster_snapshots.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("series", "season", name="uq_season_sync_state_series_season"),
    )
    op.create_index("ix_season_sync_states_series", "season_sync_states", ["series"], unique=False)
    op.create_index("ix_season_sync_states_season", "season_sync_states", ["season"], unique=False)
    op.create_index("ix_season_sync_states_sync_status", "season_sync_states", ["sync_status"], unique=False)
    op.create_index("ix_season_sync_states_latest_snapshot_id", "season_sync_states", ["latest_snapshot_id"], unique=False)
    op.create_index(
        "ix_season_sync_states_published_snapshot_id",
        "season_sync_states",
        ["published_snapshot_id"],
        unique=False,
    )

    op.create_table(
        "season_roster_publications",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("series", sa.String(length=10), nullable=False),
        sa.Column("season", sa.Integer(), nullable=False),
        sa.Column("snapshot_id", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("published_by", sa.String(length=64), nullable=False, server_default="system"),
        sa.Column("publication_notes", sa.String(length=255), nullable=True),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("superseded_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["snapshot_id"], ["season_roster_snapshots.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_season_roster_publications_series", "season_roster_publications", ["series"], unique=False)
    op.create_index("ix_season_roster_publications_season", "season_roster_publications", ["season"], unique=False)
    op.create_index(
        "ix_season_roster_publications_snapshot_id",
        "season_roster_publications",
        ["snapshot_id"],
        unique=False,
    )
    op.create_index("ix_season_roster_publications_is_active", "season_roster_publications", ["is_active"], unique=False)
    op.create_index(
        "ix_season_roster_publications_published_at",
        "season_roster_publications",
        ["published_at"],
        unique=False,
    )
    op.create_index(
        "ix_season_roster_publications_series_season_published",
        "season_roster_publications",
        ["series", "season", "published_at"],
        unique=False,
    )
    op.create_index(
        "uq_season_roster_active_publication",
        "season_roster_publications",
        ["series", "season"],
        unique=True,
        sqlite_where=sa.text("is_active"),
        postgresql_where=sa.text("is_active"),
    )


def downgrade():
    op.drop_index("uq_season_roster_active_publication", table_name="season_roster_publications")
    op.drop_index("ix_season_roster_publications_series_season_published", table_name="season_roster_publications")
    op.drop_index("ix_season_roster_publications_published_at", table_name="season_roster_publications")
    op.drop_index("ix_season_roster_publications_is_active", table_name="season_roster_publications")
    op.drop_index("ix_season_roster_publications_snapshot_id", table_name="season_roster_publications")
    op.drop_index("ix_season_roster_publications_season", table_name="season_roster_publications")
    op.drop_index("ix_season_roster_publications_series", table_name="season_roster_publications")
    op.drop_table("season_roster_publications")

    op.drop_index("ix_season_sync_states_published_snapshot_id", table_name="season_sync_states")
    op.drop_index("ix_season_sync_states_latest_snapshot_id", table_name="season_sync_states")
    op.drop_index("ix_season_sync_states_sync_status", table_name="season_sync_states")
    op.drop_index("ix_season_sync_states_season", table_name="season_sync_states")
    op.drop_index("ix_season_sync_states_series", table_name="season_sync_states")
    op.drop_table("season_sync_states")

    op.drop_index("ix_season_roster_snapshots_series_season_hash", table_name="season_roster_snapshots")
    op.drop_index("ix_season_roster_snapshots_series_season_status", table_name="season_roster_snapshots")
    op.drop_index("ix_season_roster_snapshots_status", table_name="season_roster_snapshots")
    op.drop_index("ix_season_roster_snapshots_validation_status", table_name="season_roster_snapshots")
    op.drop_index("ix_season_roster_snapshots_content_hash", table_name="season_roster_snapshots")
    op.drop_index("ix_season_roster_snapshots_source", table_name="season_roster_snapshots")
    op.drop_index("ix_season_roster_snapshots_season", table_name="season_roster_snapshots")
    op.drop_index("ix_season_roster_snapshots_series", table_name="season_roster_snapshots")
    op.drop_table("season_roster_snapshots")
