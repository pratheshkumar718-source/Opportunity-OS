from pydantic import BaseModel


class IntegrationConfigIn(BaseModel):
    credentials: dict = {}
    config: dict = {}


class SearchIn(BaseModel):
    query: str
