"""Olostep API client.

Endpoints follow the official docs at https://docs.olostep.com:
POST /v1/searches   {query}
POST /v1/scrapes    {url_to_scrape, formats}
POST /v1/maps       {url}
POST /v1/answers    {task, json_format}
Auth: Authorization: Bearer <OLOSTEP_API_KEY>
"""
import httpx

from app.core.config import settings

BASE_URL = "https://api.olostep.com/v1"


class OlostepError(Exception):
    pass


class OlostepClient:
    def __init__(self, api_key: str, timeout: float | None = None):
        if not api_key:
            raise OlostepError("Olostep API key is not configured.")
        self.api_key = api_key
        self.timeout = timeout or settings.HTTP_TIMEOUT_SECONDS

    def _post(self, path: str, payload: dict) -> dict:
        headers = {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}
        last_error = None
        for attempt in range(settings.MAX_AGENT_RETRIES + 1):
            try:
                with httpx.Client(timeout=self.timeout) as client:
                    response = client.post(f"{BASE_URL}{path}", json=payload, headers=headers)
                if response.status_code == 429:
                    last_error = "Olostep rate limit reached (HTTP 429)."
                    continue
                if response.status_code >= 400:
                    raise OlostepError(f"Olostep returned HTTP {response.status_code} for {path}.")
                return response.json()
            except httpx.TimeoutException:
                last_error = "Olostep request timed out."
            except httpx.HTTPError as exc:
                last_error = f"Olostep network error: {exc.__class__.__name__}."
        raise OlostepError(last_error or "Olostep request failed.")

    def search(self, query: str, limit: int = 10) -> list[dict]:
        data = self._post("/searches", {"query": query})
        result = data.get("result") or data
        links = result.get("links") or result.get("results") or []
        return links[:limit]

    def scrape(self, url: str, formats: list[str] | None = None) -> dict:
        return self._post("/scrapes", {"url_to_scrape": url, "formats": formats or ["markdown"]})

    def map_site(self, url: str) -> dict:
        return self._post("/maps", {"url": url})

    def answer(self, task: str, json_format: dict | None = None) -> dict:
        payload = {"task": task}
        if json_format:
            payload["json_format"] = json_format
        return self._post("/answers", payload)
