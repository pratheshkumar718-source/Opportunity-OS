from sqlalchemy import Column, DateTime, Integer, JSON, String, Text

from app.database.base import Base, TimestampMixin, UUIDMixin, WorkspaceMixin


class Agent(Base, UUIDMixin, WorkspaceMixin, TimestampMixin):
    __tablename__ = "agents"

    key = Column(String(60), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    description = Column(Text, default="")
    status = Column(String(30), default="active")
    provider = Column(String(60), default="")
    current_task = Column(String(255), default="")
    last_run_at = Column(DateTime, nullable=True)
    total_runs = Column(Integer, default=0)


class AgentRun(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "agent_runs"

    business_id = Column(String(36), nullable=False, index=True)
    agent_id = Column(String(36), nullable=False, index=True)
    agent_key = Column(String(60), default="")
    request = Column(Text, default="")
    input = Column(JSON, default=dict)
    steps = Column(JSON, default=list)
    output = Column(JSON, default=dict)
    evidence = Column(JSON, default=list)
    status = Column(String(30), default="running", index=True)
    error = Column(Text, default="")
    duration_ms = Column(Integer, default=0)
