from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_workspace
from app.api.serialize import iso, lead_out, opportunity_out, task_out
from app.database.database import get_db
from app.models import Agent, AgentRun, AuditLog, Business, Lead, LeadInteraction, Opportunity, Proposal, Task
from app.services.analytics_service import overview

router = APIRouter(tags=["dashboard"])

STAGE_ORDER = ["discovered", "under_review", "qualified", "proposal_prepared", "submitted", "won", "lost"]


@router.get("/dashboard")
def dashboard(days: int = 90, workspace=Depends(get_workspace), db: Session = Depends(get_db), user=Depends(get_current_user)):
    business, role = workspace
    opps = db.execute(
        select(Opportunity).where(Opportunity.business_id == business.id, Opportunity.archived.is_(False))
    ).scalars().all()
    leads = db.execute(select(Lead).where(Lead.business_id == business.id)).scalars().all()
    proposals = db.execute(select(Proposal).where(Proposal.business_id == business.id)).scalars().all()
    tasks = db.execute(select(Task).where(Task.business_id == business.id)).scalars().all()
    agents = db.execute(select(Agent).where(Agent.business_id == business.id)).scalars().all()

    open_follow_ups = [
        t for t in tasks if t.status == "open" and t.kind in ("follow_up", "reminder")
    ]
    previous_window = date.today() - timedelta(days=days * 2)
    previous_opps = [o for o in opps if o.created_at and o.created_at.date() < date.today() - timedelta(days=days)]

    def trend(current, previous):
        if not previous:
            return None
        return round((current - previous) / previous * 100)

    stage_counts = []
    for stage in STAGE_ORDER:
        stage_counts.append({
            "stage": stage.replace("_", " ").title(),
            "key": stage,
            "count": len([o for o in opps if o.status == stage]),
        })

    recent_opps = sorted(opps, key=lambda o: o.created_at, reverse=True)[:6]

    lead_movement = {}
    for lead in leads:
        lead_movement[lead.stage] = lead_movement.get(lead.stage, 0) + 1

    agent_activity = []
    for agent in agents:
        runs = db.execute(
            select(AgentRun).where(AgentRun.agent_id == agent.id).order_by(AgentRun.created_at.desc()).limit(5)
        ).scalars().all()
        agent_activity.append({
            "id": agent.id,
            "name": agent.name,
            "key": agent.key,
            "status": agent.status,
            "current_task": agent.current_task,
            "last_run_at": iso(agent.last_run_at),
            "last_result": runs[0].status if runs else None,
            "recent_runs": len(runs),
        })

    deadlines = []
    for opp in opps:
        if opp.deadline:
            deadlines.append({"type": "Tender deadline", "title": opp.title, "date": opp.deadline,
                              "href": f"/app/opportunities/{opp.id}"})
    for task in tasks:
        if task.status == "open" and task.due_date:
            deadlines.append({"type": "Task", "title": task.title, "date": task.due_date,
                              "href": "/app/tasks"})
    for proposal in proposals:
        if proposal.submitted_at:
            deadlines.append({"type": "Proposal submitted", "title": proposal.title, "date": proposal.submitted_at,
                              "href": f"/app/proposals/{proposal.id}"})
    deadlines = sorted(deadlines, key=lambda d: d["date"])[:8]

    interactions = db.execute(
        select(LeadInteraction).where(LeadInteraction.business_id == business.id)
        .order_by(LeadInteraction.created_at.desc()).limit(6)
    ).scalars().all()
    audits = db.execute(
        select(AuditLog).where(AuditLog.business_id == business.id).order_by(AuditLog.created_at.desc()).limit(6)
    ).scalars().all()
    activity = [{"kind": "interaction", "title": i.summary, "at": iso(i.created_at),
                 "actor": i.author_name or "Team"} for i in interactions]
    activity += [{"kind": "audit", "title": a.action.replace(".", " ").title(), "at": iso(a.created_at),
                  "actor": a.actor_name or "System"} for a in audits]
    activity = sorted(activity, key=lambda a: a["at"] or "", reverse=True)[:8]

    analytics = overview(db, business.id, days=days)
    insights = []
    if not opps:
        insights.append("Your workspace has no opportunities yet. Run a discovery search or add your first opportunity.")
    else:
        eligible = len([o for o in opps if o.eligibility == "matched"])
        insights.append(f"{eligible} of {len(opps)} tracked opportunities are eligible against your recorded profile.")
    if leads:
        stalled = len([l for l in leads if l.stage in ("contacted", "researched") and l.next_follow_up_at
                       and l.next_follow_up_at[:10] < date.today().isoformat()])
        if stalled:
            insights.append(f"{stalled} lead(s) are past their follow-up date — review them in Leads.")
    if open_follow_ups:
        insights.append(f"{len(open_follow_ups)} follow-up reminder(s) are open.")
    if proposals:
        drafts = len([p for p in proposals if p.status == "draft"])
        if drafts:
            insights.append(f"{drafts} proposal draft(s) are waiting for your review.")

    kpis = {
        "total_opportunities": len(opps),
        "qualified_opportunities": len([o for o in opps if o.eligibility == "matched"]),
        "active_leads": len([l for l in leads if l.stage not in ("won", "lost")]),
        "proposals_created": len(proposals),
        "pending_follow_ups": len(open_follow_ups),
        "trends": {
            "opportunities": trend(len(opps), len(previous_opps)),
            "leads": trend(len(leads), len([l for l in leads if l.created_at.date() < date.today() - timedelta(days=days)])),
            "proposals": trend(len(proposals), len([p for p in proposals if p.created_at.date() < date.today() - timedelta(days=days)])),
        },
    }

    return {
        "greeting_name": (user.full_name or "").split(" ")[0],
        "business": {"id": business.id, "name": business.name, "is_demo": business.is_demo, "plan": business.plan},
        "kpis": kpis,
        "pipeline": stage_counts,
        "recent_opportunities": [opportunity_out(o) for o in recent_opps],
        "lead_pipeline": [{"stage": s.replace("_", " ").title(), "key": s, "count": lead_movement.get(s, 0)}
                          for s in ["new", "researched", "qualified", "contacted", "meeting_scheduled",
                                    "proposal_sent", "negotiation", "won", "lost"]],
        "agents": agent_activity,
        "deadlines": deadlines,
        "activity": activity,
        "insights": insights,
        "analytics": analytics,
        "onboarding_complete": business.onboarding_complete,
    }
