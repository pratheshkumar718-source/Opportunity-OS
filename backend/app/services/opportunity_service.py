from sqlalchemy import select

from app.models import BusinessProduct, BusinessService, OpportunityMatch, OpportunityRequirement
from app.services.matching_service import evaluate


def run_qualification(db, business, opportunity) -> dict:
    products = db.execute(select(BusinessProduct).where(BusinessProduct.business_id == business.id)).scalars().all()
    services = db.execute(select(BusinessService).where(BusinessService.business_id == business.id)).scalars().all()
    requirements = db.execute(
        select(OpportunityRequirement).where(OpportunityRequirement.opportunity_id == opportunity.id)
    ).scalars().all()
    result = evaluate(business, products, services, opportunity, requirements)

    match = db.execute(
        select(OpportunityMatch).where(
            OpportunityMatch.opportunity_id == opportunity.id,
            OpportunityMatch.business_id == business.id,
        )
    ).scalars().first()
    if not match:
        match = OpportunityMatch(opportunity_id=opportunity.id, business_id=business.id)
        db.add(match)
    match.overall = result["overall"]
    match.product_score = result["product_score"]
    match.location_score = result["location_score"]
    match.eligibility_score = result["eligibility_score"]
    match.capability_score = result["capability_score"]
    match.deadline_score = result["deadline_score"]
    match.eligibility = result["eligibility"]
    match.explanation = result["explanation"]
    match.missing_information = result["missing_information"]
    match.recommendations = result["recommendations"]
    match.dimensions = result["dimensions"]
    match.engine = result["engine"]

    opportunity.match_score = result["overall"]
    opportunity.eligibility = result["eligibility"]
    if result["eligibility"] == "matched" and opportunity.status == "discovered":
        opportunity.status = "qualified"
    db.commit()
    result["id"] = match.id
    return result
