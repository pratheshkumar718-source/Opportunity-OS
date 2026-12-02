"""Workflow agent: coordinates reminders and n8n hand-offs."""
from sqlalchemy import select

from app.agents.base import AgentContext
from app.models import Workflow
from app.services.workflow_service import run_workflow


def run(ctx: AgentContext):
    db, business = ctx.db, ctx.business
    workflow_id = ctx.params.get("workflow_id")
    if workflow_id:
        workflows = [db.get(Workflow, workflow_id)]
    else:
        workflows = db.execute(
            select(Workflow).where(
                Workflow.business_id == business.id,
                Workflow.status.in_(["active", "draft"]),
            )
        ).scalars().all()
    workflows = [w for w in workflows if w]
    ctx.log.add("Load workflows", detail=f"{len(workflows)} workflow(s) considered")

    results = []
    for wf in workflows:
        run = run_workflow(db, business, wf, trigger="agent", user_name=ctx.user_name)
        results.append({
            "workflow": wf.name,
            "run_id": run.id,
            "status": run.status,
            "error": run.error,
        })
        ctx.log.add(
            "Execute workflow",
            status="done" if run.status == "completed" else "failed",
            detail=f"{wf.name}: {run.status}",
        )
    failed = len([r for r in results if r["status"] != "completed"])
    return {
        "summary": f"Executed {len(results)} workflow(s); {failed} failed.",
        "results": results,
    }, []
