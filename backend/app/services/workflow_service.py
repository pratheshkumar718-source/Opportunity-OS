"""Workflow execution.

Local actions run against the workspace database. When a workflow is marked as
executed by n8n, the run is delegated to the configured webhook and fails
clearly if n8n is not connected.
"""
import time
from datetime import date, datetime, timedelta

from sqlalchemy import select

from app.integrations.n8n.client import N8nClient, N8nError
from app.models import Lead, Opportunity, Task, Workflow, WorkflowRun
from app.services.integration_service import get_credentials, is_configured
from app.services.opportunity_service import run_qualification


def _add_task(db, business_id, title, kind="reminder", priority="medium", due="", description=""):
    existing = db.execute(
        select(Task).where(Task.business_id == business_id, Task.title == title, Task.status == "open")
    ).scalars().first()
    if existing:
        return None
    task = Task(
        business_id=business_id,
        title=title[:240],
        description=description,
        kind=kind,
        priority=priority,
        due_date=due,
        status="open",
    )
    db.add(task)
    return task


def run_workflow(db, business, workflow: Workflow, trigger="manual", user_name="") -> WorkflowRun:
    started = time.time()
    run = WorkflowRun(
        business_id=business.id,
        workflow_id=workflow.id,
        trigger=trigger,
        status="running",
        executor="n8n" if workflow.executor == "n8n" else "local",
        log=[],
    )
    db.add(run)
    db.commit()
    log = []

    def step(name, status="done", detail=""):
        log.append({"name": name, "status": status, "detail": detail, "at": datetime.utcnow().isoformat()})

    try:
        if workflow.executor == "n8n":
            if not is_configured(db, business.id, "n8n"):
                raise N8nError("n8n is not connected. Add N8N_WEBHOOK_URL under Integrations or switch this workflow to local execution.")
            creds = get_credentials(db, business.id, "n8n")
            step("Send workflow to n8n", detail=workflow.name)
            response = N8nClient(creds.get("base_url", ""), creds.get("api_key", ""), creds.get("webhook_url", "")).trigger({
                "workflow": workflow.name,
                "business_id": business.id,
                "trigger": trigger,
                "actions": workflow.actions or [],
            })
            step("n8n response", detail=str(response)[:300])
        else:
            step("Start workflow", detail=workflow.name)
            for action in workflow.actions or []:
                kind = action.get("type", "")
                if kind == "scan_deadlines":
                    window = int(action.get("days", 10))
                    limit = (date.today() + timedelta(days=window)).isoformat()
                    opps = db.execute(
                        select(Opportunity).where(
                            Opportunity.business_id == business.id,
                            Opportunity.archived.is_(False),
                        )
                    ).scalars().all()
                    created = 0
                    for opp in opps:
                        if opp.deadline and opp.deadline[:10] <= limit:
                            task = _add_task(
                                db, business.id,
                                f"Tender deadline: {opp.title[:150]}",
                                kind="reminder", priority="high", due=opp.deadline[:10],
                                description=f"Submission window closes {opp.deadline[:10]}.",
                            )
                            created += 1 if task else 0
                    db.commit()
                    step("Scan tender deadlines", detail=f"{created} reminder(s) created")
                elif kind == "follow_up_leads":
                    horizon = (date.today() + timedelta(days=int(action.get("days", 3)))).isoformat()
                    leads = db.execute(select(Lead).where(Lead.business_id == business.id)).scalars().all()
                    created = 0
                    for lead in leads:
                        if lead.stage in ("won", "lost"):
                            continue
                        if lead.next_follow_up_at and lead.next_follow_up_at[:10] <= horizon:
                            task = _add_task(
                                db, business.id,
                                f"Follow up with {lead.name} ({lead.company_name or 'lead'})",
                                kind="follow_up", priority="medium", due=lead.next_follow_up_at[:10],
                                description=f"Stage: {lead.stage}",
                            )
                            created += 1 if task else 0
                    db.commit()
                    step("Queue follow-ups", detail=f"{created} follow-up task(s) created")
                elif kind == "qualify_opportunities":
                    opps = db.execute(
                        select(Opportunity).where(
                            Opportunity.business_id == business.id,
                            Opportunity.status.in_(["discovered", "under_review"]),
                        )
                    ).scalars().all()
                    for opp in opps:
                        run_qualification(db, business, opp)
                    step("Qualify opportunities", detail=f"{len(opps)} opportunity(ies) scored")
                elif kind == "notify":
                    step("Notification", detail=action.get("message", "Workflow completed"))
                else:
                    step(f"Unsupported action: {kind}", status="skipped", detail="No handler registered for this action.")

        run.status = "completed"
        step("Workflow completed")
    except (N8nError, Exception) as exc:  # noqa: BLE001
        db.rollback()
        run = db.get(WorkflowRun, run.id) or run
        run.status = "failed"
        run.error = str(exc)[:500]
        step("Workflow failed", status="failed", detail=str(exc)[:300])
        try:
            db.commit()
        except Exception:  # noqa: BLE001
            db.rollback()

    run.duration_ms = int((time.time() - started) * 1000)
    run.log = log
    workflow.last_run_at = datetime.utcnow()
    workflow.run_count = (workflow.run_count or 0) + 1
    workflow.status = "failed" if run.status == "failed" and workflow.status == "active" else workflow.status
    db.commit()
    return run
