"""add roster orchestration observability fields to season_sync_states

Revision ID: c9e3f5b2d410
Revises: b8d2f4a1c309
Create Date: 2026-12-30 13:46:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "c9e3f5b2d410"
down_revision = "b8d2f4a1c309"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("season_sync_states", schema=None) as batch_op:
        batch_op.add_column(sa.Column("next_retry_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column("last_result", sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column("last_collected_hash", sa.String(length=64), nullable=True))
        batch_op.create_index("ix_season_sync_states_next_retry_at", ["next_retry_at"], unique=False)


def downgrade():
    with op.batch_alter_table("season_sync_states", schema=None) as batch_op:
        batch_op.drop_index("ix_season_sync_states_next_retry_at")
        batch_op.drop_column("last_collected_hash")
        batch_op.drop_column("last_result")
        batch_op.drop_column("next_retry_at")
