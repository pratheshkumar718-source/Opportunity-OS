"""Deterministic opportunity matching engine.

Mandatory requirements are evaluated with Python rules and always override the
weighted score: an LLM is never allowed to decide eligibility.
"""
import re
from datetime import date, datetime

STOPWORDS = {
    "the", "and", "for", "with", "from", "that", "this", "are", "was", "were", "will",
    "shall", "must", "any", "all", "per", "under", "over", "into", "their", "our", "your",
    "its", "not", "supply", "work", "works", "services", "service", "bid", "tender",
    "quotation", "proposal", "india", "indian", "procurement", "contract", "project",
}


# British and American spellings must not change an eligibility decision.
SPELLING = {"licence": "license", "licences": "licenses", "organisation": "organization",
            "programme": "program", "centre": "center"}


def tokens(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    return {SPELLING.get(w, w) for w in words if len(w) > 2 and w not in STOPWORDS}


def _business_corpus(business, products, services) -> str:
    parts = [
        business.name, business.industry, business.category, business.description,
        " ".join(business.certifications or []), " ".join(business.licenses or []),
        " ".join(business.service_regions or []),
    ]
    for item in list(products) + list(services):
        parts += [item.name, item.description, item.category, item.target_industry, " ".join(item.keywords or [])]
    return " ".join(p for p in parts if p)


def _parse_date(value: str):
    if not value:
        return None
    raw = value.strip()[:11]
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d", "%d %b %Y", "%d %B %Y"):
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


def _deadline_score(deadline: str):
    parsed = _parse_date(deadline)
    if not parsed:
        return 50, "No published deadline, so timing feasibility could not be assessed."
    days = (parsed - date.today()).days
    if days < 0:
        return 0, "The submission deadline has already passed."
    if days <= 2:
        return 30, f"Only {days} day(s) remain before the deadline."
    if days <= 6:
        return 55, f"{days} days remain, which leaves limited preparation time."
    if days <= 13:
        return 80, f"{days} days remain to prepare a submission."
    return 100, f"{days} days remain, comfortably within a normal proposal cycle."


def _check_requirement(business, products, services, req):
    """Return (state, evidence, missing_information)."""
    label = f"{req.label} {req.value}".strip()
    blob = label.lower()
    profile_text = _business_corpus(business, products, services).lower()
    certificates = [c.lower() for c in (business.certifications or [])]
    licenses = [l.lower() for l in (business.licenses or [])]
    documents = [d.lower() for d in (business.available_documents or [])]

    def fuzzy(candidates):
        """Match only on a full containment or a strong token overlap.

        A single shared token is not evidence: "ISO 27001" must never be
        satisfied by an "ISO 9001" certificate on file.
        """
        for candidate in candidates:
            if candidate and (candidate in blob or blob in candidate):
                return candidate
        best, best_ratio = None, 0.0
        for candidate in candidates:
            cand_tokens, label_tokens = tokens(candidate or ""), tokens(label)
            if not cand_tokens or not label_tokens:
                continue
            ratio = len(cand_tokens & label_tokens) / min(len(cand_tokens), len(label_tokens))
            if ratio > best_ratio:
                best, best_ratio = candidate, ratio
        return best if best_ratio >= 0.75 else None

    if req.kind in ("certification", "registration"):
        hit = fuzzy(certificates)
        if hit:
            return "matched", f"Matched to certification on file: {hit}.", ""
        return "not_matched", "No matching certification is recorded on your business profile.", f"Certification required: {req.label}"

    if req.kind == "license":
        hit = fuzzy(licenses)
        if hit:
            return "matched", f"Matched to licence on file: {hit}.", ""
        return "not_matched", "No matching licence is recorded on your business profile.", f"Licence required: {req.label}"

    if req.kind == "document":
        hit = fuzzy(documents)
        if hit:
            return "matched", f"Document available: {hit}.", ""
        return "not_matched", "The required document is not in your document register.", f"Document required: {req.label}"

    if req.kind in ("financial", "turnover"):
        return "needs_verification", "Financial turnover is not recorded on the platform.", f"Verified turnover evidence for: {req.label}"

    if req.kind == "experience":
        numbers = [int(n) for n in re.findall(r"\d+", blob)]
        required = max(numbers) if numbers else None
        if business.years_experience is None:
            return "needs_verification", "Years of experience are not recorded on your profile.", "Years of experience"
        if required is None:
            return "needs_verification", "The published experience requirement could not be parsed.", f"Clarify: {req.label}"
        if business.years_experience >= required:
            return "matched", f"{business.years_experience} years recorded against {required} required.", ""
        return "not_matched", f"{business.years_experience} years recorded, {required} required.", f"Additional {required - business.years_experience} year(s) of experience"

    if req.kind == "location":
        regions = " ".join(business.service_regions or []).lower()
        if business.city and business.city.lower() in blob:
            return "matched", f"Your registered city ({business.city}) is in scope.", ""
        if business.state and business.state.lower() in blob:
            return "matched", f"Your registered state ({business.state}) is in scope.", ""
        if regions and (tokens(regions) & tokens(label)):
            return "matched", "The location is covered by your service regions.", ""
        return "needs_verification", "Location coverage could not be confirmed from the profile.", f"Confirm coverage for: {req.label}"

    if tokens(label) & tokens(profile_text):
        return "matched", "Capability keywords overlap with your business profile.", ""
    return "needs_verification", "No evidence on the profile confirms this capability.", f"Evidence for: {req.label}"


def evaluate(business, products, services, opportunity, requirements) -> dict:
    corpus = _business_corpus(business, products, services)
    opp_text = " ".join([
        opportunity.title or "", opportunity.description or "", opportunity.industry or "",
        opportunity.category or "", opportunity.scope_of_work or "",
    ])
    opp_tokens = tokens(opp_text)
    overlap = opp_tokens & tokens(corpus)
    density = len(overlap) / max(8, len(opp_tokens))
    product_score = min(100, round(15 + density * 150))
    if business.industry and opportunity.industry and business.industry.lower() == opportunity.industry.lower():
        product_score = min(100, product_score + 20)

    location_text = (opportunity.location or "").lower()
    regions = [r.lower() for r in (business.service_regions or [])]
    if not location_text:
        location_score, location_note = 60, "No location was published for this opportunity."
    elif (business.city and business.city.lower() in location_text) or (business.state and business.state.lower() in location_text):
        location_score, location_note = 100, "The opportunity is in your registered operating location."
    elif any(r and r in location_text for r in regions) or any(tokens(r) & tokens(location_text) for r in regions):
        location_score, location_note = 90, "The opportunity falls inside your declared service regions."
    elif business.country and business.country.lower() in location_text:
        location_score, location_note = 55, "Same country, but outside your declared service regions."
    else:
        location_score, location_note = 25, "The opportunity location is outside your current coverage."

    checks = []
    missing = []
    recommendations = []
    for req in requirements:
        state, evidence, missing_info = _check_requirement(business, products, services, req)
        checks.append({
            "requirement_id": req.id,
            "label": req.label,
            "requirement": req.value,
            "kind": req.kind,
            "mandatory": bool(req.mandatory),
            "state": state,
            "evidence": evidence,
        })
        if missing_info:
            missing.append(missing_info)
        if state == "not_matched" and req.mandatory:
            recommendations.append(
                f"Add {req.label} to your business profile before qualifying, or treat this opportunity as ineligible."
            )
        elif state == "needs_verification" and req.mandatory:
            recommendations.append(f"Verify {req.label} — it is mandatory and currently unconfirmed.")

    mandatory = [c for c in checks if c["mandatory"]]
    if mandatory and any(c["state"] == "not_matched" for c in mandatory):
        eligibility = "not_matched"
    elif mandatory and any(c["state"] == "needs_verification" for c in mandatory):
        eligibility = "needs_verification"
    elif mandatory:
        eligibility = "matched"
    else:
        eligibility = "unknown"

    eligibility_score = {"matched": 100, "needs_verification": 55, "not_matched": 0, "unknown": 60}[eligibility]

    if checks:
        satisfied = sum(1 for c in checks if c["state"] == "matched")
        capability_score = round(satisfied / len(checks) * 100)
    else:
        capability_score = 70

    deadline_score, deadline_note = _deadline_score(opportunity.deadline)

    weighted = (
        0.35 * product_score + 0.25 * location_score + 0.20 * eligibility_score
        + 0.10 * capability_score + 0.10 * deadline_score
    )
    overall = round(weighted)
    override_note = ""
    if eligibility == "not_matched":
        overall = min(overall, 30)
        override_note = "Score capped: a mandatory requirement is not met, so this opportunity cannot be treated as qualified."
    elif eligibility == "needs_verification" and overall > 85:
        overall = 85
        override_note = "Score capped until mandatory requirements are verified."

    missing = list(dict.fromkeys(missing))
    if not recommendations:
        recommendations.append(
            "Eligibility is supported by your current profile. Attach the cited evidence to the submission."
        )

    dimensions = [
        {"key": "product", "label": "Product / service relevance", "score": product_score, "weight": 35,
         "note": f"{len(overlap)} profile keywords overlap with the published scope."},
        {"key": "location", "label": "Location suitability", "score": location_score, "weight": 25, "note": location_note},
        {"key": "eligibility", "label": "Eligibility", "score": eligibility_score, "weight": 20,
         "note": f"{len(mandatory)} mandatory requirement(s) evaluated with deterministic rules."},
        {"key": "capabilities", "label": "Certifications & capabilities", "score": capability_score, "weight": 10,
         "note": f"{sum(1 for c in checks if c['state'] == 'matched')}/{len(checks)} requirements matched."},
        {"key": "deadline", "label": "Deadline feasibility", "score": deadline_score, "weight": 10, "note": deadline_note},
    ]

    explanation = (
        f"Overall score {overall}/100 from 0.35P + 0.25L + 0.20E + 0.10C + 0.10D "
        f"({product_score}, {location_score}, {eligibility_score}, {capability_score}, {deadline_score}). "
        + (override_note or "No mandatory requirement blocked qualification.")
    )

    return {
        "overall": overall,
        "product_score": product_score,
        "location_score": location_score,
        "eligibility_score": eligibility_score,
        "capability_score": capability_score,
        "deadline_score": deadline_score,
        "eligibility": eligibility,
        "explanation": explanation,
        "missing_information": missing,
        "recommendations": list(dict.fromkeys(recommendations)),
        "dimensions": dimensions,
        "checks": checks,
        "engine": "rules",
    }
