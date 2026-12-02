"""Discovery job runner.

A live search requires a configured Olostep key. Without one the job fails
explicitly — results are never simulated. Users can instead search the clearly
labelled sample dataset that ships with a demo workspace.
"""
import json
import time
from datetime import datetime

from sqlalchemy import select

from app.database.database import SessionLocal
from app.integrations.olostep.client import OlostepClient, OlostepError
from app.models import Business, DiscoveryJob, EvidenceRecord, Opportunity
from app.services.integration_service import get_credentials, is_configured
from app.services.matching_service import tokens

STAGES = [
    ("profile", "Understanding business profile"),
    ("search", "Searching relevant sources"),
    ("explore", "Exploring relevant websites"),
    ("extract", "Extracting information"),
    ("validate", "Validating results"),
    ("score", "Calculating relevance"),
    ("save", "Saving discovered opportunities"),
]


def _stage_state(stages, key, status, detail=""):
    for stage in stages:
        if stage["key"] == key:
            stage["status"] = status
            stage["detail"] = detail
            break


def create_job(db, business, payload) -> DiscoveryJob:
    job = DiscoveryJob(
        business_id=business.id,
        mode=payload.mode,
        params=payload.model_dump(),
        status="queued",
        stage="queued",
        progress=0,
        source_mode="sample" if payload.dataset == "sample" else "live",
        stages=[{"key": k, "label": label, "status": "pending", "detail": ""} for k, label in STAGES],
    )
    db.add(job)
    db.commit()
    return job


def _search_query(business, params) -> str:
    parts = [
        params.get("product_service") or (business.description or "")[:120],
        params.get("industry") or business.industry,
        params.get("opportunity_type") or "tender",
        params.get("keywords"),
        params.get("location") or f"{business.city} {business.state}".strip(),
        "procurement RFP RFQ",
    ]
    return " ".join([p for p in parts if p]).strip()


def _matches_filters(opp: Opportunity, params: dict) -> bool:
    haystack = " ".join([opp.title or "", opp.description or "", opp.industry or "", opp.category or "", opp.location or ""]).lower()
    if params.get("industry") and params["industry"].lower() not in haystack:
        return False
    if params.get("location") and params["location"].lower() not in haystack:
        return False
    if params.get("opportunity_type") and params["opportunity_type"].lower() not in haystack:
        return False
    keywords = params.get("keywords") or params.get("product_service") or ""
    for token in tokens(keywords):
        if token in haystack:
            return True
    return not tokens(keywords)


def _ingest_links(db, business, links, params, mode) -> list[Opportunity]:
    created = []
    now = datetime.utcnow().isoformat()
    for link in links[:10]:
        url = link.get("url") or link.get("link") or ""
        title = (link.get("title") or link.get("name") or "").strip()
        if not title or not url:
            continue
        exists = db.execute(
            select(Opportunity).where(Opportunity.business_id == business.id, Opportunity.source_url == url)
        ).scalars().first()
        if exists:
            continue
        description = (link.get("description") or link.get("snippet") or "").strip()
        opp = Opportunity(
            business_id=business.id,
            title=title[:300],
            organization=link.get("organization") or "",
            category="tender" if mode == "procurement" else "b2b",
            industry=params.get("industry") or business.industry,
            location=params.get("location") or "",
            description=description,
            deadline="",
            status="discovered",
            source_name="Olostep search",
            source_url=url,
            last_verified_at=now,
            is_demo=False,
            eligibility="unknown",
        )
        db.add(opp)
        db.flush()
        db.add(EvidenceRecord(
            business_id=business.id,
            opportunity_id=opp.id,
            field="listing",
            value=title,
            source_url=url,
            quote=description[:500],
            retrieved_at=now,
            status="extracted",
            provider="olostep",
        ))
        created.append(opp)
    db.commit()
    return created


def execute_job(job_id: str) -> None:
    db = SessionLocal()
    started = time.time()
    try:
        job = db.get(DiscoveryJob, job_id)
        if not job:
            return
        business = db.get(Business, job.business_id)
        params = job.params or {}
        stages = job.stages or []
        job.status = "running"
        job.stage = "profile"
        job.progress = 8
        _stage_state(stages, "profile", "running")
        job.stages = stages
        db.commit()

        _stage_state(stages, "profile", "done", "Business profile loaded.")
        job.progress = 18
        _stage_state(stages, "search", "running")
        job.stage = "search"
        job.stages = stages
        db.commit()

        if job.source_mode == "sample":
            _stage_state(stages, "search", "done", "Sample dataset selected by the user.")
            _stage_state(stages, "explore", "done", "Sample records only — no external request made.")
            _stage_state(stages, "extract", "running")
            job.progress = 55
            job.stage = "extract"
            job.stages = stages
            db.commit()
            rows = db.execute(
                select(Opportunity).where(Opportunity.business_id == business.id, Opportunity.archived.is_(False))
            ).scalars().all()
            matched = [o for o in rows if _matches_filters(o, params)]
            _stage_state(stages, "extract", "done", f"{len(matched)} sample record(s) read.")
            _stage_state(stages, "validate", "done", "Sample records are illustrative, not live discoveries.")
            _stage_state(stages, "score", "done", "Existing match scores retained.")
            _stage_state(stages, "save", "done", "No new records written.")
            job.results_count = len(matched)
            job.progress = 100
            job.status = "succeeded"
            job.stage = "completed"
            job.completed_at = datetime.utcnow().isoformat()
            job.stages = stages
            db.commit()
            return

        if not is_configured(db, business.id, "olostep"):
            _stage_state(stages, "search", "failed", "Olostep is not connected.")
            job.status = "failed"
            job.stage = "search"
            job.error = (
                "Olostep is not connected, so no live opportunities were searched. "
                "Add an Olostep API key under Integrations, or run the sample dataset search."
            )
            job.stages = stages
            job.completed_at = datetime.utcnow().isoformat()
            db.commit()
            return

        creds = get_credentials(db, business.id, "olostep")
        query = _search_query(business, params)
        try:
            client = OlostepClient(creds["api_key"])
            links = client.search(query, limit=10)
        except OlostepError as exc:
            _stage_state(stages, "search", "failed", str(exc))
            job.status = "failed"
            job.stage = "search"
            job.error = str(exc)
            job.stages = stages
            job.completed_at = datetime.utcnow().isoformat()
            db.commit()
            return

        _stage_state(stages, "search", "done", f"{len(links)} candidate link(s) returned for: {query[:90]}")
        job.progress = 45
        _stage_state(stages, "explore", "done", "Olostep search results inspected.")
        _stage_state(stages, "extract", "running")
        job.stage = "extract"
        job.stages = stages
        db.commit()

        created = _ingest_links(db, business, links, params, job.mode)
        _stage_state(stages, "extract", "done", f"{len(created)} new opportunity record(s) created.")
        _stage_state(stages, "validate", "done", "Source URL and retrieval timestamp stored as evidence.")
        _stage_state(stages, "score", "done", "Open each opportunity and run qualification to score it.")
        _stage_state(stages, "save", "done", "Saved to your workspace.")
        job.results_count = len(created)
        job.progress = 100
        job.status = "succeeded"
        job.stage = "completed"
        job.completed_at = datetime.utcnow().isoformat()
        job.stages = stages
        db.commit()
    except Exception as exc:  # noqa: BLE001 - surfaced to the user in job.error
        db.rollback()
        job = db.get(DiscoveryJob, job_id)
        if job:
            job.status = "failed"
            job.error = f"Discovery job failed: {exc.__class__.__name__}"
            job.completed_at = datetime.utcnow().isoformat()
            db.commit()
    finally:
        db.close()
