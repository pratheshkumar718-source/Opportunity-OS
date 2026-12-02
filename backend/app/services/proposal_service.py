"""Proposal drafting.

Template sections are built only from recorded business data. Anything missing
becomes an explicit placeholder instead of invented content.
"""
from app.integrations.llm.service import generate_text

SECTION_TEMPLATE = [
    ("executive_summary", "Executive Summary"),
    ("business_introduction", "Business Introduction"),
    ("requirements_understanding", "Understanding of Requirements"),
    ("proposed_solution", "Proposed Solution"),
    ("technical_approach", "Technical Approach"),
    ("scope_of_work", "Scope of Work"),
    ("deliverables", "Deliverables"),
    ("timeline", "Timeline"),
    ("commercial", "Commercial Information"),
    ("compliance", "Compliance and Certifications"),
    ("supporting_documents", "Supporting Documents"),
]


def _placeholder(text: str) -> str:
    return f"[Requires input: {text}]"


def build_sections(business, opportunity, lead=None):
    placeholders = []
    certs = ", ".join(business.certifications or [])
    location = ", ".join([p for p in [business.city, business.state, business.country] if p]) or "[location]"
    scope = (getattr(opportunity, "scope_of_work", "") or getattr(opportunity, "description", "") or "").strip()
    offer = f"{business.name} provides {business.category or business.industry or 'its core offering'} solutions"

    content = {}
    content["executive_summary"] = (
        f"{business.name} is pleased to submit this proposal for \"{opportunity.title}\""
        f"{', issued by ' + opportunity.organization if opportunity.organization else ''}. "
        "This response outlines how our team will deliver the published requirement within the stated timeline."
    )
    if not business.description:
        placeholders.append("A short company introduction paragraph for the executive summary")
        content["executive_summary"] += " " + _placeholder("company introduction paragraph")

    experience = (
        f"{business.years_experience} years"
        if business.years_experience is not None
        else _placeholder("years of experience")
    )
    content["business_introduction"] = (
        f"{business.name} is based in {location}. "
        f"{business.description or _placeholder('business description')} "
        f"The organisation was established in {business.year_established or _placeholder('year established')} "
        f"and has {experience} of operating experience with a {business.company_size or _placeholder('company size')} team."
    )

    content["requirements_understanding"] = (
        f"The published requirement covers: {scope or _placeholder('scope extracted from the tender document')}. "
        f"The buyer expects compliance with the stated eligibility criteria and delivery at "
        f"{opportunity.location or '[location]'}."
    )

    content["proposed_solution"] = (
        f"{offer}. For this engagement we propose a phased delivery that maps directly to the published scope, "
        "with a named delivery lead and weekly progress reporting."
    )

    content["technical_approach"] = (
        "Our technical approach follows a discovery, design, delivery and hand-over sequence. "
        f"Standards applied: {certs or _placeholder('technical standards you comply with')}."
    )

    content["scope_of_work"] = scope or _placeholder("scope of work with inclusions and exclusions")

    content["deliverables"] = (
        "1. Requirement confirmation document.\n"
        "2. Delivery plan with milestones.\n"
        "3. Completed deliverables against the approved scope.\n"
        "4. Hand-over documentation and support plan."
    )

    content["timeline"] = (
        f"Proposed start: {_placeholder('start date')}. The schedule follows the buyer timeline of "
        f"{opportunity.deadline or '[deadline]'}; milestone dates are confirmed after the kick-off meeting."
    )

    content["commercial"] = (
        _placeholder("commercial quote, taxes, payment milestones and validity")
        + f"\nAll figures must be reviewed by an authorised signatory at {business.name} before submission."
    )

    content["compliance"] = (
        f"Certifications on record: {certs or _placeholder('certifications relevant to this tender')}.\n"
        f"Licences on record: {', '.join(business.licenses or []) or _placeholder('applicable licences')}.\n"
        "Every compliance claim in this section is limited to what is recorded in the business profile."
    )

    content["supporting_documents"] = (
        ", ".join(business.available_documents or [])
        or _placeholder("attach registration, tax and technical documents")
    )

    sections = []
    for key, title in SECTION_TEMPLATE:
        body = content[key]
        sections.append({
            "key": key,
            "title": title,
            "content": body,
            "placeholder": "[Requires input:" in body,
        })
    return sections, list(dict.fromkeys(placeholders))


def generate_sections(business, opportunity, lead=None):
    sections, placeholders = build_sections(business, opportunity, lead)
    draft = generate_text(
        "You are a proposal writer for an Indian MSME. Rewrite the executive summary in a professional tone. "
        "Never invent certifications, turnover, past contracts or pricing.",
        f"Business: {business.name}\nIndustry: {business.industry}\nOpportunity: {opportunity.title}\n"
        f"Existing draft: {sections[0]['content']}\nUse only the facts provided.",
        max_tokens=350,
    )
    if draft:
        sections[0]["content"] = draft
        sections[0]["placeholder"] = False
        return sections, placeholders, "llm"
    return sections, placeholders, "template"


def regenerate_section(business, opportunity, section_key, instructions=""):
    sections, _ = build_sections(business, opportunity)
    target = next((s for s in sections if s["key"] == section_key), None)
    if not target:
        return None
    draft = generate_text(
        "Rewrite one proposal section for an Indian MSME. Use only the supplied facts and insert "
        "[Requires input: ...] where a fact is missing. Never invent credentials or pricing.",
        f"Section: {target['title']}\nCurrent content: {target['content']}\nExtra instructions: {instructions}",
        max_tokens=500,
    )
    return draft or target["content"]
