from pydantic import BaseModel


class TaskIn(BaseModel):
    title: str
    description: str = ""
    priority: str = "medium"
    due_date: str = ""
    kind: str = "general"
    lead_id: str | None = None
    opportunity_id: str | None = None
    proposal_id: str | None = None
    assignee_name: str = ""


class TaskUpdateIn(BaseModel):
    title: str | None = None
    description: str | None = None
    priority: str | None = None
    due_date: str | None = None
    status: str | None = None
    assignee_name: str | None = None
