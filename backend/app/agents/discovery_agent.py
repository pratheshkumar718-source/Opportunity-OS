"""Discovery agent: real Olostep web search, no simulated results."""
from app.agents.base import AgentContext, IntegrationNotConfigured
from app.integrations.olostep.client import OlostepClient, OlostepError
from app.services.discovery_service import _ingest_links, _search_query
from app.services.integration_service import get_credentials, is_configured


def run(ctx: AgentContext):
    db, business = ctx.db, ctx.business
    if not is_configured(db, business.id, "olostep"):
        raise IntegrationNotConfigured(
            "Olostep is not connected. Add an API key under Integrations to run a live discovery."
        )
    query = ctx.params.get("query") or _search_query(business, ctx.params)
    ctx.log.add("Build search query", detail=query[:160])
    creds = get_credentials(db, business.id, "olostep")
    try:
        links = OlostepClient(creds["api_key"]).search(query, limit=8)
    except OlostepError as exc:
        raise IntegrationNotConfigured(str(exc)) from exc
    ctx.log.add("Olostep search", detail=f"{len(links)} link(s) returned")
    created = _ingest_links(db, business, links, ctx.params, "procurement")
    ctx.log.add("Persist opportunities", detail=f"{len(created)} new record(s) saved")
    ctx.log.add("Store evidence", detail="Source URL and retrieval timestamp recorded for every result")
    return {
        "summary": f"Discovered {len(created)} new opportunity record(s) from Olostep.",
        "opportunity_ids": [o.id for o in created],
        "query": query,
    }, [{"type": "web", "url": o.source_url, "title": o.title} for o in created]
