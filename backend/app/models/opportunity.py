from sqlalchemy import Boolean, Column, Float, Integer, JSON, String, Text

from app.database.base import Base, TimestampMixin, UUIDMixin, WorkspaceMixin


class Opportunity(Base, UUIDMixin, WorkspaceMixin, TimestampMixin):
    __tablename__ = "opportunities"

    title = Column(String(300), nullable=False, index=True)
    organization = Column(String(200), default="")
    category = Column(String(80), default="", index=True)
    industry = Column(String(120), default="")
    location = Column(String(160), default="")
    description = Column(Text, default="")
    scope_of_work = Column(Text, default="")
    deadline = Column(String(40), default="")
    published_at = Column(String(40), default="")
    budget_min = Column(Float, default=None)
    budget_max = Column(Float, default=None)
    currency = Column(String(8), default="INR")
    status = Column(String(40), default="discovered", index=True)
    match_score = Column(Integer, default=0)
    eligibility = Column(String(30), default="unknown")
    source_name = Column(String(120), default="")
    source_url = Column(String(700), default="")
    last_verified_at = Column(String(40), default="")
    is_demo = Column(Boolean, default=False)
    archived = Column(Boolean, default=False)


class OpportunitySource(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "opportunity_sources"

    opportunity_id = Column(String(36), nullable=False, index=True)
    provider = Column(String(60), default="")
    url = Column(String(700), default="")
    title = Column(String(300), default="")
    published_at = Column(String(40), default="")
    retrieved_at = Column(String(40), default="")


class OpportunityRequirement(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "opportunity_requirements"

    opportunity_id = Column(String(36), nullable=False, index=True)
    label = Column(String(240), nullable=False)
    value = Column(Text, default="")
    kind = Column(String(40), default="capability")
    mandatory = Column(Boolean, default=False)
    category = Column(String(60), default="")


class OpportunityMatch(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "opportunity_matches"

    opportunity_id = Column(String(36), nullable=False, index=True)
    business_id = Column(String(36), nullable=False, index=True)
    overall = Column(Integer, default=0)
    product_score = Column(Integer, default=0)
    location_score = Column(Integer, default=0)
    eligibility_score = Column(Integer, default=0)
    capability_score = Column(Integer, default=0)
    deadline_score = Column(Integer, default=0)
    eligibility = Column(String(30), default="unknown")
    explanation = Column(Text, default="")
    missing_information = Column(JSON, default=list)
    recommendations = Column(JSON, default=list)
    dimensions = Column(JSON, default=list)
    engine = Column(String(40), default="rules")


class EvidenceRecord(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "evidence_records"

    business_id = Column(String(36), nullable=False, index=True)
    opportunity_id = Column(String(36), nullable=True, index=True)
    company_id = Column(String(36), nullable=True, index=True)
    field = Column(String(120), default="")
    value = Column(Text, default="")
    source_url = Column(String(700), default="")
    quote = Column(Text, default="")
    retrieved_at = Column(String(40), default="")
    status = Column(String(30), default="extracted")
    provider = Column(String(60), default="")


class DiscoveryJob(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "discovery_jobs"

    business_id = Column(String(36), nullable=False, index=True)
    mode = Column(String(40), default="procurement")
    params = Column(JSON, default=dict)
    status = Column(String(30), default="queued")
    stage = Column(String(80), default="queued")
    progress = Column(Integer, default=0)
    stages = Column(JSON, default=list)
    results_count = Column(Integer, default=0)
    error = Column(Text, default="")
    source_mode = Column(String(40), default="live")
    completed_at = Column(String(40), default="")
