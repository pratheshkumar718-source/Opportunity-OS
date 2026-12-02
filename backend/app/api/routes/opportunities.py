from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_workspace
from app.api.serialize import evidence_out, match_out, opportunity_out, proposal_out
from app.database.database import get_db
from app.models import (
    AuditLog,
    EvidenceRecord,
    Lead,
    Opportunity,
    OpportunityMatch,
    OpportunityRequirement,
    OpportunitySource,
    Proposal,
)
from app.schemas.opportunity import OpportunityCreateIn, StatusIn
from app.services.opportunity_service import run_qualification

router = APIRouter(prefix="/opportunities", tags=["opportunities"])


@router.get("")
def list_opportunities(
    search: str = "",
    status_filter: str = Query(default="", alias="status"),
    category: str = "",
    location: str = "",
    eligibility: str = "",
    min_score: int = 0,
    deadline_before: str = "",
    source: str = "",
    sort: str = "recent",
    page: int = 1,
    page_size: int = 20,
    include_archived: bool = False,
    workspace=Depends(get_workspace),
    db: Session = Depends(get_db),
):
    business, _ = workspace
    stmt = select(Opportunity).where(Opportunity.business_id == business.id)
    if not include_archived:
        stmt = stmt.where(Opportunity.archived.is_(False))
    if status_filter:
        stmt = stmt.where(Opportunity.status == status_filter)
    if category:
        stmt = stmt.where(Opportunity.category == category)
    if eligibility:
        stmt = stmt.where(Opportunity.eligibility == eligibility)
    if min_score:
        stmt = stmt.where(Opportunity.match_score >= min_score)
    if source:
        stmt = stmt.where(Opportunity.source_name == source)
    if deadline_before:
        stmt = stmt.where(Opportunity.deadline <= deadline_before)
    if location:
        stmt = stmt.where(Opportunity.location.ilike(f"%{location}%"))
    if search:
        like = f"%{search}%"
        stmt = stmt.where(
            Opportunity.title.ilike(like)
            | Opportunity.organization.ilike(like)
            | Opportunity.description.ilike(like)
        )
    rows = db.execute(stmt).scalars().all()

    if sort == "deadline":
        rows = sorted(rows, key=lambda o: o.deadline or "9999")
    elif sort == "budget":
        rows = sorted(rows, key=lambda o: o.budget_max or 0, reverse=True)
    elif sort == "relevance":
        rows = sorted(rows, key=lambda o: o.match_score, reverse=True)
    else:
        rows = sorted(rows, key=lambda o: o.created_at, reverse=True)

    total = len(rows)
    page = max(1, page)
    page_size = min(max(1, page_size), 100)
    start = (page - 1) * page_size
    items = rows[start:start + page_size]
    categories = sorted({o.category for o in rows if o.category})
    sources = sorted({o.source_name for o in rows if o.source_name})
    return {
        "items": [opportunity_out(o) for o in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "facets": {"categories": categories, "sources": sources},
    }


@router.post("", status_code=201)
def create_opportunity(payload: OpportunityCreateIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    opp = Opportunity(business_id=business.id, status="discovered", **payload.model_dump())
    db.add(opp)
    db.flush()
    db.add(OpportunitySource(
        opportunity_id=opp.id, provider="manual", url=opp.source_url,
        title=opp.title, retrieved_at=datetime.utcnow().isoformat(),
    ))
    db.add(AuditLog(business_id=business.id, action="opportunity.created", entity="opportunity", entity_id=opp.id))
    db.commit()
    return opportunity_out(opp)


@router.get("/{opportunity_id}")
def get_opportunity(opportunity_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    opp = db.get(Opportunity, opportunity_id)
    if not opp or opp.business_id != business.id:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    requirements = db.execute(
        select(OpportunityRequirement).where(OpportunityRequirement.opportunity_id == opp.id)
    ).scalars().all()
    match = db.execute(
        select(OpportunityMatch).where(
            OpportunityMatch.opportunity_id == opp.id, OpportunityMatch.business_id == business.id
        )
    ).scalars().first()
    evidence = db.execute(
        select(EvidenceRecord).where(
            EvidenceRecord.business_id == business.id, EvidenceRecord.opportunity_id == opp.id
        ).order_by(EvidenceRecord.created_at.desc())
    ).scalars().all()
    sources = db.execute(
        select(OpportunitySource).where(OpportunitySource.opportunity_id == opp.id)
    ).scalars().all()
    proposals = db.execute(
        select(Proposal).where(Proposal.business_id == business.id, Proposal.opportunity_id == opp.id)
    ).scalars().all()
    activity = db.execute(
        select(AuditLog).where(AuditLog.business_id == business.id, AuditLog.entity_id == opp.id)
        .order_by(AuditLog.created_at.desc()).limit(20)
    ).scalars().all()
    return {
        **opportunity_out(opp, requirements=requirements, detail=True),
        "match": match_out(match),
        "evidence": [evidence_out(e) for e in evidence],
        "sources": [
            {"id": s.id, "provider": s.provider, "url": s.url, "title": s.title,
             "published_at": s.published_at, "retrieved_at": s.retrieved_at}
            for s in sources
        ],
        "proposals": [proposal_out(p) for p in proposals],
        "activity": [
            {"id": a.id, "action": a.action, "at": a.created_at.isoformat(), "actor": a.actor_name or "System"}
            for a in activity
        ],
    }


@router.post("/{opportunity_id}/qualify")
def qualify(opportunity_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    opp = db.get(Opportunity, opportunity_id)
    if not opp or opp.business_id != business.id:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    result = run_qualification(db, business, opp)
    db.add(AuditLog(
        business_id=business.id, action="opportunity.qualified", entity="opportunity", entity_id=opp.id,
        meta={"score": result["overall"], "eligibility": result["eligibility"]},
    ))
    db.commit()
    return {
        "match": {
            "id": result["id"],
            "overall": result["overall"],
            "eligibility": result["eligibility"],
            "explanation": result["explanation"],
            "missing_information": result["missing_information"],
            "recommendations": result["recommendations"],
            "dimensions": result["dimensions"],
            "checks": result["checks"],
            "engine": result["engine"],
        },
        "opportunity": opportunity_out(opp),
    }


@router.post("/{opportunity_id}/save")
def save_opportunity(opportunity_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    opp = db.get(Opportunity, opportunity_id)
    if not opp or opp.business_id != business.id:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    opp.status = "saved" if opp.status == "discovered" else opp.status
    db.commit()
    return opportunity_out(opp)


@router.patch("/{opportunity_id}/status")
def update_status(opportunity_id: str, payload: StatusIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    opp = db.get(Opportunity, opportunity_id)
    if not opp or opp.business_id != business.id:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    allowed = {"discovered", "saved", "under_review", "qualified", "proposal_prepared", "submitted", "won", "lost", "archived"}
    if payload.status not in allowed:
        raise HTTPException(status_code=422, detail=f"Status must be one of: {', '.join(sorted(allowed))}")
    opp.status = payload.status
    if payload.status == "archived":
        opp.archived = True
    db.add(AuditLog(business_id=business.id, action=f"opportunity.status.{payload.status}",
                    entity="opportunity", entity_id=opp.id))
    db.commit()
    return opportunity_out(opp)


@router.post("/{opportunity_id}/requirements", status_code=201)
def add_requirement(opportunity_id: str, payload: dict, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    opp = db.get(Opportunity, opportunity_id)
    if not opp or opp.business_id != business.id:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    if not payload.get("label"):
        raise HTTPException(status_code=422, detail="A requirement label is required.")
    req = OpportunityRequirement(
        opportunity_id=opp.id,
        label=payload["label"],
        value=payload.get("value", ""),
        kind=payload.get("kind", "capability"),
        mandatory=bool(payload.get("mandatory", False)),
        category=payload.get("category", ""),
    )
    db.add(req)
    db.commit()
    return {"id": req.id, "label": req.label, "value": req.value, "kind": req.kind,
            "mandatory": req.mandatory, "category": req.category}


@router.post("/{opportunity_id}/convert-to-lead")
def convert_to_lead(opportunity_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    opp = db.get(Opportunity, opportunity_id)
    if not opp or opp.business_id != business.id:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    lead = Lead(
        business_id=business.id,
        name=opp.organization or "Buyer contact",
        company_name=opp.organization,
        industry=opp.industry,
        location=opp.location,
        source=opp.source_name or "opportunity",
        stage="researched",
        notes=f"Created from opportunity: {opp.title}",
    )
    db.add(lead)
    db.commit()
    return {"id": lead.id, "detail": "Lead created from opportunity."}
