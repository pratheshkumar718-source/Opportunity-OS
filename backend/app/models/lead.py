from sqlalchemy import Column, Float, ForeignKey, Integer, JSON, String, Text

from app.database.base import Base, TimestampMixin, UUIDMixin, WorkspaceMixin


class Lead(Base, UUIDMixin, WorkspaceMixin, TimestampMixin):
    __tablename__ = "leads"

    name = Column(String(160), nullable=False, index=True)
    company_name = Column(String(200), default="")
    company_id = Column(String(36), nullable=True, index=True)
    job_title = Column(String(160), default="")
    email = Column(String(255), default="")
    phone = Column(String(40), default="")
    website = Column(String(255), default="")
    industry = Column(String(120), default="")
    location = Column(String(160), default="")
    source = Column(String(80), default="manual")
    score = Column(Integer, default=0)
    stage = Column(String(40), default="new", index=True)
    estimated_value = Column(Float, default=None)
    currency = Column(String(8), default="INR")
    owner_id = Column(String(36), nullable=True)
    owner_name = Column(String(160), default="")
    notes = Column(Text, default="")
    last_interaction_at = Column(String(40), default="")
    next_follow_up_at = Column(String(40), default="")
    is_demo = Column(String(10), default="false")


class LeadInteraction(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "lead_interactions"

    lead_id = Column(String(36), ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True)
    business_id = Column(String(36), nullable=False, index=True)
    kind = Column(String(40), default="note")
    summary = Column(Text, default="")
    detail = Column(JSON, default=dict)
    author_name = Column(String(160), default="")
