import html
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_workspace
from app.api.serialize import iso, proposal_out
from app.database.database import get_db
from app.models import Lead, Opportunity, Proposal, ProposalVersion
from app.schemas.proposal import ProposalCreateIn, ProposalUpdateIn, SectionGenerateIn
from app.services.proposal_service import build_sections, generate_sections, regenerate_section

router = APIRouter(prefix="/proposals", tags=["proposals"])

STATUSES = ["draft", "pending_approval", "approved", "submitted", "won", "lost"]


@router.get("")
def list_proposals(status_filter: str = "", workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    stmt = select(Proposal).where(Proposal.business_id == business.id)
    if status_filter:
        stmt = stmt.where(Proposal.status == status_filter)
    rows = sorted(db.execute(stmt).scalars().all(), key=lambda p: p.updated_at, reverse=True)
    counts = {s: len([p for p in rows if p.status == s]) for s in STATUSES}
    return {
        "items": [proposal_out(p) for p in rows],
        "counts": counts,
        "total": len(rows),
    }


@router.post("", status_code=201)
def create_proposal(payload: ProposalCreateIn, workspace=Depends(get_workspace), db: Session = Depends(get_db), user=Depends(get_current_user)):
    business, _ = workspace
    opportunity = None
    lead = None
    if payload.opportunity_id:
        opportunity = db.get(Opportunity, payload.opportunity_id)
        if not opportunity or opportunity.business_id != business.id:
            raise HTTPException(status_code=404, detail="Opportunity not found.")
    if payload.lead_id:
        lead = db.get(Lead, payload.lead_id)
        if not lead or lead.business_id != business.id:
            raise HTTPException(status_code=404, detail="Lead not found.")

    if opportunity:
        sections, placeholders = build_sections(business, opportunity, lead)
        title = payload.title or f"Proposal — {opportunity.title[:180]}"
    else:
        placeholder_opp = type("Opp", (), {
            "title": payload.title or "New engagement",
            "organization": lead.company_name if lead else "",
            "description": "",
            "scope_of_work": "",
            "deadline": "",
            "location": lead.location if lead else "",
        })()
        sections, placeholders = build_sections(business, placeholder_opp, lead)
        title = payload.title or "Untitled proposal"

    proposal = Proposal(
        business_id=business.id,
        title=title,
        opportunity_id=opportunity.id if opportunity else None,
        lead_id=lead.id if lead else None,
        company_id=payload.company_id,
        status="draft",
        sections=sections,
        placeholders=placeholders,
        generated_by="template",
        created_by_name=user.full_name,
    )
    db.add(proposal)
    db.flush()
    db.add(ProposalVersion(
        proposal_id=proposal.id, version=1, sections=sections,
        note="Initial draft created", author_name=user.full_name,
    ))
    db.commit()
    return proposal_out(proposal, include_sections=True)


@router.get("/{proposal_id}")
def get_proposal(proposal_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    proposal = db.get(Proposal, proposal_id)
    if not proposal or proposal.business_id != business.id:
        raise HTTPException(status_code=404, detail="Proposal not found.")
    versions = db.execute(
        select(ProposalVersion).where(ProposalVersion.proposal_id == proposal.id)
        .order_by(ProposalVersion.created_at.desc())
    ).scalars().all()
    opportunity = db.get(Opportunity, proposal.opportunity_id) if proposal.opportunity_id else None
    lead = db.get(Lead, proposal.lead_id) if proposal.lead_id else None
    return {
        **proposal_out(proposal, include_sections=True),
        "versions": [
            {"id": v.id, "version": v.version, "note": v.note, "author_name": v.author_name,
             "created_at": iso(v.created_at), "section_count": len(v.sections or [])}
            for v in versions
        ],
        "opportunity": {"id": opportunity.id, "title": opportunity.title,
                        "organization": opportunity.organization, "deadline": opportunity.deadline} if opportunity else None,
        "lead": {"id": lead.id, "name": lead.name, "company_name": lead.company_name} if lead else None,
    }


@router.put("/{proposal_id}")
def update_proposal(proposal_id: str, payload: ProposalUpdateIn, workspace=Depends(get_workspace), db: Session = Depends(get_db), user=Depends(get_current_user)):
    business, _ = workspace
    proposal = db.get(Proposal, proposal_id)
    if not proposal or proposal.business_id != business.id:
        raise HTTPException(status_code=404, detail="Proposal not found.")
    data = payload.model_dump(exclude_unset=True)
    if data.get("status") and data["status"] not in STATUSES:
        raise HTTPException(status_code=422, detail="Invalid proposal status.")
    changed_sections = data.pop("sections", None)
    for key, value in data.items():
        if value is not None:
            setattr(proposal, key, value)
    if changed_sections is not None:
        proposal.sections = changed_sections
        proposal.version = (proposal.version or 1) + 1
        db.add(ProposalVersion(
            proposal_id=proposal.id, version=proposal.version, sections=changed_sections,
            note="Manual edit saved", author_name=user.full_name,
        ))
        proposal.placeholders = [
            f"{s.get('title')}: section needs input" for s in changed_sections if s.get("placeholder")
        ]
    db.commit()
    return proposal_out(proposal, include_sections=True)


@router.post("/{proposal_id}/generate")
def generate_proposal(proposal_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db), user=Depends(get_current_user)):
    business, _ = workspace
    proposal = db.get(Proposal, proposal_id)
    if not proposal or proposal.business_id != business.id:
        raise HTTPException(status_code=404, detail="Proposal not found.")
    opportunity = db.get(Opportunity, proposal.opportunity_id) if proposal.opportunity_id else None
    if not opportunity:
        raise HTTPException(status_code=400, detail="Link this proposal to an opportunity before generating content.")
    sections, placeholders, engine = generate_sections(business, opportunity)
    proposal.sections = sections
    proposal.placeholders = placeholders
    proposal.generated_by = engine
    proposal.version = (proposal.version or 1) + 1
    db.add(ProposalVersion(
        proposal_id=proposal.id, version=proposal.version, sections=sections,
        note=f"Sections regenerated ({engine})", author_name=user.full_name,
    ))
    db.commit()
    return {**proposal_out(proposal, include_sections=True), "engine": engine}


@router.post("/{proposal_id}/sections/regenerate")
def regenerate(proposal_id: str, payload: SectionGenerateIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    proposal = db.get(Proposal, proposal_id)
    if not proposal or proposal.business_id != business.id:
        raise HTTPException(status_code=404, detail="Proposal not found.")
    opportunity = db.get(Opportunity, proposal.opportunity_id) if proposal.opportunity_id else None
    if not opportunity:
        raise HTTPException(status_code=400, detail="Link this proposal to an opportunity first.")
    content = regenerate_section(business, opportunity, payload.section_key, payload.instructions)
    if content is None:
        raise HTTPException(status_code=404, detail="Section not found.")
    sections = list(proposal.sections or [])
    for section in sections:
        if section.get("key") == payload.section_key:
            section["content"] = content
            section["placeholder"] = "[Requires input:" in content
    proposal.sections = sections
    proposal.placeholders = [f"{s.get('title')}: section needs input" for s in sections if s.get("placeholder")]
    db.commit()
    return proposal_out(proposal, include_sections=True)


@router.post("/{proposal_id}/approve")
def approve(proposal_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db), user=Depends(get_current_user)):
    business, role = workspace
    if role not in ("owner", "administrator", "manager"):
        raise HTTPException(status_code=403, detail="Only an owner, administrator or manager can approve a proposal.")
    proposal = db.get(Proposal, proposal_id)
    if not proposal or proposal.business_id != business.id:
        raise HTTPException(status_code=404, detail="Proposal not found.")
    if proposal.status not in ("draft", "pending_approval"):
        raise HTTPException(status_code=400, detail="Only draft proposals can be approved.")
    proposal.status = "approved"
    proposal.approved_by_name = user.full_name
    db.commit()
    return proposal_out(proposal)


@router.post("/{proposal_id}/submit")
def submit(proposal_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    proposal = db.get(Proposal, proposal_id)
    if not proposal or proposal.business_id != business.id:
        raise HTTPException(status_code=404, detail="Proposal not found.")
    if proposal.status != "approved":
        raise HTTPException(status_code=400, detail="A proposal must be approved before it is marked submitted.")
    proposal.status = "submitted"
    proposal.submitted_at = datetime.utcnow().isoformat()
    db.commit()
    return proposal_out(proposal)


@router.get("/{proposal_id}/export")
def export_proposal(proposal_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    """Printable HTML document — the browser's print dialog produces the PDF."""
    business, _ = workspace
    proposal = db.get(Proposal, proposal_id)
    if not proposal or proposal.business_id != business.id:
        raise HTTPException(status_code=404, detail="Proposal not found.")
    parts = []
    for section in proposal.sections or []:
        parts.append(
            f"<section><h2>{html.escape(section.get('title', ''))}</h2>"
            f"<p>{html.escape(section.get('content', '')).replace(chr(10), '<br/>')}</p></section>"
        )
    document = f"""<!doctype html>
<html><head><meta charset="utf-8"/><title>{html.escape(proposal.title)}</title>
<style>
body{{font-family:Georgia,serif;max-width:760px;margin:48px auto;color:#172033;line-height:1.65;padding:0 24px}}
h1{{font-size:30px;margin-bottom:4px}} .meta{{color:#718096;font-size:13px;margin-bottom:32px}}
h2{{font-size:18px;margin-top:32px;border-bottom:1px solid #e2e8f0;padding-bottom:6px}}
section p{{font-size:14.5px;white-space:pre-wrap}} footer{{margin-top:48px;font-size:12px;color:#718096}}
@media print{{body{{margin:0}}}}
</style></head><body>
<h1>{html.escape(proposal.title)}</h1>
<div class="meta">{html.escape(business.name)} · Version {proposal.version} · Status {html.escape(proposal.status)}</div>
{''.join(parts)}
<footer>Prepared by {html.escape(business.name)}. Sections marked [Requires input: ...] must be completed before submission.</footer>
</body></html>"""
    return {"html": document, "title": proposal.title}
