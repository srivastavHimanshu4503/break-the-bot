"""SQLAlchemy declarative base.

`Base` is the single declarative base every ORM model will inherit from. It owns the
shared `MetaData` that Alembic compares against when generating migrations
(`target_metadata`). No models are defined in this milestone — Milestone 0.2 introduces
no tables. This class exists now as the metadata anchor that future model milestones and
the Alembic environment (Phase 4) will import.
"""

from sqlalchemy import MetaData
from sqlalchemy.orm import DeclarativeBase

# Project-wide naming convention for constraints and indexes. Applying it to the Base's
# MetaData means EVERY table across the project automatically gets deterministic,
# predictable names — e.g. pk_users, uq_users_username, ck_users_user_role. This is the
# standard for the entire project and applies to every future migration.
#
# Why it matters: Alembic can only emit a reliable ALTER/DROP for a constraint if that
# constraint has a stable, known name. Default database-assigned names are unpredictable
# and differ across engines, which breaks autogenerate over time.
NAMING_CONVENTION = {
    "ix": "ix_%(table_name)s_%(column_0_name)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    """Declarative base for all ORM models.

    Holds the shared MetaData configured with the project naming convention so all
    constraints and indexes are named deterministically.
    """

    metadata = MetaData(naming_convention=NAMING_CONVENTION)
