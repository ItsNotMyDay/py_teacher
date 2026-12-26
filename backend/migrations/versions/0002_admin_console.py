"""Add admin roles, password hashes and task type metadata."""

from alembic import op
import sqlalchemy as sa

revision = "0002_admin_console"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "users",
        sa.Column("role", sa.String(length=24), nullable=False, server_default="learner"),
    )
    op.add_column(
        "users",
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.add_column(
        "users",
        sa.Column("password_hash", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "exercises",
        sa.Column("task_type", sa.String(length=24), nullable=False, server_default="code"),
    )
    op.alter_column("users", "role", server_default=None)
    op.alter_column("users", "is_active", server_default=None)
    op.alter_column("exercises", "task_type", server_default=None)


def downgrade():
    op.drop_column("exercises", "task_type")
    op.drop_column("users", "password_hash")
    op.drop_column("users", "is_active")
    op.drop_column("users", "role")
