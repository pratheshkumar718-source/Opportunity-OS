from pydantic import BaseModel


class AgentRunIn(BaseModel):
    request: str = ""
    params: dict = {}
