from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_workspace
from app.database.database import get_db
from app.models import Lead, LeadInteraction, Opportunity, Proposal, Task

router = APIRouter(prefix="/calendar", tags=["calendar"])


@router.get("")
def events(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    items = []

    for opp in db.execute(select(Opportunity).where(Opportunity.business_id == business.id)).scalars().all():
        if opp.deadline:
            items.append({"id": f"opp-{opp.id}", "date": opp.deadline[:10], "title": opp.title,
                          "kind": "deadline", "href": f"/app/opportunities/{opp.id}",
                          "detail": opp.organization or opp.category})

    for task in db.execute(select(Task).where(Task.business_id == business.id)).scalars().all():
        if task.due_date:
            items.append({"id": f"task-{task.id}", "date": task.due_date[:10], "title": task.title,
                          "kind": "task", "href": "/app/tasks", "detail": f"{task.priority} priority"})

    for proposal in db.execute(select(Proposal).where(Proposal.business_id == business.id)).scalars().all():
        date_value = (proposal.submitted_at or proposal.updated_at.isoformat())[:10]
        items.append({"id": f"prop-{proposal.id}", "date": date_value, "title": proposal.title,
                      "kind": "proposal", "href": f"/app/proposals/{proposal.id}", "detail": proposal.status})

    for lead in db.execute(select(Lead).where(Lead.business_id == business.id)).scalars().all():
        if lead.next_follow_up_at:
            items.append({"id": f"lead-{lead.id}", "date": lead.next_follow_up_at[:10],
                          "title": f"Follow up: {lead.name}", "kind": "follow_up",
                          "href": f"/app/leads/{lead.id}", "detail": lead.company_name or lead.stage})

    meetings = db.execute(
        select(LeadInteraction).where(LeadInteraction.business_id == business.id, LeadInteraction.kind == "meeting")
    ).scalars().all()
    for meeting in meetings:
        items.append({"id": f"int-{meeting.id}", "date": meeting.created_at.date().isoformat(),
                      "title": meeting.summary[:120], "kind": "meeting",
                      "href": f"/app/leads/{meeting.lead_id}", "detail": "Meeting"})

    items.sort(key=lambda e: e["date"])
    return {"items": items, "counts": {
        "deadline": len([i for i in items if i["kind"] == "deadline"]),
        "task": len([i for i in items if i["kind"] == "task"]),
        "follow_up": len([i for i in items if i["kind"] == "follow_up"]),
    }}
