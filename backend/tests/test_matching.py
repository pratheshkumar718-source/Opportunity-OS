from datetime import date, timedelta
from types import SimpleNamespace

from app.services.matching_service import evaluate


def business(**overrides):
    data = dict(
        name="Northline Electricals",
        industry="Manufacturing",
        category="Electrical equipment",
        description="Low tension panels, switchgear and industrial wiring.",
        certifications=["ISO 9001:2015", "BIS"],
        licenses=["Electrical Contractor Licence"],
        service_regions=["Maharashtra", "Gujarat"],
        available_documents=["GST certificate", "PAN card"],
        years_experience=12,
        city="Pune",
        state="Maharashtra",
        country="India",
    )
    data.update(overrides)
    return SimpleNamespace(**data)


def opportunity(**overrides):
    data = dict(
        title="Supply of LT distribution panels",
        description="Supply and installation of low tension distribution panels for a plant.",
        industry="Manufacturing",
        category="Electrical",
        scope_of_work="Design, supply and install LT panels.",
        location="Pune, Maharashtra",
        deadline=(date.today() + timedelta(days=20)).isoformat(),
    )
    data.update(overrides)
    return SimpleNamespace(**data)


def requirement(label, kind="certification", value="", mandatory=True, index=0):
    return SimpleNamespace(id=f"req-{index}", label=label, value=value, kind=kind, mandatory=mandatory)


PRODUCTS = [
    SimpleNamespace(
        name="LT distribution panel",
        description="Low tension panel boards",
        category="Electrical",
        target_industry="Manufacturing",
        keywords=["switchgear", "panel"],
    )
]
SERVICES = [
    SimpleNamespace(
        name="Installation",
        description="Industrial wiring and commissioning",
        category="Electrical",
        target_industry="Manufacturing",
        keywords=["installation"],
    )
]


def test_weighted_formula_matches_dimension_scores():
    result = evaluate(
        business(),
        PRODUCTS,
        SERVICES,
        opportunity(),
        [requirement("ISO 9001:2015", index=1)],
    )
    expected = round(
        0.35 * result["product_score"]
        + 0.25 * result["location_score"]
        + 0.20 * result["eligibility_score"]
        + 0.10 * result["capability_score"]
        + 0.10 * result["deadline_score"]
    )
    assert result["overall"] == expected
    assert [d["weight"] for d in result["dimensions"]] == [35, 25, 20, 10, 10]


def test_missing_mandatory_certification_forces_not_matched_and_caps_score():
    result = evaluate(
        business(certifications=["ISO 9001:2015"]),
        PRODUCTS,
        SERVICES,
        opportunity(),
        [requirement("ISO 27001", index=1)],
    )
    assert result["eligibility"] == "not_matched"
    assert result["eligibility_score"] == 0
    assert result["overall"] <= 30
    assert "capped" in result["explanation"].lower()
    assert any("ISO 27001" in item for item in result["recommendations"])


def test_mandatory_verification_caps_score_until_confirmed():
    result = evaluate(
        business(),
        PRODUCTS,
        SERVICES,
        opportunity(),
        [requirement("Annual turnover of 5 crore", kind="financial", index=1)],
    )
    assert result["eligibility"] == "needs_verification"
    assert result["overall"] <= 85
    assert any("turnover" in item.lower() for item in result["missing_information"])


def test_all_mandatory_requirements_matched():
    result = evaluate(
        business(),
        PRODUCTS,
        SERVICES,
        opportunity(),
        [requirement("BIS", index=1), requirement("ISO 9001", index=2)],
    )
    assert result["eligibility"] == "matched"
    assert result["eligibility_score"] == 100
    assert "Score capped" not in result["explanation"]


def test_passed_deadline_scores_zero_for_timing():
    past = (date.today() - timedelta(days=3)).isoformat()
    result = evaluate(business(), PRODUCTS, SERVICES, opportunity(deadline=past), [])
    assert result["deadline_score"] == 0


def test_experience_shortfall_is_a_mandatory_override():
    result = evaluate(
        business(years_experience=3),
        PRODUCTS,
        SERVICES,
        opportunity(),
        [requirement("Minimum 10 years experience", kind="experience", index=1)],
    )
    assert result["eligibility"] == "not_matched"
    assert result["overall"] <= 30


def test_british_spelling_does_not_break_licence_matching():
    result = evaluate(
        business(licenses=["Electrical Contractor Licence"]),
        PRODUCTS,
        SERVICES,
        opportunity(),
        [requirement("Electrical Contractor License", kind="license", index=1)],
    )
    assert result["eligibility"] == "matched"
