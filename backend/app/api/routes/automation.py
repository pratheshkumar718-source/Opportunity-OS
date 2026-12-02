from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_workspace
from app.api.serialize import workflow_out, workflow_run_out
from app.database.database import get_db
from app.models import Workflow, WorkflowRun
from app.schemas.workflow import WorkflowIn, WorkflowUpdateIn
from app.services.integration_service import is_configured
from app.services.workflow_service import run_workflow

router = APIRouter(prefix="/automation", tags=["automation"])

TEMPLATES = [
    {"name": "Daily opportunity discovery", "description": "Search configured sources every morning and save new opportunities.",
     "trigger": "schedule", "schedule": "Every day at 08:00", "actions": [{"type": "discover", "note": "Requires Olostep connection"}]},
    {"name": "Tender deadline reminder", "description": "Create a reminder for every tender closing within 10 days.",
     "trigger": "schedule", "schedule": "Every day at 09:00", "actions": [{"type": "scan_deadlines", "days": 10}]},
    {"name": "Customer follow-up", "description": "Queue follow-up tasks for leads whose follow-up date has arrived.",
     "trigger": "schedule", "schedule": "Weekdays at 09:30", "actions": [{"type": "follow_up_leads", "days": 2}]},
    {"name": "Opportunity qualification", "description": "Re-score new opportunities against the current business profile.",
     "trigger": "event", "schedule": "When an opportunity is saved", "actions": [{"type": "qualify_opportunities"}]},
    {"name": "Proposal approval gate", "description": "Notify the approver when a proposal enters pending approval.",
     "trigger": "event", "schedule": "When proposal status changes", "actions": [{"type": "notify", "message": "Proposal awaiting approval"}]},
]


@router.get("/workflows")
def list_workflows(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    rows = db.execute(
        select(Workflow).where(Workflow.business_id == business.id).order_by(Workflow.created_at.desc())
    ).scalars().all()
    return {
        "items": [workflow_out(w) for w in rows],
        "templates": TEMPLATES,
        "n8n_connected": is_configured(db, business.id, "n8n"),
    }


EXECUTORS = ("local", "n8n")


@router.post("/workflows", status_code=201)
def create_workflow(payload: WorkflowIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    if payload.executor not in EXECUTORS:
        raise HTTPException(status_code=422, detail="Executor must be 'local' or 'n8n'.")
    workflow = Workflow(business_id=business.id, **payload.model_dump())
    db.add(workflow)
    db.commit()
    return workflow_out(workflow)


@router.put("/workflows/{workflow_id}")
def update_workflow(workflow_id: str, payload: WorkflowUpdateIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    workflow = db.get(Workflow, workflow_id)
    if not workflow or workflow.business_id != business.id:
        raise HTTPException(status_code=404, detail="Workflow not found.")
    data = payload.model_dump(exclude_unset=True)
    if data.get("status") and data["status"] not in ("draft", "active", "paused", "failed", "completed"):
        raise HTTPException(status_code=422, detail="Invalid workflow status.")
    if data.get("executor") and data["executor"] not in EXECUTORS:
        raise HTTPException(status_code=422, detail="Executor must be 'local' or 'n8n'.")
    for key, value in data.items():
        if value is not None:
            setattr(workflow, key, value)
    db.commit()
    return workflow_out(workflow)


@router.delete("/workflows/{workflow_id}")
def delete_workflow(workflow_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    workflow = db.get(Workflow, workflow_id)
    if not workflow or workflow.business_id != business.id:
        raise HTTPException(status_code=404, detail="Workflow not found.")
    db.delete(workflow)
    db.commit()
    return {"detail": "Workflow deleted."}


@router.post("/workflows/{workflow_id}/run")
def trigger_workflow(workflow_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db), user=Depends(get_current_user)):
    business, _ = workspace
    workflow = db.get(Workflow, workflow_id)
    if not workflow or workflow.business_id != business.id:
        raise HTTPException(status_code=404, detail="Workflow not found.")
    if workflow.status == "paused":
        raise HTTPException(status_code=400, detail="Resume this workflow before running it.")
    run = run_workflow(db, business, workflow, trigger="manual", user_name=user.full_name)
    return workflow_run_out(run)


@router.get("/runs")
def list_runs(limit: int = 40, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    rows = db.execute(
        select(WorkflowRun).where(WorkflowRun.business_id == business.id)
        .order_by(WorkflowRun.created_at.desc()).limit(min(limit, 100))
    ).scalars().all()
    workflows = {
        w.id: w.name for w in db.execute(select(Workflow).where(Workflow.business_id == business.id)).scalars().all()
    }
    return {"items": [dict(workflow_run_out(r), workflow_name=workflows.get(r.workflow_id, "Deleted workflow")) for r in rows]}
