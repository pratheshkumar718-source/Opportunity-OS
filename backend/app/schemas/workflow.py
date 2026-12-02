from pydantic import BaseModel


class WorkflowIn(BaseModel):
    name: str
    description: str = ""
    trigger: str = "manual"
    conditions: list[dict] = []
    actions: list[dict] = []
    schedule: str = ""
    status: str = "draft"
    executor: str = "local"


class WorkflowUpdateIn(BaseModel):
    name: str | None = None
    description: str | None = None
    trigger: str | None = None
    conditions: list[dict] | None = None
    actions: list[dict] | None = None
    schedule: str | None = None
    status: str | None = None
    executor: str | None = None
