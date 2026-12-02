"""Synthetic demonstration data.

Every record created here belongs to a workspace flagged ``is_demo`` and every
external-looking source URL uses the reserved ``sample.opportunityos.dev`` host,
so nothing can be mistaken for a live external discovery.
"""
from datetime import date, datetime, timedelta

from sqlalchemy import select

from app.core.security import hash_password
from app.models import (
    Agent,
    AgentRun,
    AuditLog,
    Business,
    BusinessCertification,
    BusinessDocument,
    BusinessMember,
    BusinessProduct,
    BusinessService,
    Company,
    EvidenceRecord,
    Lead,
    LeadInteraction,
    Notification,
    Opportunity,
    OpportunityRequirement,
    OpportunitySource,
    Proposal,
    ProposalVersion,
    Task,
    User,
    Workflow,
    WorkflowRun,
)
from app.services.opportunity_service import run_qualification
from app.services.proposal_service import build_sections

DEMO_EMAIL = "demo@opportunityos.in"
DEMO_PASSWORD = "Demo@12345"


def _d(days: int) -> str:
    return (date.today() + timedelta(days=days)).isoformat()


def _ago(days: int, hours: int = 0) -> datetime:
    return datetime.utcnow() - timedelta(days=days, hours=hours)


def _sample_url(slug: str) -> str:
    return f"https://sample.opportunityos.dev/{slug}"


def _business(db, name, slug, **kwargs) -> Business:
    business = Business(name=name, slug=slug, is_demo=True, country="India", onboarding_complete=True, **kwargs)
    db.add(business)
    db.flush()
    return business


def _add_products(db, business, products, services):
    for item in products:
        db.add(BusinessProduct(business_id=business.id, **item))
    for item in services:
        db.add(BusinessService(business_id=business.id, **item))
    db.flush()


def _add_opportunity(db, business, data, requirements, evidence_field=None):
    requirements = requirements or []
    opp = Opportunity(business_id=business.id, is_demo=True, **data)
    db.add(opp)
    db.flush()
    db.add(OpportunitySource(
        opportunity_id=opp.id, provider=data.get("source_name", "sample"),
        url=opp.source_url, title=opp.title, retrieved_at=datetime.utcnow().isoformat(),
    ))
    for req in requirements:
        db.add(OpportunityRequirement(opportunity_id=opp.id, **req))
    db.add(EvidenceRecord(
        business_id=business.id,
        opportunity_id=opp.id,
        field="title",
        value=opp.title,
        source_url=opp.source_url,
        quote=f"Sample listing: {opp.title} — {opp.organization}",
        retrieved_at=datetime.utcnow().isoformat(),
        status="sample",
        provider=data.get("source_name", "sample"),
    ))
    db.commit()
    run_qualification(db, business, opp)
    return opp


def _add_leads(db, business, rows, owner):
    leads = []
    for row in rows:
        interactions = row.pop("interactions", [])
        lead = Lead(business_id=business.id, owner_name=owner, **row)
        db.add(lead)
        db.flush()
        for note in interactions:
            db.add(LeadInteraction(
                lead_id=lead.id, business_id=business.id, kind=note.get("kind", "note"),
                summary=note["summary"], author_name=owner, created_at=_ago(note.get("days", 3)),
            ))
        leads.append(lead)
    db.flush()
    return leads


def _add_proposal(db, business, opportunity, status, owner, value=None):
    sections, placeholders = build_sections(business, opportunity)
    proposal = Proposal(
        business_id=business.id,
        title=f"Proposal — {opportunity.title[:150]}",
        opportunity_id=opportunity.id,
        status=status,
        value=value,
        sections=sections,
        placeholders=placeholders,
        generated_by="template",
        created_by_name=owner,
        approved_by_name=owner if status in ("approved", "submitted") else "",
        submitted_at=_d(-3) if status == "submitted" else "",
    )
    db.add(proposal)
    db.flush()
    db.add(ProposalVersion(
        proposal_id=proposal.id, version=1, sections=sections,
        note="Sample draft", author_name=owner,
    ))
    db.flush()
    return proposal


AGENT_SEEDS = [
    ("discovery", "Discovery Agent", "Searches procurement portals and the open web, extracts structured opportunity data and stores source evidence.", "Olostep"),
    ("intelligence", "Business Intelligence Agent", "Researches buyer companies, enriches firmographics and prepares company intelligence reports.", "Crustdata"),
    ("qualification", "Qualification Agent", "Compares tender requirements with your recorded capabilities and applies mandatory eligibility rules.", "Rules engine"),
    ("proposal", "Proposal Agent", "Builds proposal drafts from verified business data and flags every missing fact for human input.", "LLM + templates"),
    ("workflow", "Workflow Agent", "Coordinates reminders, approval gates and follow-up execution through local rules or n8n.", "n8n"),
]


