from sqlalchemy import Column, Float, Integer, JSON, String, Text

from app.database.base import Base, TimestampMixin, UUIDMixin, WorkspaceMixin


class Proposal(Base, UUIDMixin, WorkspaceMixin, TimestampMixin):
    __tablename__ = "proposals"

    title = Column(String(300), nullable=False)
    opportunity_id = Column(String(36), nullable=True, index=True)
    lead_id = Column(String(36), nullable=True, index=True)
    company_id = Column(String(36), nullable=True, index=True)
    status = Column(String(30), default="draft", index=True)
    value = Column(Float, default=None)
    currency = Column(String(8), default="INR")
    version = Column(Integer, default=1)
    sections = Column(JSON, default=list)
    placeholders = Column(JSON, default=list)
    generated_by = Column(String(40), default="manual")
    created_by_name = Column(String(160), default="")
    approved_by_name = Column(String(160), default="")
    submitted_at = Column(String(40), default="")


class ProposalVersion(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "proposal_versions"

    proposal_id = Column(String(36), nullable=False, index=True)
    version = Column(Integer, default=1)
    sections = Column(JSON, default=list)
    note = Column(String(255), default="")
    author_name = Column(String(160), default="")
