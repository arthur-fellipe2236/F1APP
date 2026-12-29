"""evolve_driver_season_photos_governance

Revision ID: f5a1c9d3e820
Revises: e4f9b2c8a170
Create Date: 2026-12-29 17:15:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "f5a1c9d3e820"
down_revision = "e4f9b2c8a170"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("driver_season_photos", schema=None) as batch_op:
        batch_op.drop_constraint("uq_driver_season_photo", type_="unique")
        batch_op.alter_column(
            "season",
            existing_type=sa.Integer(),
            nullable=True,
        )
        batch_op.alter_column(
            "photo_url",
            existing_type=sa.String(length=300),
            type_=sa.String(length=500),
            existing_nullable=False,
        )
        batch_op.add_column(
            sa.Column("series", sa.String(length=10), nullable=False, server_default="f1")
        )
        batch_op.add_column(
            sa.Column("is_primary", sa.Boolean(), nullable=False, server_default=sa.text("true"))
        )
        batch_op.add_column(
            sa.Column("status", sa.String(length=32), nullable=False, server_default="approved")
        )
        batch_op.add_column(sa.Column("team_name", sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column("source_url", sa.String(length=500), nullable=True))
        batch_op.add_column(sa.Column("author", sa.String(length=200), nullable=True))
        batch_op.add_column(sa.Column("license", sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column("license_url", sa.String(length=500), nullable=True))
        batch_op.add_column(
            sa.Column(
                "attribution_required",
                sa.Boolean(),
                nullable=False,
                server_default=sa.text("false"),
            )
        )
        batch_op.add_column(sa.Column("width", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("height", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("adaptation_notes", sa.String(length=500), nullable=True))
        batch_op.add_column(sa.Column("sha256", sa.String(length=64), nullable=True))
        batch_op.add_column(
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.func.now(),
            )
        )
        batch_op.add_column(
            sa.Column(
                "updated_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.func.now(),
            )
        )
        batch_op.create_index("ix_driver_season_photos_driver_id", ["driver_id"], unique=False)
        batch_op.create_index("ix_driver_season_photos_status", ["status"], unique=False)
        batch_op.create_index("ix_driver_season_photos_sha256", ["sha256"], unique=False)

    op.create_index(
        "uq_driver_primary_portrait_ctx",
        "driver_season_photos",
        ["driver_id", sa.text("COALESCE(season, 0)"), "series"],
        unique=True,
        sqlite_where=sa.text("is_primary"),
        postgresql_where=sa.text("is_primary"),
    )


def downgrade():
    op.drop_index("uq_driver_primary_portrait_ctx", table_name="driver_season_photos")
    op.execute("DELETE FROM driver_season_photos WHERE season IS NULL OR is_primary = false")

    with op.batch_alter_table("driver_season_photos", schema=None) as batch_op:
        batch_op.drop_index("ix_driver_season_photos_sha256")
        batch_op.drop_index("ix_driver_season_photos_status")
        batch_op.drop_index("ix_driver_season_photos_driver_id")
        batch_op.drop_column("updated_at")
        batch_op.drop_column("created_at")
        batch_op.drop_column("sha256")
        batch_op.drop_column("adaptation_notes")
        batch_op.drop_column("height")
        batch_op.drop_column("width")
        batch_op.drop_column("attribution_required")
        batch_op.drop_column("license_url")
        batch_op.drop_column("license")
        batch_op.drop_column("author")
        batch_op.drop_column("source_url")
        batch_op.drop_column("team_name")
        batch_op.drop_column("status")
        batch_op.drop_column("is_primary")
        batch_op.drop_column("series")
        batch_op.alter_column(
            "photo_url",
            existing_type=sa.String(length=500),
            type_=sa.String(length=300),
            existing_nullable=False,
        )
        batch_op.alter_column(
            "season",
            existing_type=sa.Integer(),
            nullable=False,
        )
        batch_op.create_unique_constraint("uq_driver_season_photo", ["driver_id", "season"])
