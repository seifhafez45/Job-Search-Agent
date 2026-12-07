"""add job_description to applications

Revision ID: d4a7e2c91b3f
Revises: b7f3a1d9c224
Create Date: 2026-12-03 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa


revision = 'd4a7e2c91b3f'
down_revision = 'b7f3a1d9c224'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        'applications',
        sa.Column('job_description', sa.Text(), nullable=True),
    )


def downgrade():
    op.drop_column('applications', 'job_description')
