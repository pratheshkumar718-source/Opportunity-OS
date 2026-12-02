import csv
import io
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_workspace
from app.api.serialize import iso, lead_out, opportunity_out, proposal_out, task_out
from app.database.database import get_db
from app.models import AuditLog, Company, Lead, LeadInteraction, Opportunity, Proposal, Task
from app.schemas.lead import CsvImportIn, InteractionIn, LeadIn, LeadUpdateIn

router = APIRouter(prefix="/leads", tags=["leads"])

STAGES = ["new", "researched", "qualified", "contacted", "meeting_scheduled",
          "proposal_sent", "negotiation", "won", "lost"]

CSV_COLUMNS = ["name", "company_name", "job_title", "email", "phone", "industry", "location", "stage", "score", "notes"]


@router.get("")
def list_leads(
    search: str = "",
    stage: str = "",
    source: str = "",
    owner: str = "",
    page: int = 1,
    page_size: int = 50,
    workspace=Depends(get_workspace),
    db: Session = Depends(get_db),
):
    business, _ = workspace
    stmt = select(Lead).where(Lead.business_id == business.id)
    if stage:
        stmt = stmt.where(Lead.stage == stage)
    if source:
        stmt = stmt.where(Lead.source == source)
    if owner:
        stmt = stmt.where(Lead.owner_name == owner)
    if search:
        like = f"%{search}%"
        stmt = stmt.where(Lead.name.ilike(like) | Lead.company_name.ilike(like) | Lead.email.ilike(like))
    rows = sorted(db.execute(stmt).scalars().all(), key=lambda l: l.created_at, reverse=True)
    total = len(rows)
    page = max(1, page)
    page_size = min(max(1, page_size), 200)
    items = rows[(page - 1) * page_size: page * page_size]
    buckets = {s: len([l for l in rows if l.stage == s]) for s in STAGES}
    return {
        "items": [lead_out(l) for l in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "stages": [{"key": s, "label": s.replace("_", " ").title(), "count": buckets[s]} for s in STAGES],
        "sources": sorted({l.source for l in rows if l.source}),
    }


@router.post("", status_code=201)
def create_lead(payload: LeadIn, workspace=Depends(get_workspace), db: Session = Depends(get_db), user=Depends(get_current_user)):
    business, _ = workspace
    data = payload.model_dump()
    data["owner_name"] = data.get("owner_name") or user.full_name
    lead = Lead(business_id=business.id, last_interaction_at=datetime.utcnow().isoformat(), **data)
    db.add(lead)
    db.add(AuditLog(business_id=business.id, action="lead.created", entity="lead", actor_name=user.full_name))
    db.commit()
    return lead_out(lead)


@router.get("/export")
def export_leads(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    rows = db.execute(select(Lead).where(Lead.business_id == business.id)).scalars().all()
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(CSV_COLUMNS)
    for lead in rows:
        writer.writerow([
            lead.name, lead.company_name, lead.job_title, lead.email, lead.phone,
            lead.industry, lead.location, lead.stage, lead.score, (lead.notes or "").replace("\n", " "),
        ])
    return Response(
        content=buffer.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=leads.csv"},
    )


@router.post("/import")
def import_leads(payload: CsvImportIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    reader = csv.DictReader(io.StringIO(payload.csv))
    created, skipped, errors = 0, 0, []
    for index, row in enumerate(reader, start=2):
        name = (row.get("name") or "").strip()
        if not name:
            errors.append(f"Row {index}: missing name")
            continue
        email = (row.get("email") or "").strip().lower()
        if email:
            exists = db.execute(
                select(Lead).where(Lead.business_id == business.id, Lead.email == email)
            ).scalars().first()
            if exists:
                skipped += 1
                continue
        stage = (row.get("stage") or "new").strip().lower().replace(" ", "_")
        if stage not in STAGES:
            stage = "new"
        try:
            score = int(float(row.get("score") or 0))
        except ValueError:
            score = 0
        db.add(Lead(
            business_id=business.id,
            name=name[:160],
            company_name=(row.get("company_name") or "").strip()[:200],
            job_title=(row.get("job_title") or "").strip()[:160],
            email=email,
            phone=(row.get("phone") or "").strip()[:40],
            industry=(row.get("industry") or "").strip()[:120],
            location=(row.get("location") or "").strip()[:160],
            stage=stage,
            score=max(0, min(100, score)),
            notes=(row.get("notes") or "").strip(),
            source="csv_import",
        ))
        created += 1
    db.commit()
    return {"created": created, "skipped": skipped, "errors": errors[:10]}


@router.get("/{lead_id}")
def get_lead(lead_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    lead = db.get(Lead, lead_id)
    if not lead or lead.business_id != business.id:
        raise HTTPException(status_code=404, detail="Lead not found.")
    interactions = db.execute(
        select(LeadInteraction).where(LeadInteraction.lead_id == lead.id)
        .order_by(LeadInteraction.created_at.desc())
    ).scalars().all()
    tasks = db.execute(select(Task).where(Task.business_id == business.id, Task.lead_id == lead.id)).scalars().all()
    proposals = db.execute(
        select(Proposal).where(Proposal.business_id == business.id, Proposal.lead_id == lead.id)
    ).scalars().all()
    company = db.get(Company, lead.company_id) if lead.company_id else None
    return {
        **lead_out(lead),
        "company": {"id": company.id, "name": company.name, "industry": company.industry,
                    "website": company.website, "hq": company.hq, "size": company.size,
                    "description": company.description, "signals": company.signals or []} if company else None,
        "interactions": [
            {"id": i.id, "kind": i.kind, "summary": i.summary, "author_name": i.author_name,
             "created_at": iso(i.created_at)}
            for i in interactions
        ],
        "tasks": [task_out(t) for t in tasks],
        "proposals": [proposal_out(p) for p in proposals],
    }


@router.put("/{lead_id}")
def update_lead(lead_id: str, payload: LeadUpdateIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    lead = db.get(Lead, lead_id)
    if not lead or lead.business_id != business.id:
        raise HTTPException(status_code=404, detail="Lead not found.")
    data = payload.model_dump(exclude_unset=True)
    if data.get("stage") and data["stage"] not in STAGES:
        raise HTTPException(status_code=422, detail="Invalid pipeline stage.")
    for key, value in data.items():
        if value is not None:
            setattr(lead, key, value)
    db.commit()
    return lead_out(lead)


@router.delete("/{lead_id}")
def delete_lead(lead_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    lead = db.get(Lead, lead_id)
    if not lead or lead.business_id != business.id:
        raise HTTPException(status_code=404, detail="Lead not found.")
    db.delete(lead)
    db.commit()
    return {"detail": "Lead deleted."}


@router.post("/{lead_id}/interactions", status_code=201)
def add_interaction(lead_id: str, payload: InteractionIn, workspace=Depends(get_workspace), db: Session = Depends(get_db), user=Depends(get_current_user)):
    business, _ = workspace
    lead = db.get(Lead, lead_id)
    if not lead or lead.business_id != business.id:
        raise HTTPException(status_code=404, detail="Lead not found.")
    interaction = LeadInteraction(
        lead_id=lead.id,
        business_id=business.id,
        kind=payload.kind,
        summary=payload.summary,
        author_name=user.full_name,
    )
    lead.last_interaction_at = datetime.utcnow().isoformat()
    db.add(interaction)
    db.commit()
    return {"id": interaction.id, "kind": interaction.kind, "summary": interaction.summary,
            "author_name": interaction.author_name, "created_at": iso(interaction.created_at)}


@router.post("/{lead_id}/convert-to-opportunity")
def convert_to_opportunity(lead_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    lead = db.get(Lead, lead_id)
    if not lead or lead.business_id != business.id:
        raise HTTPException(status_code=404, detail="Lead not found.")
    opp = Opportunity(
        business_id=business.id,
        title=f"Engagement — {lead.company_name or lead.name}",
        organization=lead.company_name,
        category="b2b",
        industry=lead.industry,
        location=lead.location,
        description=lead.notes,
        status="under_review",
        source_name="CRM lead",
    )
    db.add(opp)
    db.commit()
    return {"id": opp.id, "detail": "Opportunity created from lead."}
