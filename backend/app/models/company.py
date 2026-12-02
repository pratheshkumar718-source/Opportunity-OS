from sqlalchemy import Column, JSON, String, Text

from app.database.base import Base, TimestampMixin, UUIDMixin, WorkspaceMixin


class Company(Base, UUIDMixin, WorkspaceMixin, TimestampMixin):
    __tablename__ = "companies"

    name = Column(String(200), nullable=False, index=True)
    industry = Column(String(120), default="")
    website = Column(String(255), default="")
    hq = Column(String(160), default="")
    size = Column(String(60), default="")
    description = Column(Text, default="")
    signals = Column(JSON, default=list)
    research_sources = Column(JSON, default=list)
    source = Column(String(80), default="manual")
    source_url = Column(String(500), default="")
    data_confidence = Column(String(30), default="unverified")
    last_enriched_at = Column(String(40), default="")
    is_demo = Column(String(10), default="false")