def _seed_agents(db, business, owner):
    agents = []
    for index, (key, name, description, provider) in enumerate(AGENT_SEEDS):
        agent = Agent(
            business_id=business.id, key=key, name=name, description=description,
            provider=provider, status="active", total_runs=0,
            last_run_at=_ago(index + 1, hours=3),
        )
        db.add(agent)
        db.flush()
        runs = {
            "qualification": [
                ("success", "Score newly discovered opportunities", 4820,
                 {"summary": "Evaluated 4 opportunity(ies): 2 eligible, 1 blocked by mandatory requirements."}),
                ("success", "Re-score tracked opportunities", 3910,
                 {"summary": "Evaluated 6 opportunity(ies): 3 eligible, 1 blocked."}),
            ],
            "proposal": [
                ("success", "Draft proposal for tracked tender", 6120,
                 {"summary": "Draft proposal created with 11 sections and 3 open placeholders."}),
            ],
            "workflow": [
                ("success", "Queue tender deadline reminders", 980,
                 {"summary": "Executed 1 workflow(s); 0 failed."}),
            ],
            "discovery": [
                ("failed", "Live web discovery", 640,
                 {"summary": "", "error": "Olostep is not connected. Add an API key under Integrations to run a live discovery."}),
            ],
            "intelligence": [
                ("failed", "Enrich buyer company", 520,
                 {"summary": "", "error": "Crustdata is not connected. Add an API key under Integrations to enrich companies."}),
            ],
        }.get(key, [])
        for offset, (status, request, duration, output) in enumerate(runs):
            run = AgentRun(
                business_id=business.id, agent_id=agent.id, agent_key=key, request=request,
                input={"source": "sample history"}, status=status, duration_ms=duration,
                output=output.get("summary") and {"summary": output["summary"]} or {},
                error=output.get("error", ""),
                steps=[
                    {"name": "Orchestrator selected agent", "status": "done", "detail": name,
                     "at": _ago(offset + 1, hours=2).isoformat(), "elapsed_ms": 12},
                    {"name": "Run complete" if status == "success" else "Integration unavailable",
                     "status": "done" if status == "success" else "failed",
                     "detail": output.get("summary") or output.get("error", ""),
                     "at": _ago(offset + 1, hours=1).isoformat(), "elapsed_ms": duration},
                ],
                created_at=_ago(offset + 1, hours=2),
            )
            db.add(run)
            agent.total_runs += 1
        agents.append(agent)
    db.flush()
    return agents


def _seed_workflows(db, business):
    definitions = [
        ("Tender deadline reminder", "Create reminders for tenders closing within ten days.",
         "schedule", "Every day at 09:00", [{"type": "scan_deadlines", "days": 10}], "active", "local"),
        ("Customer follow-up", "Queue follow-up tasks for leads whose next follow-up date has arrived.",
         "schedule", "Weekdays at 09:30", [{"type": "follow_up_leads", "days": 2}], "active", "local"),
        ("Opportunity qualification", "Re-score new opportunities against the saved business profile.",
         "event", "When an opportunity is saved", [{"type": "qualify_opportunities"}], "active", "local"),
        ("Proposal approval gate", "Notify the approver when a proposal enters pending approval.",
         "event", "When proposal status changes", [{"type": "notify", "message": "Proposal awaiting approval"}], "draft", "n8n"),
    ]
    workflows = []
    for name, description, trigger, schedule, actions, status, executor in definitions:
        workflow = Workflow(
            business_id=business.id, name=name, description=description, trigger=trigger,
            schedule=schedule, actions=actions, status=status, executor=executor, run_count=0,
        )
        db.add(workflow)
        db.flush()
        workflows.append(workflow)
    db.flush()
    for index, workflow in enumerate(workflows[:3]):
        db.add(WorkflowRun(
            business_id=business.id, workflow_id=workflow.id, trigger="schedule",
            status="completed", duration_ms=420 + index * 130, executor="local",
            log=[{"name": "Start workflow", "status": "done", "detail": workflow.name,
                  "at": _ago(index + 1, hours=4).isoformat()}],
            created_at=_ago(index + 1, hours=4),
        ))
        workflow.run_count = 1
        workflow.last_run_at = _ago(index + 1, hours=4)
    db.flush()
    return workflows


def _seed_notifications(db, business, rows):
    for index, (title, body, kind) in enumerate(rows):
        db.add(Notification(
            business_id=business.id, title=title, body=body, kind=kind,
            read=index > 2, created_at=_ago(index, hours=5),
        ))
    db.flush()


