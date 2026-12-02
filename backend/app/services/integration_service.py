"""Credential resolution for integrations.

Credentials saved from the UI are encrypted at rest; environment variables act
as a fallback so a deployment can be configured without touching the database.
Secrets are never returned to the browser.
"""
import json
from datetime import datetime

from sqlalchemy import select

from app.core.config import settings
from app.core.security import decrypt_secret, encrypt_secret, mask_secret
from app.models import Integration

PROVIDERS = {
    "olostep": {
        "name": "Olostep",
        "description": "Web search, site mapping, crawling and structured extraction for opportunity discovery.",
        "category": "Discovery",
        "fields": [
            {"key": "api_key", "label": "API key", "secret": True, "env": "OLOSTEP_API_KEY", "placeholder": "olostep_..."},
        ],
        "docs": "https://docs.olostep.com",
    },
    "crustdata": {
        "name": "Crustdata",
        "description": "Company and people intelligence used to enrich buyers and target accounts.",
        "category": "Intelligence",
        "fields": [
            {"key": "api_key", "label": "API key", "secret": True, "env": "CRUSTDATA_API_KEY", "placeholder": "crustdata_..."},
        ],
        "docs": "https://docs.crustdata.com",
    },
    "n8n": {
        "name": "n8n",
        "description": "Workflow automation execution, approval gates and follow-up scheduling.",
        "category": "Automation",
        "fields": [
            {"key": "base_url", "label": "Base URL", "secret": False, "env": "N8N_BASE_URL", "placeholder": "https://n8n.example.com"},
            {"key": "api_key", "label": "API key", "secret": True, "env": "N8N_API_KEY", "placeholder": "n8n_api_..."},
            {"key": "webhook_url", "label": "Webhook URL", "secret": True, "env": "N8N_WEBHOOK_URL", "placeholder": "https://n8n.example.com/webhook/..."},
        ],
        "docs": "https://docs.n8n.io/api/",
    },
    "llm": {
        "name": "LLM provider",
        "description": "Requirement extraction, reasoning explanations and proposal drafting.",
        "category": "AI",
        "fields": [
            {"key": "provider", "label": "Provider", "secret": False, "env": "LLM_PROVIDER", "placeholder": "openai"},
            {"key": "api_key", "label": "API key", "secret": True, "env": "LLM_API_KEY", "placeholder": "sk-..."},
            {"key": "model", "label": "Model", "secret": False, "env": "LLM_MODEL", "placeholder": "gpt-4o-mini"},
            {"key": "base_url", "label": "Base URL", "secret": False, "env": "LLM_BASE_URL", "placeholder": "https://api.openai.com/v1"},
        ],
        "docs": "https://platform.openai.com/docs/api-reference",
    },
    "keploy": {
        "name": "Keploy",
        "description": "API test generation and reliability checks for this backend.",
        "category": "Quality",
        "fields": [
            {"key": "configuration", "label": "Configuration reference", "secret": True, "env": "KEPLOY_CONFIGURATION", "placeholder": "keploy config path or token"},
        ],
        "docs": "https://docs.keploy.io",
    },
}


def _env_value(provider: str, key: str) -> str:
    definition = PROVIDERS.get(provider, {})
    for field in definition.get("fields", []):
        if field["key"] == key and field.get("env"):
            return str(getattr(settings, field["env"], "") or "")
    return ""


def get_integration(db, business_id: str, provider: str) -> Integration | None:
    return db.execute(
        select(Integration).where(Integration.business_id == business_id, Integration.provider == provider)
    ).scalars().first()


def get_credentials(db, business_id: str, provider: str) -> dict:
    record = get_integration(db, business_id, provider)
    stored = {}
    if record and record.credentials:
        try:
            stored = json.loads(decrypt_secret(record.credentials) or "{}")
        except ValueError:
            stored = {}
    values = {}
    for field in PROVIDERS.get(provider, {}).get("fields", []):
        key = field["key"]
        values[key] = stored.get(key) or _env_value(provider, key)
    if record and record.config:
        values.update({k: v for k, v in (record.config or {}).items() if v})
    return values


def is_configured(db, business_id: str, provider: str) -> bool:
    creds = get_credentials(db, business_id, provider)
    if provider == "olostep":
        return bool(creds.get("api_key"))
    if provider == "crustdata":
        return bool(creds.get("api_key"))
    if provider == "llm":
        return bool(creds.get("provider") and creds.get("api_key") and creds.get("model"))
    if provider == "n8n":
        return bool(creds.get("webhook_url") or (creds.get("base_url") and creds.get("api_key")))
    if provider == "keploy":
        return bool(creds.get("configuration"))
    return False


def save_credentials(db, business_id: str, provider: str, credentials: dict, config: dict) -> Integration:
    record = get_integration(db, business_id, provider)
    if not record:
        record = Integration(business_id=business_id, provider=provider)
        db.add(record)
    cleaned = {k: (v or "").strip() for k, v in credentials.items() if v}
    existing = {}
    if record.credentials:
        try:
            existing = json.loads(decrypt_secret(record.credentials) or "{}")
        except ValueError:
            existing = {}
    existing.update(cleaned)
    record.credentials = encrypt_secret(json.dumps(existing)) if existing else ""
    record.config = {**(record.config or {}), **(config or {})}
    record.status = "connected" if is_configured(db, business_id, provider) else "configured"
    record.last_error = ""
    db.commit()
    return record


def disconnect(db, business_id: str, provider: str) -> None:
    record = get_integration(db, business_id, provider)
    if record:
        record.status = "disconnected"
        record.credentials = ""
        record.config = {}
        record.last_error = ""
        db.commit()


def integration_out(db, business_id: str, provider: str) -> dict:
    record = get_integration(db, business_id, provider)
    definition = PROVIDERS[provider]
    values = get_credentials(db, business_id, provider)

    field_rows = []
    for field in definition["fields"]:
        value = values.get(field["key"], "")
        field_rows.append({
            "key": field["key"],
            "label": field["label"],
            "secret": field["secret"],
            "placeholder": field.get("placeholder", ""),
            "env": field.get("env"),
            "value": "" if field["secret"] else value,
            "masked": mask_secret(value) if field["secret"] and value else "",
            "satisfied": bool(value),
        })

    env_configured = any(_env_value(provider, f["key"]) for f in definition["fields"])
    return {
        "provider": provider,
        "name": definition["name"],
        "description": definition["description"],
        "category": definition["category"],
        "docs_url": definition["docs"],
        "status": (record.status if record else ("env_configured" if env_configured else "disconnected")),
        "connected": is_configured(db, business_id, provider),
        "env_configured": env_configured,
        "fields": field_rows,
        "config": record.config if record else {},
        "last_success_at": record.last_success_at if record else "",
        "last_tested_at": record.last_tested_at if record else "",
        "last_error": record.last_error if record else "",
    }


def mark_test_result(db, business_id: str, provider: str, ok: bool, error: str = "") -> None:
    record = get_integration(db, business_id, provider)
    if not record:
        record = Integration(business_id=business_id, provider=provider)
        db.add(record)
    now = datetime.utcnow().isoformat()
    record.last_tested_at = now
    if ok:
        record.status = "connected"
        record.last_success_at = now
        record.last_error = ""
    else:
        record.status = "error"
        record.last_error = error[:500]
    db.commit()
