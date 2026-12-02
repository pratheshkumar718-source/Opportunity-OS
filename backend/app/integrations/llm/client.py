"""OpenAI-compatible LLM client used for drafting and extraction only."""
import httpx

from app.core.config import settings


class LlmError(Exception):
    pass


def chat(system: str, user: str, max_tokens: int = 600) -> str:
    if not settings.llm_configured:
        raise LlmError("LLM provider is not configured.")
    url = f"{settings.LLM_BASE_URL.rstrip('/')}/chat/completions"
    payload = {
        "model": settings.LLM_MODEL,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "temperature": 0.2,
        "max_tokens": max_tokens,
    }
    try:
        with httpx.Client(timeout=60.0) as client:
            response = client.post(
                url,
                json=payload,
                headers={"Authorization": f"Bearer {settings.LLM_API_KEY}"},
            )
    except httpx.HTTPError as exc:
        raise LlmError(f"LLM request failed: {exc.__class__.__name__}.")
    if response.status_code >= 400:
        raise LlmError(f"LLM provider returned HTTP {response.status_code}.")
    data = response.json()
    try:
        return data["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError) as exc:
        raise LlmError("LLM response did not include a message.") from exc