def seed_if_empty(db) -> bool:
    if db.execute(select(User)).scalars().first():
        return False

    user = User(
        email=DEMO_EMAIL,
        full_name="Ananya Deshpande",
        job_title="Business Development Lead",
        phone="+91 98200 00000",
        password_hash=hash_password(DEMO_PASSWORD),
        onboarding_complete=True,
    )
    db.add(user)
    db.flush()

    # ---------------------------------------------------------------- workspace 1
    manufacturing = _business(
        db,
        "Northline Electricals",
        "northline-electricals-demo",
        website="https://northline.example.com",
        email="sales@northline.example.com",
        phone="+91 20 4000 0000",
        state="Maharashtra",
        city="Pune",
        industry="Electrical Equipment",
        category="Manufacturer",
        company_size="51-200",
        year_established=2009,
        description=(
            "Northline Electricals manufactures low-tension distribution panels, control panels and "
            "industrial wiring systems for utilities, manufacturing plants and infrastructure projects."
        ),
        registration_number="U31900MH2009PTC000000 (sample)",
        gstin="27AABCN0000A1Z5 (sample)",
        certifications=["ISO 9001:2015", "BIS Certification", "Udyam MSME Registration"],
        licenses=["Electrical Contractor Licence (Class A)"],
        service_regions=["Maharashtra", "Gujarat", "Karnataka"],
        manufacturing_capacity="4,000 panel units per year",
        years_experience=14,
        previous_projects=[
            {"name": "LT panel supply for industrial estate", "client": "Sample Industrial Park", "year": 2024},
            {"name": "Plant wiring modernisation", "client": "Sample Autoparts Manufacturer", "year": 2023},
        ],
        available_documents=["GST registration", "Udyam certificate", "ISO 9001:2015 certificate", "BIS licence"],
        growth_objectives=["Find government tenders", "Find private contracts", "Expand geographically", "Find new customers"],
    )
    db.add(BusinessMember(business_id=manufacturing.id, user_id=user.id, role="owner"))
    for cert in manufacturing.certifications:
        db.add(BusinessCertification(business_id=manufacturing.id, name=cert, issuer="Sample issuer"))
    db.add(BusinessDocument(business_id=manufacturing.id, name="ISO 9001:2015 certificate", kind="certificate", size_kb=420))
    db.add(BusinessDocument(business_id=manufacturing.id, name="Udyam registration", kind="registration", size_kb=180))
    _add_products(
        db, manufacturing,
        [
            {"name": "LT distribution panels", "description": "Floor-mounted LT panels up to 6300A with protection relays.",
             "category": "Distribution", "target_industry": "Electrical Equipment", "keywords": ["panel", "distribution", "LT", "switchgear"]},
            {"name": "Control panels", "description": "PLC and relay-based control panels for process plants.",
             "category": "Automation", "target_industry": "Manufacturing", "keywords": ["control", "PLC", "automation"]},
        ],
        [
            {"name": "Industrial wiring contracts", "description": "Turnkey plant wiring and commissioning.",
             "category": "Electrical works", "target_industry": "Manufacturing", "keywords": ["wiring", "installation", "commissioning"]},
        ],
    )

    # ---------------------------------------------------------------- workspace 2
    it_services = _business(
        db,
        "Pixelforge IT Services",
        "pixelforge-it-demo",
        website="https://pixelforge.example.com",
        email="hello@pixelforge.example.com",
        phone="+91 80 4000 0000",
        state="Karnataka",
        city="Bengaluru",
        industry="IT Services",
        category="Service Provider",
        company_size="11-50",
        year_established=2016,
        description=(
            "Pixelforge builds and maintains web platforms, cloud migrations and cybersecurity programmes "
            "for public sector and mid-market clients."
        ),
        certifications=["ISO 27001:2022", "Udyam MSME Registration"],
        licenses=["GST registration"],
        service_regions=["Karnataka", "Maharashtra", "Telangana"],
        years_experience=9,
        available_documents=["ISO 27001:2022 certificate", "Company profile", "Past performance records"],
        growth_objectives=["Find government tenders", "Find new customers", "Increase sales opportunities"],
    )
    db.add(BusinessMember(business_id=it_services.id, user_id=user.id, role="owner"))
    for cert in it_services.certifications:
        db.add(BusinessCertification(business_id=it_services.id, name=cert, issuer="Sample issuer"))
    _add_products(
        db, it_services,
        [
            {"name": "Custom web platforms", "description": "React and Python applications for public service delivery.",
             "category": "Software", "target_industry": "Public Sector", "keywords": ["portal", "web", "application", "grievance"]},
            {"name": "Cloud migration", "description": "Assessment, migration and managed operations on public cloud.",
             "category": "Cloud", "target_industry": "Banking", "keywords": ["cloud", "migration", "AWS", "Azure"]},
        ],
        [
            {"name": "Cybersecurity audits", "description": "VAPT, ISO 27001 readiness and security programme reviews.",
             "category": "Security", "target_industry": "Government", "keywords": ["security", "audit", "VAPT", "compliance"]},
        ],
    )

    # ---------------------------------------------------------------- opportunities
    m_opp_1 = _add_opportunity(db, manufacturing, {
        "title": "Supply of LT distribution panels for substation upgrades",
        "organization": "Sample State Electricity Distribution Company",
        "category": "tender", "industry": "Electrical Equipment", "location": "Pune, Maharashtra",
        "description": "Supply, testing and commissioning of low-tension distribution panels across 14 substations, including type tests and site acceptance.",
        "scope_of_work": "Design, manufacture, factory testing, delivery and commissioning of LT panels with 5-year spares support.",
        "deadline": _d(18), "published_at": _d(-6), "budget_min": 4500000, "budget_max": 6000000,
        "status": "qualified", "source_name": "Sample e-Tender portal", "source_url": _sample_url("maha-lt-panels"),
        "last_verified_at": _ago(1).isoformat(),
    }, [
        {"label": "BIS certification for panel assemblies", "value": "Mandatory", "kind": "certification", "mandatory": True},
        {"label": "ISO 9001:2015 quality management", "value": "Mandatory", "kind": "certification", "mandatory": True},
        {"label": "Registered in Maharashtra", "value": "Mandatory", "kind": "location", "mandatory": True},
        {"label": "Minimum 10 years of manufacturing experience", "value": "10 years", "kind": "experience", "mandatory": True},
        {"label": "Average annual turnover", "value": "Published threshold applies", "kind": "financial", "mandatory": False},
    ])

    m_opp_2 = _add_opportunity(db, manufacturing, {
        "title": "Annual maintenance contract for plant electrical systems",
        "organization": "Sundaram Autoparts",
        "category": "b2b", "industry": "Manufacturing", "location": "Chakan, Pune",
        "description": "Two-year preventive and breakdown maintenance contract covering plant wiring, panels and distribution boards.",
        "scope_of_work": "Quarterly preventive maintenance, 24-hour breakdown response and annual thermography survey.",
        "deadline": _d(9), "published_at": _d(-11), "budget_min": 1100000, "budget_max": 1400000,
        "status": "under_review", "source_name": "Sample company procurement page", "source_url": _sample_url("sundaram-amc"),
        "last_verified_at": _ago(2).isoformat(),
    }, [
        {"label": "ISO 9001:2015", "value": "Mandatory", "kind": "certification", "mandatory": True},
        {"label": "Electrical contractor licence", "value": "Mandatory", "kind": "license", "mandatory": True},
        {"label": "Service team within 100 km of Chakan", "value": "Preferred", "kind": "location", "mandatory": False},
    ])

    _add_opportunity(db, manufacturing, {
        "title": "Solar rooftop inverter and switchgear supply — 500 kW",
        "organization": "GreenGrid Renewables",
        "category": "tender", "industry": "Renewable Energy", "location": "Ahmedabad, Gujarat",
        "description": "Supply of inverters, protection switchgear and balance-of-system components for a 500 kW rooftop programme.",
        "scope_of_work": "Component supply with warranty, installation supervision and commissioning support.",
        "deadline": _d(25), "published_at": _d(-3), "budget_min": 7000000, "budget_max": 9000000,
        "status": "discovered", "source_name": "Sample procurement notice", "source_url": _sample_url("greengrid-inverters"),
        "last_verified_at": _ago(3).isoformat(),
    }, [
        {"label": "MNRE empanelment for solar equipment", "value": "Mandatory", "kind": "certification", "mandatory": True},
        {"label": "ISO 9001:2015", "value": "Mandatory", "kind": "certification", "mandatory": True},
    ])

    m_opp_4 = _add_opportunity(db, manufacturing, {
        "title": "HT panel retrofit for textile processing unit",
        "organization": "Lakshmi Textiles",
        "category": "b2b", "industry": "Textiles", "location": "Coimbatore, Tamil Nadu",
        "description": "Retrofit of existing HT panels with modern protection relays and metering, including shutdown planning.",
        "scope_of_work": "Site survey, relay replacement, protection coordination study and commissioning during plant shutdown.",
        "deadline": _d(32), "published_at": _d(-8), "budget_min": 2500000, "budget_max": 3200000,
        "status": "discovered", "source_name": "Sample company website", "source_url": _sample_url("lakshmi-ht-retrofit"),
        "last_verified_at": _ago(4).isoformat(),
    }, [
        {"label": "Minimum 12 years of panel experience", "value": "12 years", "kind": "experience", "mandatory": True},
        {"label": "Service presence in Tamil Nadu", "value": "Mandatory", "kind": "location", "mandatory": True},
    ])

    _add_opportunity(db, manufacturing, {
        "title": "Smart energy meter supply — pilot phase",
        "organization": "Sample State Utility",
        "category": "tender", "industry": "Electrical Equipment", "location": "Bengaluru, Karnataka",
        "description": "Supply of 5,000 smart energy meters with communication modules and integration support for a pilot rollout.",
        "scope_of_work": "Meter supply, firmware integration and field support for the pilot duration.",
        "deadline": _d(4), "published_at": _d(-20), "budget_min": 3000000, "budget_max": 3800000,
        "status": "discovered", "source_name": "Sample e-Tender portal", "source_url": _sample_url("utility-smart-meters"),
        "last_verified_at": _ago(1, hours=6).isoformat(),
    }, [
        {"label": "BIS certification for energy meters", "value": "Mandatory", "kind": "certification", "mandatory": True},
        {"label": "ISO 9001:2015", "value": "Mandatory", "kind": "certification", "mandatory": False},
    ])

    _add_opportunity(db, manufacturing, {
        "title": "Industrial automation components — annual supply agreement",
        "organization": "Sample Automotive Plant",
        "category": "b2b", "industry": "Automotive", "location": "Pune, Maharashtra",
        "description": "Annual rate contract for control panels, sensors and electrical spares with quarterly releases.",
        "scope_of_work": "Rate contract supply against purchase orders with 10-day delivery service levels.",
        "deadline": _d(60), "published_at": _d(-2), "budget_min": 7500000, "budget_max": 9000000,
        "status": "saved", "source_name": "Sample supplier portal", "source_url": _sample_url("auto-annual-supply"),
        "last_verified_at": _ago(2).isoformat(),
    }, [
        {"label": "ISO 9001:2015", "value": "Mandatory", "kind": "certification", "mandatory": True},
        {"label": "Local warehouse within Pune district", "value": "Preferred", "kind": "location", "mandatory": False},
    ])

    i_opp_1 = _add_opportunity(db, it_services, {
        "title": "Citizen grievance portal modernisation",
        "organization": "Sample Municipal Corporation",
        "category": "tender", "industry": "IT Services", "location": "Pune, Maharashtra",
        "description": "Redesign and rebuild the citizen grievance platform with a mobile-first interface, workflow engine and analytics dashboard.",
        "scope_of_work": "Discovery, UX, application development, data migration, 2-year support.",
        "deadline": _d(21), "published_at": _d(-5), "budget_min": 3000000, "budget_max": 4000000,
        "status": "under_review", "source_name": "Sample e-Tender portal", "source_url": _sample_url("pmc-grievance-portal"),
        "last_verified_at": _ago(1).isoformat(),
    }, [
        {"label": "ISO 27001 certification", "value": "Mandatory", "kind": "certification", "mandatory": True},
        {"label": "MeitY empanelment", "value": "Mandatory", "kind": "certification", "mandatory": True},
        {"label": "Minimum 5 years of application development experience", "value": "5 years", "kind": "experience", "mandatory": True},
    ])

    i_opp_2 = _add_opportunity(db, it_services, {
        "title": "Cloud migration for cooperative banking platform",
        "organization": "Sahyadri Cooperative Bank",
        "category": "b2b", "industry": "Banking", "location": "Nashik, Maharashtra",
        "description": "Migration of core banking workloads to a managed public cloud with a 12-month operations engagement.",
        "scope_of_work": "Assessment, migration plan, execution, security hardening and managed operations.",
        "deadline": _d(15), "published_at": _d(-7), "budget_min": 2500000, "budget_max": 3000000,
        "status": "qualified", "source_name": "Sample referral", "source_url": _sample_url("sahyadri-cloud"),
        "last_verified_at": _ago(2).isoformat(),
    }, [
        {"label": "ISO 27001:2022", "value": "Mandatory", "kind": "certification", "mandatory": True},
        {"label": "Cloud migration experience", "value": "Minimum 3 projects", "kind": "capability", "mandatory": True},
    ])

    _add_opportunity(db, it_services, {
        "title": "ERP support and maintenance contract",
        "organization": "Sample Manufacturing Group",
        "category": "b2b", "industry": "Manufacturing", "location": "Bengaluru, Karnataka",
        "description": "Application support for an ERP deployment covering incident management, enhancements and quarterly releases.",
        "scope_of_work": "L1/L2 support with defined SLAs and an enhancement backlog.",
        "deadline": _d(40), "published_at": _d(-4), "budget_min": 1800000, "budget_max": 2200000,
        "status": "discovered", "source_name": "Sample partner network", "source_url": _sample_url("erp-support"),
        "last_verified_at": _ago(3).isoformat(),
    }, [
        {"label": "ISO 27001:2022", "value": "Preferred", "kind": "certification", "mandatory": False},
        {"label": "Dedicated support team in Bengaluru", "value": "Mandatory", "kind": "location", "mandatory": True},
    ])

    _add_opportunity(db, it_services, {
        "title": "Cybersecurity audit for state transport corporation",
        "organization": "Sample State Transport Corporation",
        "category": "tender", "industry": "Government", "location": "Mumbai, Maharashtra",
        "description": "Security audit covering web applications, network segmentation and incident response readiness.",
        "scope_of_work": "VAPT, configuration review, report and remediation workshop.",
        "deadline": _d(11), "published_at": _d(-9), "budget_min": 900000, "budget_max": 1200000,
        "status": "discovered", "source_name": "Sample procurement notice", "source_url": _sample_url("transport-security-audit"),
        "last_verified_at": _ago(5).isoformat(),
    }, [
        {"label": "CERT-In empanelled auditor", "value": "Mandatory", "kind": "certification", "mandatory": True},
        {"label": "ISO 27001:2022", "value": "Mandatory", "kind": "certification", "mandatory": True},
    ])

    _add_opportunity(db, it_services, {
        "title": "Mobile application for agricultural cooperative",
        "organization": "AgriNext Cooperative",
        "category": "b2b", "industry": "Agriculture", "location": "Pune, Maharashtra",
        "description": "Mobile application for member onboarding, procurement tracking and payment visibility.",
        "scope_of_work": "Product design, React Native build, backend APIs and 1-year support.",
        "deadline": _d(48), "published_at": _d(-1), "budget_min": 1500000, "budget_max": 1800000,
        "status": "saved", "source_name": "Sample referral", "source_url": _sample_url("agrinext-app"),
        "last_verified_at": _ago(1).isoformat(),
    }, [
        {"label": "Mobile application delivery experience", "value": "Minimum 2 projects", "kind": "capability", "mandatory": True},
        {"label": "ISO 27001:2022", "value": "Preferred", "kind": "certification", "mandatory": False},
    ])

    # ---------------------------------------------------------------- companies
    for business, rows in (
        (manufacturing, [
            {"name": "Sundaram Autoparts", "industry": "Automotive", "website": "https://sundaram.example.com",
             "hq": "Chakan, Pune", "size": "500-1000", "description": "Tier-1 automotive component manufacturer supplying OEMs across western India.",
             "signals": [{"label": "Plant expansion", "value": "New Chakan line commissioned (sample signal)", "source": "sample"}],
             "data_confidence": "sample"},
            {"name": "GreenGrid Renewables", "industry": "Renewable Energy", "website": "https://greengrid.example.com",
             "hq": "Ahmedabad, Gujarat", "size": "51-200", "description": "EPC contractor for rooftop and ground-mount solar projects.",
             "signals": [{"label": "New programme", "value": "500 kW rooftop rollout (sample signal)", "source": "sample"}],
             "data_confidence": "sample"},
            {"name": "Lakshmi Textiles", "industry": "Textiles", "website": "https://lakshmi.example.com",
             "hq": "Coimbatore, Tamil Nadu", "size": "201-500", "description": "Textile processing unit modernising its electrical infrastructure.",
             "signals": [], "data_confidence": "sample"},
        ]),
        (it_services, [
            {"name": "Sahyadri Cooperative Bank", "industry": "Banking", "website": "https://sahyadri.example.com",
             "hq": "Nashik, Maharashtra", "size": "201-500", "description": "Regional cooperative bank modernising its core banking platform.",
             "signals": [{"label": "Digital programme", "value": "Core banking migration (sample signal)", "source": "sample"}],
             "data_confidence": "sample"},
            {"name": "AgriNext Cooperative", "industry": "Agriculture", "website": "https://agrinext.example.com",
             "hq": "Pune, Maharashtra", "size": "11-50", "description": "Agricultural cooperative digitising member services.",
             "signals": [], "data_confidence": "sample"},
        ]),
    ):
        for row in rows:
            db.add(Company(
                business_id=business.id, source="sample", source_url=_sample_url("company"),
                is_demo="true", last_enriched_at=_ago(6).isoformat(),
                research_sources=[{"label": "Sample dataset", "url": _sample_url("company")}],
                **row,
            ))
    db.flush()

    # ---------------------------------------------------------------- leads
    _add_leads(db, manufacturing, [
        {"name": "Rohit Kulkarni", "company_name": "Sundaram Autoparts", "job_title": "Plant Engineering Head",
         "email": "rohit.k@example.com", "phone": "+91 90000 00001", "industry": "Automotive", "location": "Pune",
         "source": "opportunity", "score": 78, "stage": "qualified", "estimated_value": 1250000,
         "next_follow_up_at": _d(2), "notes": "Interested in the AMC proposal; wants a site visit before commercial review.",
         "interactions": [{"kind": "call", "summary": "Intro call — confirmed panel maintenance pain points.", "days": 6},
                          {"kind": "meeting", "summary": "Site walkthrough scheduled with plant engineering team.", "days": 2}]},
        {"name": "Meera Iyer", "company_name": "GreenGrid Renewables", "job_title": "Procurement Manager",
         "email": "meera.i@example.com", "industry": "Renewable Energy", "location": "Ahmedabad",
         "source": "discovery", "score": 62, "stage": "contacted", "estimated_value": 8200000,
         "next_follow_up_at": _d(-1), "notes": "Shared company profile; awaiting vendor registration steps.",
         "interactions": [{"kind": "email", "summary": "Sent capability deck and BIS certificate.", "days": 4}]},
        {"name": "Arjun Nair", "company_name": "Lakshmi Textiles", "job_title": "Maintenance Manager",
         "email": "arjun.n@example.com", "industry": "Textiles", "location": "Coimbatore",
         "source": "manual", "score": 44, "stage": "researched", "estimated_value": 2800000,
         "next_follow_up_at": _d(5), "notes": "Outside declared service region — qualifying coverage options."},
        {"name": "Sneha Patil", "company_name": "Sample Automotive Plant", "job_title": "Purchase Lead",
         "email": "sneha.p@example.com", "industry": "Automotive", "location": "Pune",
         "source": "discovery", "score": 85, "stage": "proposal_sent", "estimated_value": 8400000,
         "next_follow_up_at": _d(3), "notes": "Rate contract proposal submitted; commercial negotiation next.",
         "interactions": [{"kind": "email", "summary": "Submitted annual supply proposal.", "days": 3}]},
        {"name": "Vikram Shah", "company_name": "Shah Industrial Works", "job_title": "Director",
         "email": "vikram@example.com", "industry": "Manufacturing", "location": "Surat",
         "source": "referral", "score": 70, "stage": "negotiation", "estimated_value": 3100000,
         "next_follow_up_at": _d(1), "notes": "Negotiating payment terms for a panel retrofit order.",
         "interactions": [{"kind": "call", "summary": "Discussed milestone-based payment schedule.", "days": 1}]},
        {"name": "Kavita Rao", "company_name": "Rao Pharma", "job_title": "Facilities Head",
         "email": "kavita.r@example.com", "industry": "Pharmaceuticals", "location": "Hyderabad",
         "source": "manual", "score": 35, "stage": "new", "estimated_value": 950000,
         "next_follow_up_at": "", "notes": "Inbound enquiry about clean-room wiring."},
        {"name": "Nitin Joshi", "company_name": "Joshi Fabricators", "job_title": "Owner",
         "email": "nitin.j@example.com", "industry": "Fabrication", "location": "Nashik",
         "source": "csv_import", "score": 52, "stage": "won", "estimated_value": 1450000,
         "next_follow_up_at": _d(30), "notes": "Closed a 600A panel order; delivery in progress.",
         "interactions": [{"kind": "note", "summary": "Purchase order received.", "days": 8}]},
        {"name": "Pooja Mehta", "company_name": "Mehta Cold Storage", "job_title": "Operations Manager",
         "email": "pooja.m@example.com", "industry": "Logistics", "location": "Nagpur",
         "source": "manual", "score": 28, "stage": "lost", "estimated_value": 700000,
         "next_follow_up_at": "", "notes": "Chose a local vendor on price."},
    ], user.full_name)

    _add_leads(db, it_services, [
        {"name": "Sameer Joshi", "company_name": "Sahyadri Cooperative Bank", "job_title": "IT Head",
         "email": "sameer.j@example.com", "phone": "+91 90000 00011", "industry": "Banking", "location": "Nashik",
         "source": "referral", "score": 82, "stage": "qualified", "estimated_value": 2750000,
         "next_follow_up_at": _d(1), "notes": "Security review completed; wants a migration plan workshop.",
         "interactions": [{"kind": "meeting", "summary": "Cloud migration discovery workshop held.", "days": 2}]},
        {"name": "Divya Krishnan", "company_name": "Sample Municipal Corporation", "job_title": "IT Director",
         "email": "divya.k@example.com", "industry": "Government", "location": "Pune",
         "source": "discovery", "score": 74, "stage": "contacted", "estimated_value": 3800000,
         "next_follow_up_at": _d(4), "notes": "Awaiting empanelment clarification for the grievance portal tender.",
         "interactions": [{"kind": "email", "summary": "Clarification email sent on MeitY empanelment.", "days": 3}]},
        {"name": "Aniket Bose", "company_name": "AgriNext Cooperative", "job_title": "Programme Manager",
         "email": "aniket.b@example.com", "industry": "Agriculture", "location": "Pune",
         "source": "manual", "score": 66, "stage": "meeting_scheduled", "estimated_value": 1650000,
         "next_follow_up_at": _d(2), "notes": "Product demo scheduled for the member app.",
         "interactions": [{"kind": "meeting", "summary": "Demo scheduled for next week.", "days": 1}]},
        {"name": "Farah Sheikh", "company_name": "Sample Manufacturing Group", "job_title": "CIO",
         "email": "farah.s@example.com", "industry": "Manufacturing", "location": "Bengaluru",
         "source": "discovery", "score": 58, "stage": "researched", "estimated_value": 2000000,
         "next_follow_up_at": _d(6), "notes": "Researching current ERP support arrangements."},
        {"name": "Rakesh Verma", "company_name": "Verma Logistics", "job_title": "Managing Director",
         "email": "rakesh.v@example.com", "industry": "Logistics", "location": "Hyderabad",
         "source": "manual", "score": 41, "stage": "new", "estimated_value": 900000,
         "next_follow_up_at": "", "notes": "Inbound enquiry about a tracking dashboard."},
        {"name": "Leena Thomas", "company_name": "Thomas Healthcare", "job_title": "Operations Director",
         "email": "leena.t@example.com", "industry": "Healthcare", "location": "Kochi",
         "source": "csv_import", "score": 60, "stage": "won", "estimated_value": 1200000,
         "next_follow_up_at": _d(20), "notes": "Security audit engagement won.",
         "interactions": [{"kind": "note", "summary": "Engagement letter signed.", "days": 5}]},
    ], user.full_name)

    # ---------------------------------------------------------------- proposals
    proposals = [
        _add_proposal(db, manufacturing, m_opp_1, "pending_approval", user.full_name, 5200000),
        _add_proposal(db, manufacturing, m_opp_2, "draft", user.full_name, 1250000),
        _add_proposal(db, manufacturing, m_opp_4, "submitted", user.full_name, 2900000),
        _add_proposal(db, it_services, i_opp_1, "draft", user.full_name, 3600000),
        _add_proposal(db, it_services, i_opp_2, "approved", user.full_name, 2750000),
    ]
    db.flush()

    # ---------------------------------------------------------------- tasks
    for business, rows in (
        (manufacturing, [
            ("Confirm BIS certificate validity for LT panel tender", "high", _d(1), "reminder", "open"),
            ("Follow up with Rohit Kulkarni after site visit", "high", _d(2), "follow_up", "open"),
            ("Collect turnover evidence from finance team", "medium", _d(4), "general", "open"),
            ("Review AMC proposal before internal approval", "medium", _d(3), "approval", "open"),
            ("Submit smart meter pilot clarification", "high", _d(-1), "reminder", "open"),
            ("Send capability deck to GreenGrid", "low", _d(-4), "follow_up", "done"),
        ]),
        (it_services, [
            ("Prepare empanelment clarification response", "high", _d(2), "general", "open"),
            ("Cloud migration workshop follow-up with Sameer", "high", _d(1), "follow_up", "open"),
            ("Security audit proposal internal review", "medium", _d(5), "approval", "open"),
            ("Update ISO 27001 scope document", "low", _d(7), "general", "open"),
        ]),
    ):
        for title, priority, due, kind, status in rows:
            db.add(Task(
                business_id=business.id, title=title, priority=priority, due_date=due,
                kind=kind, status=status, assignee_name=user.full_name,
                completed_at=_ago(2).isoformat() if status == "done" else "",
            ))
    db.flush()

    # ---------------------------------------------------------------- agents & workflows
    _seed_agents(db, manufacturing, user.full_name)
    _seed_agents(db, it_services, user.full_name)
    _seed_workflows(db, manufacturing)
    _seed_workflows(db, it_services)

    _seed_notifications(db, manufacturing, [
        ("Proposal awaiting approval", "LT distribution panels proposal is ready for internal approval.", "approval"),
        ("Tender closes in 4 days", "Smart energy meter supply — pilot phase closes soon.", "deadline"),
        ("Qualification completed", "3 opportunities were re-scored against your profile.", "agent"),
        ("Sample data loaded", "This workspace contains synthetic demonstration records.", "info"),
        ("Discovery agent failed", "Olostep is not connected, so live discovery did not run.", "error"),
    ])
    _seed_notifications(db, it_services, [
        ("Proposal approved", "Cloud migration proposal was approved by the workspace owner.", "approval"),
        ("New lead qualified", "Sahyadri Cooperative Bank moved to Qualified.", "lead"),
        ("Sample data loaded", "This workspace contains synthetic demonstration records.", "info"),
    ])

    for business in (manufacturing, it_services):
        db.add(AuditLog(
            business_id=business.id, actor_name=user.full_name, action="workspace.sample_data_loaded",
            entity="business", entity_id=business.id, meta={"source": "seed"},
        ))
        db.add(AuditLog(
            business_id=business.id, actor_name=user.full_name, action="opportunity.qualified",
            entity="business", entity_id=business.id, meta={"engine": "rules"},
        ))

    db.commit()
    return True
