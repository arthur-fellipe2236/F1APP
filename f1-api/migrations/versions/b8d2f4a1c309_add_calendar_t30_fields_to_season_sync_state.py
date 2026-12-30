"""add calendar and T-30 activation fields to season_sync_states

Revision ID: b8d2f4a1c309
Revises: a7c4e1b9d203
Create Date: 2026-12-30 13:35:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "b8d2f4a1c309"
down_revision = "a7c4e1b9d203"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("season_sync_states", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("calendar_status", sa.String(length=32), nullable=False, server_default="pending")
        )
        batch_op.add_column(sa.Column("first_round_name", sa.String(length=160), nullable=True))
        batch_op.add_column(sa.Column("first_round_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column("first_round_source_tz", sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column("activation_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column("calendar_source", sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column("calendar_url", sa.String(length=500), nullable=True))
        batch_op.add_column(sa.Column("calendar_checked_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.create_index("ix_season_sync_states_calendar_status", ["calendar_status"], unique=False)
        batch_op.create_index("ix_season_sync_states_activation_at", ["activation_at"], unique=False)


def downgrade():
    with op.batch_alter_table("season_sync_states", schema=None) as batch_op:
        batch_op.drop_index("ix_season_sync_states_activation_at")
        batch_op.drop_index("ix_season_sync_states_calendar_status")
        batch_op.drop_column("calendar_checked_at")
        batch_op.drop_column("calendar_url")
        batch_op.drop_column("calendar_source")
        batch_op.drop_column("activation_at")
        batch_op.drop_column("first_round_source_tz")
        batch_op.drop_column("first_round_at")
        batch_op.drop_column("first_round_name")
        batch_op.drop_column("calendar_status")
