from pydantic import BaseModel


class ProposalCreateIn(BaseModel):
    title: str = ""
    opportunity_id: str | None = None
    lead_id: str | None = None
    company_id: str | None = None
    template: str = "standard"


class ProposalUpdateIn(BaseModel):
    title: str | None = None
    status: str | None = None
    value: float | None = None
    sections: list[dict] | None = None


class SectionGenerateIn(BaseModel):
    section_key: str
    instructions: str = ""
