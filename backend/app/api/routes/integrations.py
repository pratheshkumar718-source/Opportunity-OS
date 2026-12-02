from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_workspace
from app.core.permissions import require_min_role
from app.database.database import get_db
from app.integrations.crustdata.client import CrustdataClient, CrustdataError
from app.integrations.llm.client import LlmError, chat
from app.integrations.n8n.client import N8nClient, N8nError
from app.integrations.olostep.client import OlostepClient, OlostepError
from app.schemas.integration import IntegrationConfigIn
from app.services.integration_service import (
    PROVIDERS,
    disconnect,
    get_credentials,
    integration_out,
    mark_test_result,
    save_credentials,
)

router = APIRouter(prefix="/integrations", tags=["integrations"])


@router.get("")
def list_integrations(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    return {
        "items": [integration_out(db, business.id, provider) for provider in PROVIDERS],
        "role": role,
    }


def _test_provider(db, business, provider: str) -> tuple[bool, str]:
    creds = get_credentials(db, business.id, provider)
    if provider == "olostep":
        try:
            links = OlostepClient(creds.get("api_key", "")).search("Indian MSME supplier tender", limit=1)
            return True, f"Olostep responded with {len(links)} result(s)."
        except OlostepError as exc:
            return False, str(exc)
    if provider == "crustdata":
        try:
            domain = (business.website or "example.com").replace("https://", "").replace("http://", "").split("/")[0]
            client = CrustdataClient(creds.get("api_key", ""))
            client.identify([domain])
            return True, f"Crustdata accepted the request for {domain}."
        except CrustdataError as exc:
            return False, str(exc)
    if provider == "n8n":
        client = N8nClient(creds.get("base_url", ""), creds.get("api_key", ""), creds.get("webhook_url", ""))
        try:
            if creds.get("base_url") and creds.get("api_key"):
                workflows = client.list_workflows()
                return True, f"n8n API reachable with {len(workflows)} workflow(s)."
            if creds.get("webhook_url"):
                client.trigger({"type": "opportunityos_connection_test", "business": business.name})
                return True, "n8n webhook accepted a test payload."
            return False, "Add a webhook URL, or a base URL and API key."
        except N8nError as exc:
            return False, str(exc)
    if provider == "llm":
        if not (creds.get("provider") and creds.get("api_key") and creds.get("model")):
            return False, "Provider, API key and model are all required."
        try:
            reply = chat("Respond with OK.", "Connection test", max_tokens=5)
            return True, f"LLM provider responded: {reply[:40]}"
        except LlmError as exc:
            return False, str(exc)
    if provider == "keploy":
        if not creds.get("configuration"):
            return False, "Add the Keploy configuration before testing."
        return True, "Keploy configuration is present. Run keploy test in the backend to execute suites."
    return False, "Unsupported provider."


@router.post("/{provider}/configure")
def configure(provider: str, payload: IntegrationConfigIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "administrator")
    if provider not in PROVIDERS:
        raise HTTPException(status_code=404, detail="Unknown integration.")
    save_credentials(db, business.id, provider, payload.credentials, payload.config)
    return integration_out(db, business.id, provider)


@router.post("/{provider}/test")
def test(provider: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "administrator")
    if provider not in PROVIDERS:
        raise HTTPException(status_code=404, detail="Unknown integration.")
    ok, message = _test_provider(db, business, provider)
    mark_test_result(db, business.id, provider, ok, message)
    return {"ok": ok, "message": message, "integration": integration_out(db, business.id, provider)}


@router.delete("/{provider}")
def remove(provider: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "administrator")
    if provider not in PROVIDERS:
        raise HTTPException(status_code=404, detail="Unknown integration.")
    disconnect(db, business.id, provider)
    return integration_out(db, business.id, provider)
