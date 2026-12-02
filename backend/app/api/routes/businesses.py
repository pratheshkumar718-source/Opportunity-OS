from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_workspace
from app.api.serialize import business_out, iso, user_out
from app.core.permissions import require_min_role
from app.database.database import get_db
from app.models import (
    AuditLog,
    Business,
    BusinessCertification,
    BusinessDocument,
    BusinessMember,
    BusinessProduct,
    BusinessService,
    EvidenceRecord,
    Lead,
    Opportunity,
    Proposal,
    Task,
    User,
)
from app.schemas.business import BusinessUpdateIn, InviteMemberIn, ItemIn, RoleUpdateIn

router = APIRouter(prefix="/businesses", tags=["businesses"])


def _items(db: Session, model, business_id: str):
    return db.execute(select(model).where(model.business_id == business_id)).scalars().all()


@router.get("/me")
def get_me(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    return {
        "business": business_out(business),
        "role": role,
        "products": [
            {"id": p.id, "name": p.name, "description": p.description, "category": p.category,
             "target_industry": p.target_industry, "keywords": p.keywords or []}
            for p in _items(db, BusinessProduct, business.id)
        ],
        "services": [
            {"id": s.id, "name": s.name, "description": s.description, "category": s.category,
             "target_industry": s.target_industry, "keywords": s.keywords or []}
            for s in _items(db, BusinessService, business.id)
        ],
        "certifications": [
            {"id": c.id, "name": c.name, "issuer": c.issuer, "valid_until": c.valid_until}
            for c in _items(db, BusinessCertification, business.id)
        ],
        "documents": [
            {"id": d.id, "name": d.name, "kind": d.kind, "size_kb": d.size_kb}
            for d in _items(db, BusinessDocument, business.id)
        ],
    }


@router.put("/me")
def update_me(payload: BusinessUpdateIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "manager")
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        if value is not None:
            setattr(business, key, value)
    db.add(AuditLog(
        business_id=business.id, action="business.updated", entity="business", entity_id=business.id,
        meta={"fields": list(data.keys())},
    ))
    db.commit()
    return business_out(business)


@router.get("/profile")
def profile(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    evidence_count = len(
        db.execute(select(EvidenceRecord).where(EvidenceRecord.business_id == business.id)).scalars().all()
    )
    return {
        "business": business_out(business),
        "role": role,
        "product_count": len(_items(db, BusinessProduct, business.id)),
        "service_count": len(_items(db, BusinessService, business.id)),
        "certification_count": len(_items(db, BusinessCertification, business.id)),
        "document_count": len(_items(db, BusinessDocument, business.id)),
        "evidence_count": evidence_count,
    }


@router.post("/products")
def add_product(payload: ItemIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "manager")
    item = BusinessProduct(business_id=business.id, **payload.model_dump())
    db.add(item)
    db.commit()
    return {"id": item.id, "name": item.name, "description": item.description, "category": item.category,
            "target_industry": item.target_industry, "keywords": item.keywords or []}


@router.delete("/products/{item_id}")
def delete_product(item_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "manager")
    item = db.get(BusinessProduct, item_id)
    if not item or item.business_id != business.id:
        raise HTTPException(status_code=404, detail="Product not found.")
    db.delete(item)
    db.commit()
    return {"detail": "Product removed."}


@router.post("/services")
def add_service(payload: ItemIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "manager")
    item = BusinessService(business_id=business.id, **payload.model_dump())
    db.add(item)
    db.commit()
    return {"id": item.id, "name": item.name, "description": item.description, "category": item.category,
            "target_industry": item.target_industry, "keywords": item.keywords or []}


@router.delete("/services/{item_id}")
def delete_service(item_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "manager")
    item = db.get(BusinessService, item_id)
    if not item or item.business_id != business.id:
        raise HTTPException(status_code=404, detail="Service not found.")
    db.delete(item)
    db.commit()
    return {"detail": "Service removed."}


@router.post("/certifications")
def add_certification(payload: dict, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "manager")
    if not payload.get("name"):
        raise HTTPException(status_code=422, detail="Certification name is required.")
    item = BusinessCertification(
        business_id=business.id,
        name=payload["name"],
        issuer=payload.get("issuer", ""),
        valid_until=payload.get("valid_until", ""),
    )
    db.add(item)
    names = list(dict.fromkeys((business.certifications or []) + [item.name]))
    business.certifications = names
    db.commit()
    return {"id": item.id, "name": item.name, "issuer": item.issuer, "valid_until": item.valid_until}


@router.get("/members")
def members(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    rows = db.execute(select(BusinessMember).where(BusinessMember.business_id == business.id)).scalars().all()
    result = []
    for row in rows:
        user = db.get(User, row.user_id)
        if user:
            result.append({"id": row.id, "role": row.role, "status": row.status, "user": user_out(user)})
    return {"items": result, "role": role}


@router.post("/members")
def invite_member(payload: InviteMemberIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "administrator")
    if payload.role not in ("administrator", "manager", "member"):
        raise HTTPException(status_code=422, detail="Role must be administrator, manager or member.")
    existing = db.execute(select(User).where(User.email == payload.email.lower())).scalars().first()
    if existing:
        membership = db.execute(
            select(BusinessMember).where(
                BusinessMember.business_id == business.id, BusinessMember.user_id == existing.id
            )
        ).scalars().first()
        if membership:
            raise HTTPException(status_code=409, detail="This person is already in the workspace.")
        db.add(BusinessMember(business_id=business.id, user_id=existing.id, role=payload.role))
    else:
        from app.core.security import hash_password

        user = User(
            email=payload.email.lower(),
            full_name=payload.full_name,
            password_hash=hash_password("ChangeMe!2026"),
        )
        db.add(user)
        db.flush()
        db.add(BusinessMember(business_id=business.id, user_id=user.id, role=payload.role))
    db.add(AuditLog(business_id=business.id, action="member.invited", entity="user", meta={"email": payload.email, "role": payload.role}))
    db.commit()
    return {"detail": f"Invitation created for {payload.email}."}


@router.patch("/members/{member_id}")
def update_role(member_id: str, payload: RoleUpdateIn, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "administrator")
    membership = db.get(BusinessMember, member_id)
    if not membership or membership.business_id != business.id:
        raise HTTPException(status_code=404, detail="Member not found.")
    if membership.role == "owner":
        raise HTTPException(status_code=400, detail="The workspace owner's role cannot be changed.")
    if payload.role not in ("administrator", "manager", "member"):
        raise HTTPException(status_code=422, detail="Invalid role.")
    membership.role = payload.role
    db.commit()
    return {"detail": "Role updated.", "role": membership.role}


@router.delete("/members/{member_id}")
def remove_member(member_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "administrator")
    membership = db.get(BusinessMember, member_id)
    if not membership or membership.business_id != business.id:
        raise HTTPException(status_code=404, detail="Member not found.")
    if membership.role == "owner":
        raise HTTPException(status_code=400, detail="The workspace owner cannot be removed.")
    db.delete(membership)
    db.commit()
    return {"detail": "Member removed."}


@router.get("/export")
def export_workspace(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "administrator")

    def rows(model):
        return db.execute(select(model).where(model.business_id == business.id)).scalars().all()

    return {
        "exported_at": datetime.utcnow().isoformat(),
        "business": business_out(business),
        "opportunities": [
            {"id": o.id, "title": o.title, "organization": o.organization, "status": o.status,
             "deadline": o.deadline, "source_url": o.source_url, "is_demo": o.is_demo}
            for o in rows(Opportunity)
        ],
        "leads": [{"id": l.id, "name": l.name, "company": l.company_name, "stage": l.stage} for l in rows(Lead)],
        "proposals": [{"id": p.id, "title": p.title, "status": p.status} for p in rows(Proposal)],
        "tasks": [{"id": t.id, "title": t.title, "status": t.status, "due_date": t.due_date} for t in rows(Task)],
    }


@router.post("/request-deletion")
def request_deletion(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, role = workspace
    require_min_role(role, "owner")
    db.add(AuditLog(
        business_id=business.id,
        action="account.deletion_requested",
        entity="business",
        entity_id=business.id,
        meta={"requested_at": iso(datetime.utcnow())},
    ))
    db.commit()
    return {"detail": "Deletion request recorded. Support will confirm before any data is removed."}
