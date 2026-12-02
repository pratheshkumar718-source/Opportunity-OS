"""Qualification agent: deterministic rules over stored requirements."""
from sqlalchemy import select

from app.agents.base import AgentContext
from app.models import Opportunity
from app.services.opportunity_service import run_qualification


def run(ctx: AgentContext):
    db, business = ctx.db, ctx.business
    opportunity_id = ctx.params.get("opportunity_id")
    if opportunity_id:
        opp = db.get(Opportunity, opportunity_id)
        if not opp or opp.business_id != business.id:
            raise ValueError("Opportunity not found in this workspace.")
        targets = [opp]
    else:
        targets = db.execute(
            select(Opportunity).where(
                Opportunity.business_id == business.id,
                Opportunity.archived.is_(False),
                Opportunity.status.in_(["discovered", "under_review"]),
            )
        ).scalars().all()
    ctx.log.add("Load opportunities", detail=f"{len(targets)} candidate(s) to evaluate")

    results = []
    for opp in targets:
        result = run_qualification(db, business, opp)
        results.append({
            "opportunity_id": opp.id,
            "title": opp.title,
            "score": result["overall"],
            "eligibility": result["eligibility"],
            "blocked_by": [c["label"] for c in result["checks"] if c["mandatory"] and c["state"] != "matched"],
        })
        ctx.log.add(
            "Evaluate opportunity",
            status="done" if result["eligibility"] != "not_matched" else "blocked",
            detail=f"{opp.title[:70]} → {result['overall']}/100 ({result['eligibility']})",
        )

    qualified = len([r for r in results if r["eligibility"] == "matched"])
    blocked = len([r for r in results if r["eligibility"] == "not_matched"])
    return {
        "summary": f"Evaluated {len(results)} opportunity(ies): {qualified} eligible, {blocked} blocked by mandatory requirements.",
        "results": results,
        "qualified": qualified,
        "blocked": blocked,
    }, []
