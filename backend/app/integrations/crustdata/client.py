"""Crustdata API client.

Endpoints follow https://docs.crustdata.com (API version 2025-11-01):
POST /company/search       structured + natural-language company search
POST /company/identify     resolve a domain/name to a company
POST /company/enrich       full company profile for domains
POST /person/search        people search
Auth: Authorization: Bearer <CRUSTDATA_API_KEY>; header x-api-version.
"""
import httpx

from app.core.config import settings

BASE_URL = "https://api.crustdata.com"
API_VERSION = "2025-11-01"


class CrustdataError(Exception):
    pass


class CrustdataClient:
    def __init__(self, api_key: str, timeout: float | None = None):
        if not api_key:
            raise CrustdataError("Crustdata API key is not configured.")
        self.api_key = api_key
        self.timeout = timeout or settings.HTTP_TIMEOUT_SECONDS

    def _headers(self) -> dict:
        return {
            "authorization": f"Bearer {self.api_key}",
            "content-type": "application/json",
            "x-api-version": API_VERSION,
        }

    def _post(self, path: str, payload: dict) -> dict:
        last_error = None
        for _ in range(settings.MAX_AGENT_RETRIES + 1):
            try:
                with httpx.Client(timeout=self.timeout) as client:
                    response = client.post(f"{BASE_URL}{path}", json=payload, headers=self._headers())
                if response.status_code == 429:
                    last_error = "Crustdata rate limit reached (HTTP 429)."
                    continue
                if response.status_code in (401, 403):
                    raise CrustdataError("Crustdata rejected the API key or the plan does not include this endpoint.")
                if response.status_code >= 400:
                    raise CrustdataError(f"Crustdata returned HTTP {response.status_code} for {path}.")
                return response.json()
            except httpx.TimeoutException:
                last_error = "Crustdata request timed out."
            except httpx.HTTPError as exc:
                last_error = f"Crustdata network error: {exc.__class__.__name__}."
        raise CrustdataError(last_error or "Crustdata request failed.")

    def search_companies(self, query: str, limit: int = 10) -> list[dict]:
        data = self._post("/company/search", {"query": query, "limit": limit})
        return data.get("results") or data.get("companies") or []

    def enrich(self, domains: list[str]) -> list[dict]:
        data = self._post("/company/enrich", {"domains": domains})
        return data.get("companies") or data.get("results") or ([data] if data.get("company") else [])

    def identify(self, domains: list[str]) -> list[dict]:
        data = self._post("/company/identify", {"domains": domains})
        return data.get("companies") or data.get("results") or []

    def search_people(self, name: str, limit: int = 5) -> list[dict]:
        payload = {"filters": {"field": "basic_profile.name", "type": "=", "value": name}, "limit": limit}
        data = self._post("/person/search", payload)
        return data.get("profiles") or []
