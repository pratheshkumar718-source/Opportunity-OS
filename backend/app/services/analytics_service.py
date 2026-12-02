"""Analytics computed strictly from records stored in the workspace."""
from collections import Counter
from datetime import date, datetime, timedelta

from sqlalchemy import select

from app.models import Agent, AgentRun, Lead, LeadInteraction, Opportunity, Proposal, Task

LEAD_STAGES = [
    "new", "researched", "qualified", "contacted", "meeting_scheduled",
    "proposal_sent", "negotiation", "won", "lost",
]


def _within(value, since: date) -> bool:
    if not value:
        return False
    raw = str(value)[:10]
    try:
        return datetime.strptime(raw, "%Y-%m-%d").date() >= since
    except ValueError:
        return False


def overview(db, business_id: str, days: int = 90, industry: str = "") -> dict:
    since = date.today() - timedelta(days=days)
    opps = db.execute(select(Opportunity).where(Opportunity.business_id == business_id)).scalars().all()
    leads = db.execute(select(Lead).where(Lead.business_id == business_id)).scalars().all()
    proposals = db.execute(select(Proposal).where(Proposal.business_id == business_id)).scalars().all()
    runs = db.execute(select(AgentRun).where(AgentRun.business_id == business_id)).scalars().all()
    tasks = db.execute(select(Task).where(Task.business_id == business_id)).scalars().all()
    agents = db.execute(select(Agent).where(Agent.business_id == business_id)).scalars().all()

    opps = [o for o in opps if not industry or o.industry == industry]
    leads = [l for l in leads if not industry or l.industry == industry]
    opps_period = [o for o in opps if _within(o.created_at, since)]

    qualified = [o for o in opps if o.eligibility == "matched"]
    won_leads = [l for l in leads if l.stage == "won"]
    won_value = sum(l.estimated_value or 0 for l in won_leads)
    submitted = [p for p in proposals if p.status in ("submitted", "won", "lost", "approved")]

    stage_counts = Counter(l.stage for l in leads)
    lead_funnel = [{"stage": s, "count": stage_counts.get(s, 0)} for s in LEAD_STAGES]

    category_counts = Counter(o.category or "uncategorised" for o in opps)
    source_counts = Counter(l.source or "manual" for l in leads)
    proposal_status = Counter(p.status for p in proposals)

    def created_between(row, start: date, end: date) -> bool:
        if not row.created_at:
            return False
        created = row.created_at.date() if hasattr(row.created_at, "date") else row.created_at
        return start <= created <= end

    trend = []
    for offset in range(7, -1, -1):
        week_end = date.today() - timedelta(days=offset * 7)
        week_start = week_end - timedelta(days=6)
        discovered = len([o for o in opps if created_between(o, week_start, week_end)])
        trend.append({
            "week": week_start.strftime("%d %b"),
            "discovered": discovered,
            "qualified": len([
                o for o in opps
                if o.eligibility == "matched" and created_between(o, week_start, week_end)
            ]),
        })

    agent_rows = []
    for agent in agents:
        agent_runs = [r for r in runs if r.agent_id == agent.id]
        successes = len([r for r in agent_runs if r.status == "success"])
        agent_rows.append({
            "agent": agent.name,
            "runs": len(agent_runs),
            "success_rate": round(successes / len(agent_runs) * 100) if agent_runs else None,
            "avg_duration_ms": round(sum(r.duration_ms or 0 for r in agent_runs) / len(agent_runs)) if agent_runs else None,
        })

    follow_ups = [t for t in tasks if t.kind in ("follow_up", "reminder")]
    follow_up_completion = round(
        len([t for t in follow_ups if t.status == "done"]) / len(follow_ups) * 100
    ) if follow_ups else None

    response_hours = []
    for lead in leads:
        first = db.execute(
            select(LeadInteraction).where(LeadInteraction.lead_id == lead.id).order_by(LeadInteraction.created_at)
        ).scalars().first()
        if first and lead.created_at:
            delta = (first.created_at - lead.created_at).total_seconds() / 3600
            response_hours.append(max(0, delta))
    avg_response = round(sum(response_hours) / len(response_hours), 1) if response_hours else None

    return {
        "range_days": days,
        "totals": {
            "opportunities": len(opps),
            "discovered_in_range": len(opps_period),
            "qualified": len(qualified),
            "qualified_percentage": round(len(qualified) / len(opps) * 100) if opps else 0,
            "leads": len(leads),
            "proposals": len(proposals),
            "won_business_value": won_value if won_leads else None,
            "conversion_rate": round(len(won_leads) / len(leads) * 100) if leads else 0,
            "follow_up_completion": follow_up_completion,
            "avg_response_hours": avg_response,
        },
        "lead_funnel": lead_funnel,
        "opportunity_categories": [{"name": k, "value": v} for k, v in category_counts.most_common(8)],
        "lead_sources": [{"name": k, "value": v} for k, v in source_counts.most_common(8)],
        "proposal_pipeline": [{"status": k, "count": v} for k, v in proposal_status.items()],
        "proposal_success_rate": (
            round(len([p for p in proposals if p.status == "won"]) / len(submitted) * 100) if submitted else None
        ),
        "discovery_trend": trend,
        "agent_performance": agent_rows,
    }
