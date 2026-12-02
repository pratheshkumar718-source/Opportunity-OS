import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.routes import (
    agents,
    analytics,
    auth,
    automation,
    businesses,
    calendar,
    companies,
    contact,
    dashboard,
    discovery,
    integrations,
    leads,
    notifications,
    opportunities,
    proposals,
    search,
    tasks,
)
from app.core.config import settings
from app.core.logging import configure_logging
from app.database.database import SessionLocal, engine
from app.database import models_loader  # noqa: F401  (ensures all models are registered)
from app.database.base import Base

configure_logging()
logger = logging.getLogger("opportunityos")

app = FastAPI(
    title="OpportunityOS API",
    description="Autonomous business development platform for Indian MSMEs.",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL, "http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (
    auth.router, businesses.router, dashboard.router, discovery.router, opportunities.router,
    leads.router, companies.router, proposals.router, agents.router, automation.router,
    tasks.router, calendar.router, analytics.router, integrations.router, notifications.router,
    search.router, contact.router,
):
    app.include_router(router, prefix=settings.API_PREFIX)


@app.exception_handler(Exception)
async def unhandled_exception(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "An unexpected server error occurred."})


@app.get("/api/health", tags=["system"])
def health():
    database_ok = True
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001
        database_ok = False
    return {"status": "ok" if database_ok else "degraded", "database": database_ok, "version": "1.0.0"}


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        from app.seed import seed_if_empty

        created = seed_if_empty(db)
        if created:
            logger.info("Seeded demo workspace")
    except Exception:  # noqa: BLE001
        logger.exception("Demo seed skipped")
    finally:
        db.close()
