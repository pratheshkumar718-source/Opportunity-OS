from sqlalchemy import Column, DateTime, Integer, JSON, String, Text

from app.database.base import Base, TimestampMixin, UUIDMixin, WorkspaceMixin


class Workflow(Base, UUIDMixin, WorkspaceMixin, TimestampMixin):
    __tablename__ = "workflows"

    name = Column(String(200), nullable=False)
    description = Column(Text, default="")
    trigger = Column(String(60), default="manual")
    conditions = Column(JSON, default=list)
    actions = Column(JSON, default=list)
    schedule = Column(String(120), default="")
    status = Column(String(30), default="draft", index=True)
    executor = Column(String(30), default="local")
    last_run_at = Column(DateTime, nullable=True)
    run_count = Column(Integer, default=0)


class WorkflowRun(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workflow_runs"

    business_id = Column(String(36), nullable=False, index=True)
    workflow_id = Column(String(36), nullable=False, index=True)
    trigger = Column(String(60), default="manual")
    status = Column(String(30), default="running")
    duration_ms = Column(Integer, default=0)
    error = Column(Text, default="")
    log = Column(JSON, default=list)
    executor = Column(String(30), default="local")
