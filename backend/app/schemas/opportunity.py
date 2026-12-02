from pydantic import BaseModel


class OpportunityCreateIn(BaseModel):
    title: str
    organization: str = ""
    category: str = "tender"
    industry: str = ""
    location: str = ""
    description: str = ""
    scope_of_work: str = ""
    deadline: str = ""
    budget_min: float | None = None
    budget_max: float | None = None
    currency: str = "INR"
    source_name: str = "manual"
    source_url: str = ""


class StatusIn(BaseModel):
    status: str


class DiscoverySearchIn(BaseModel):
    mode: str = "procurement"
    industry: str = ""
    product_service: str = ""
    location: str = ""
    opportunity_type: str = ""
    keywords: str = ""
    budget_min: float | None = None
    budget_max: float | None = None
    deadline_from: str = ""
    deadline_to: str = ""
    dataset: str = "live"
