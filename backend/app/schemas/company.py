from pydantic import BaseModel


class CompanyIn(BaseModel):
    name: str
    industry: str = ""
    website: str = ""
    hq: str = ""
    size: str = ""
    description: str = ""
    source: str = "manual"
    source_url: str = ""


class CompanyUpdateIn(BaseModel):
    name: str | None = None
    industry: str | None = None
    website: str | None = None
    hq: str | None = None
    size: str | None = None
    description: str | None = None
    signals: list[dict] | None = None
