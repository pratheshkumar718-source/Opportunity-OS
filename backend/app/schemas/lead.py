from pydantic import BaseModel


class LeadIn(BaseModel):
    name: str
    company_name: str = ""
    company_id: str | None = None
    job_title: str = ""
    email: str = ""
    phone: str = ""
    website: str = ""
    industry: str = ""
    location: str = ""
    source: str = "manual"
    score: int = 0
    stage: str = "new"
    estimated_value: float | None = None
    currency: str = "INR"
    notes: str = ""
    next_follow_up_at: str = ""
    owner_name: str = ""


class LeadUpdateIn(BaseModel):
    name: str | None = None
    company_name: str | None = None
    job_title: str | None = None
    email: str | None = None
    phone: str | None = None
    website: str | None = None
    industry: str | None = None
    location: str | None = None
    stage: str | None = None
    score: int | None = None
    estimated_value: float | None = None
    notes: str | None = None
    next_follow_up_at: str | None = None
    owner_name: str | None = None


class InteractionIn(BaseModel):
    kind: str = "note"
    summary: str


class CsvImportIn(BaseModel):
    csv: str
