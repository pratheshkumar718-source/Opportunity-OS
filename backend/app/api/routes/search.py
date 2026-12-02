from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_workspace
from app.api.serialize import company_out, lead_out, opportunity_out, proposal_out
from app.database.database import get_db
from app.models import Company, Lead, Opportunity, Proposal

router = APIRouter(prefix="/search", tags=["search"])


@router.get("")
def search(q: str = Query(default="", max_length=120), workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    if len(q.strip()) < 2:
        return {"query": q, "groups": []}
    like = f"%{q.strip()}%"
    opps = db.execute(
        select(Opportunity).where(
            Opportunity.business_id == business.id,
            Opportunity.title.ilike(like) | Opportunity.organization.ilike(like),
        ).limit(5)
    ).scalars().all()
    leads = db.execute(
        select(Lead).where(
            Lead.business_id == business.id,
            Lead.name.ilike(like) | Lead.company_name.ilike(like) | Lead.email.ilike(like),
        ).limit(5)
    ).scalars().all()
    companies = db.execute(
        select(Company).where(Company.business_id == business.id, Company.name.ilike(like)).limit(5)
    ).scalars().all()
    proposals = db.execute(
        select(Proposal).where(Proposal.business_id == business.id, Proposal.title.ilike(like)).limit(5)
    ).scalars().all()

    groups = []
    if opps:
        groups.append({"label": "Opportunities", "items": [
            {"id": o.id, "title": o.title, "subtitle": o.organization, "href": f"/app/opportunities/{o.id}"}
            for o in opps
        ]})
    if leads:
        groups.append({"label": "Leads", "items": [
            {"id": l.id, "title": l.name, "subtitle": l.company_name, "href": f"/app/leads/{l.id}"}
            for l in leads
        ]})
    if companies:
        groups.append({"label": "Companies", "items": [
            {"id": c.id, "title": c.name, "subtitle": c.industry, "href": f"/app/companies/{c.id}"}
            for c in companies
        ]})
    if proposals:
        groups.append({"label": "Proposals", "items": [
            {"id": p.id, "title": p.title, "subtitle": p.status, "href": f"/app/proposals/{p.id}"}
            for p in proposals
        ]})
    return {"query": q, "groups": groups}
