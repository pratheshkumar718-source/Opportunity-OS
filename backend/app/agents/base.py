"""Shared agent execution helpers."""

import time
from datetime import datetime


class IntegrationNotConfigured(Exception):
    pass


class StepLog:
    def __init__(self):
        self.steps = []
        self.started = time.time()

    def add(self, name: str, status: str = "done", detail: str = "", **extra):
        self.steps.append({
            "name": name,
            "status": status,
            "detail": detail,
            "at": datetime.utcnow().isoformat(),
            "elapsed_ms": int((time.time() - self.started) * 1000),
            **extra,
        })

    def duration_ms(self) -> int:
        return int((time.time() - self.started) * 1000)


class AgentContext:
    def __init__(self, db, business, agent, params, log: StepLog, user_name: str = ""):
        self.db = db
        self.business = business
        self.agent = agent
        self.params = params or {}
        self.log = log
        self.user_name = user_name
