from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_workspace
from app.api.serialize import iso, opportunity_out
from app.database.database import get_db
from app.models import DiscoveryJob, Opportunity
from app.schemas.opportunity import DiscoverySearchIn
from app.services.discovery_service import create_job, execute_job
from app.services.integration_service import is_configured

router = APIRouter(prefix="/discovery", tags=["discovery"])


def job_out(job: DiscoveryJob) -> dict:
    return {
        "id": job.id,
        "mode": job.mode,
        "status": job.status,
        "stage": job.stage,
        "progress": job.progress,
        "stages": job.stages or [],
        "results_count": job.results_count,
        "error": job.error,
        "source_mode": job.source_mode,
        "params": job.params,
        "created_at": iso(job.created_at),
        "completed_at": job.completed_at or None,
    }


@router.get("/capabilities")
def capabilities(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    return {
        "olostep_connected": is_configured(db, business.id, "olostep"),
        "sample_mode_available": True,
    }


@router.post("/search", status_code=202)
def search(
    payload: DiscoverySearchIn,
    background: BackgroundTasks,
    workspace=Depends(get_workspace),
    db: Session = Depends(get_db),
):
    business, _ = workspace
    job = create_job(db, business, payload)
    background.add_task(execute_job, job.id)
    return job_out(job)


@router.get("/jobs")
def list_jobs(workspace=Depends(get_workspace), db: Session = Depends(get_db), limit: int = 10):
    business, _ = workspace
    rows = db.execute(
        select(DiscoveryJob).where(DiscoveryJob.business_id == business.id)
        .order_by(DiscoveryJob.created_at.desc()).limit(min(limit, 50))
    ).scalars().all()
    return {"items": [job_out(j) for j in rows]}


@router.get("/jobs/{job_id}")
def get_job(job_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    job = db.get(DiscoveryJob, job_id)
    if not job or job.business_id != business.id:
        raise HTTPException(status_code=404, detail="Discovery job not found.")
    return job_out(job)


@router.get("/results")
def results(job_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    job = db.get(DiscoveryJob, job_id)
    if not job or job.business_id != business.id:
        raise HTTPException(status_code=404, detail="Discovery job not found.")
    rows = db.execute(
        select(Opportunity).where(Opportunity.business_id == business.id, Opportunity.archived.is_(False))
        .order_by(Opportunity.created_at.desc()).limit(50)
    ).scalars().all()
    return {"items": [opportunity_out(o) for o in rows], "source_mode": job.source_mode}
