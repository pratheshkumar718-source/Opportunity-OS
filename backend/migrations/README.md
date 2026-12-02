# Database schema and migrations

## How the schema is created today

The application owns its schema through SQLAlchemy models in `app/models/`
(26 tables across users, businesses, catalogue, opportunities, requirements,
leads, companies, proposals, agents, workflows, tasks, notifications, audit
logs and integrations).

On startup `app/main.py` runs:

```python
Base.metadata.create_all(bind=engine)
```

`Base` is the declarative base in `app/database/base.py`, and
`app/database/models_loader.py` imports every model module so all tables are
registered before `create_all` runs. This is enough for a fresh SQLite file and
for the seeded demo workspace, and it is what the test suite uses.

`create_all` is create-only: it never alters or drops an existing table. Schema
changes to an existing deployment therefore need a migration.

## Adding Alembic for a managed deployment

For production, wrap the same metadata in Alembic so schema changes are
versioned and reviewable:

```bash
cd backend
source .venv/bin/activate
pip install alembic
alembic init migrations
```

In `alembic/env.py` set:

```python
from app.database.base import Base
from app.database import models_loader  # noqa: F401
from app.core.config import settings

config.set_main_option("sqlalchemy.url", settings.DATABASE_URL)
target_metadata = Base.metadata
```

Then create the baseline and apply it:

```bash
alembic revision --autogenerate -m "baseline schema"
alembic upgrade head
```

Once Alembic owns the schema, remove the `create_all` call from the startup
handler (or gate it behind `settings.ENV == "development"`) so migrations are
the single source of truth. Keep running `alembic upgrade head` as a deploy
step before starting the API process.

## SQLite to PostgreSQL

The models are portable: `DATABASE_URL` is the only switch needed.

1. Set `DATABASE_URL=postgresql+psycopg://user:password@host:5432/opportunityos`.
2. Install the driver: `pip install "psycopg[binary]"`.
3. Run `alembic upgrade head` (recommended) or start the API once against the
   empty database to let `create_all` build the tables.
4. Re-seed if you want the demo workspace: seeding runs automatically when the
   database is empty, or call `seed_if_empty` from `app/seed.py`.

The engine already applies `pool_pre_ping=True` and only uses SQLite's
`check_same_thread` argument for SQLite URLs (`app/database/database.py`).
