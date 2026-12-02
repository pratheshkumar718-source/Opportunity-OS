"""n8n integration: trigger published workflows via webhook and inspect executions."""
import httpx

from app.core.config import settings


class N8nError(Exception):
    pass


class N8nClient:
    def __init__(self, base_url: str = "", api_key: str = "", webhook_url: str = ""):
        self.base_url = (base_url or settings.N8N_BASE_URL).rstrip("/")
        self.api_key = api_key or settings.N8N_API_KEY
        self.webhook_url = webhook_url or settings.N8N_WEBHOOK_URL

    @property
    def configured(self) -> bool:
        return bool(self.webhook_url or (self.base_url and self.api_key))

    def trigger(self, payload: dict) -> dict:
        if not self.webhook_url:
            raise N8nError("N8N_WEBHOOK_URL is not configured.")
        try:
            with httpx.Client(timeout=settings.HTTP_TIMEOUT_SECONDS) as client:
                response = client.post(self.webhook_url, json=payload)
        except httpx.HTTPError as exc:
            raise N8nError(f"n8n webhook request failed: {exc.__class__.__name__}.")
        if response.status_code >= 400:
            raise N8nError(f"n8n webhook returned HTTP {response.status_code}.")
        try:
            return response.json()
        except ValueError:
            return {"status": "accepted", "body": response.text[:500]}

    def list_workflows(self) -> list[dict]:
        if not (self.base_url and self.api_key):
            raise N8nError("n8n base URL and API key are not configured.")
        try:
            with httpx.Client(timeout=settings.HTTP_TIMEOUT_SECONDS) as client:
                response = client.get(
                    f"{self.base_url}/api/v1/workflows",
                    headers={"X-N8N-API-KEY": self.api_key},
                )
        except httpx.HTTPError as exc:
            raise N8nError(f"n8n request failed: {exc.__class__.__name__}.")
        if response.status_code >= 400:
            raise N8nError(f"n8n returned HTTP {response.status_code}.")
        return response.json().get("data", [])
