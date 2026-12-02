from pydantic import BaseModel


class BusinessUpdateIn(BaseModel):
    name: str | None = None
    website: str | None = None
    email: str | None = None
    phone: str | None = None
    country: str | None = None
    state: str | None = None
    city: str | None = None
    registration_number: str | None = None
    gstin: str | None = None
    industry: str | None = None
    category: str | None = None
    company_size: str | None = None
    year_established: int | None = None
    description: str | None = None
    certifications: list[str] | None = None
    licenses: list[str] | None = None
    service_regions: list[str] | None = None
    manufacturing_capacity: str | None = None
    years_experience: int | None = None
    previous_projects: list[dict] | None = None
    available_documents: list[str] | None = None
    growth_objectives: list[str] | None = None
    onboarding_step: int | None = None
    onboarding_complete: bool | None = None


class ItemIn(BaseModel):
    name: str
    description: str = ""
    category: str = ""
    target_industry: str = ""
    keywords: list[str] = []


class InviteMemberIn(BaseModel):
    email: str
    full_name: str
    role: str = "member"


class RoleUpdateIn(BaseModel):
    role: str
