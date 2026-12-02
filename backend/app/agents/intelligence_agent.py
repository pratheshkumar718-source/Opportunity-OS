"""Business intelligence agent: Crustdata company enrichment."""
from datetime import datetime

from sqlalchemy import select

from app.agents.base import AgentContext, IntegrationNotConfigured
from app.integrations.crustdata.client import CrustdataClient, CrustdataError
from app.models import Company, EvidenceRecord
from app.services.integration_service import get_credentials, is_configured


def run(ctx: AgentContext):
    db, business = ctx.db, ctx.business
    if not is_configured(db, business.id, "crustdata"):
        raise IntegrationNotConfigured(
            "Crustdata is not connected. Add an API key under Integrations to enrich companies."
        )

    company = None
    if ctx.params.get("company_id"):
        company = db.get(Company, ctx.params["company_id"])
        if company and company.business_id != business.id:
            company = None
    domain = ctx.params.get("domain") or ""
    name = ctx.params.get("name") or (company.name if company else "")

    if not domain and company and company.website:
        domain = company.website.replace("https://", "").replace("http://", "").split("/")[0]
    if not domain:
        raise IntegrationNotConfigured(
            "A company domain is required — Crustdata enrichment resolves companies by domain."
        )

    ctx.log.add("Resolve company", detail=domain)
    client = CrustdataClient(get_credentials(db, business.id, "crustdata")["api_key"])
    try:
        records = client.enrich([domain])
    except CrustdataError as exc:
        raise IntegrationNotConfigured(str(exc)) from exc
    if not records:
        ctx.log.add("Enrichment", status="failed", detail="Crustdata returned no matching company")
        raise IntegrationNotConfigured("Crustdata returned no company for that domain.")

    data = records[0] if isinstance(records, list) else records
    profile = data.get("company") if isinstance(data.get("company"), dict) else data
    ctx.log.add("Enrichment received", detail="Company profile returned")

    if not company:
        company = Company(business_id=business.id, name=name or profile.get("name") or domain)
        db.add(company)
        db.flush()

    company.name = profile.get("name") or company.name
    company.industry = ", ".join(profile.get("industries", [])) if isinstance(profile.get("industries"), list) else (profile.get("industry") or company.industry)
    company.website = profile.get("website") or company.website or domain
    company.hq = profile.get("headquarters") or profile.get("location") or company.hq
    headcount = (profile.get("headcount") or {})
    if isinstance(headcount, dict):
        total = headcount.get("total") or headcount.get("linkedin")
        company.size = str(total) if total else company.size
    company.description = profile.get("description") or profile.get("short_description") or company.description
    company.source = "crustdata"
    company.source_url = f"https://{domain}"
    company.data_confidence = "verified"
    company.last_enriched_at = datetime.utcnow().isoformat()
    company.is_demo = "false"

    signals = []
    for key, label in (("funding", "Funding"), ("headcount", "Headcount"), ("revenue", "Revenue")):
        if profile.get(key):
            signals.append({"label": label, "value": str(profile.get(key))[:240], "source": "crustdata"})
    company.signals = signals or company.signals

    db.add(EvidenceRecord(
        business_id=business.id,
        company_id=company.id,
        field="company_profile",
        value=company.name,
        source_url=company.source_url,
        quote="Crustdata company enrichment response",
        retrieved_at=company.last_enriched_at,
        status="verified",
        provider="crustdata",
    ))
    db.commit()
    ctx.log.add("Save company", detail=f"Company record {company.id} updated")
    return {
        "summary": f"Enriched {company.name} from Crustdata.",
        "company_id": company.id,
        "signals": len(signals),
    }, [{"type": "company", "url": company.source_url, "title": company.name}]
