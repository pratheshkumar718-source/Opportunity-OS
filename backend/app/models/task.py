from sqlalchemy import Boolean, Column, JSON, String, Text

from app.database.base import Base, TimestampMixin, UUIDMixin, WorkspaceMixin


class Task(Base, UUIDMixin, WorkspaceMixin, TimestampMixin):
    __tablename__ = "tasks"

    title = Column(String(240), nullable=False)
    description = Column(Text, default="")
    priority = Column(String(20), default="medium", index=True)
    due_date = Column(String(40), default="")
    status = Column(String(20), default="open", index=True)
    kind = Column(String(40), default="general")
    lead_id = Column(String(36), nullable=True, index=True)
    opportunity_id = Column(String(36), nullable=True, index=True)
    proposal_id = Column(String(36), nullable=True)
    assignee_name = Column(String(160), default="")
    completed_at = Column(String(40), default="")


class Notification(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "notifications"

    business_id = Column(String(36), nullable=False, index=True)
    user_id = Column(String(36), nullable=True, index=True)
    title = Column(String(200), default="")
    body = Column(Text, default="")
    kind = Column(String(40), default="info")
    read = Column(Boolean, default=False, nullable=False)
    link = Column(String(300), default="")
