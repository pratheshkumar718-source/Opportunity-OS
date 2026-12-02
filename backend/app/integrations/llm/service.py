"""Safe wrapper around LLM drafting: failures degrade to template output."""
from app.core.logging import redact
from app.integrations.llm.client import LlmError, chat


def generate_text(system: str, user: str, max_tokens: int = 600) -> str | None:
    try:
        return chat(system, user, max_tokens=max_tokens)
    except LlmError:
        return None
