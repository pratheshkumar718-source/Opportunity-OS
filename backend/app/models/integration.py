from sqlalchemy import Column, JSON, String, Text

from app.database.base import Base, TimestampMixin, UUIDMixin, WorkspaceMixin


class Integration(Base, UUIDMixin, WorkspaceMixin, TimestampMixin):
    __tablename__ = "integrations"

    provider = Column(String(60), nullable=False, index=True)
    status = Column(String(30), default="disconnected")
    credentials = Column(Text, default="")
    config = Column(JSON, default=dict)
    last_success_at = Column(String(40), default="")
    last_error = Column(Text, default="")
    last_tested_at = Column(String(40), default="")


class AuditLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "audit_logs"

    business_id = Column(String(36), nullable=True, index=True)
    user_id = Column(String(36), nullable=True)
    actor_name = Column(String(160), default="")
    action = Column(String(120), default="")
    entity = Column(String(80), default="")
    entity_id = Column(String(36), default="")
    meta = Column(JSON, default=dict)
