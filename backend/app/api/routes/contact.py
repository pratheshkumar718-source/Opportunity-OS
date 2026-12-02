import secrets
from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models import AuditLog

router = APIRouter(tags=["contact"])


class ContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    company: str = ""
    topic: str = "Sales"
    message: str = Field(min_length=12, max_length=4000)


@router.post("/contact", status_code=201)
def submit_contact(payload: ContactIn, db: Session = Depends(get_db)):
    reference = f"OO-{secrets.token_hex(3).upper()}"
    db.add(AuditLog(
        action="contact.enquiry",
        entity="contact",
        actor_name=payload.name[:160],
        meta={
            "reference": reference,
            "email": str(payload.email),
            "company": payload.company[:200],
            "topic": payload.topic[:60],
            "message": payload.message[:2000],
            "received_at": datetime.utcnow().isoformat(),
        },
    ))
    db.commit()
    return {"detail": "Your enquiry has been recorded.", "reference": reference}
