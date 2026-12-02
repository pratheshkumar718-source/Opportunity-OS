from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_workspace
from app.api.serialize import notification_out
from app.database.database import get_db
from app.models import Notification

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("")
def list_notifications(limit: int = 20, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    rows = db.execute(
        select(Notification).where(Notification.business_id == business.id)
        .order_by(Notification.created_at.desc()).limit(min(limit, 100))
    ).scalars().all()
    unread = db.execute(
        select(Notification).where(Notification.business_id == business.id, Notification.read.is_(False))
    ).scalars().all()
    return {"items": [notification_out(n) for n in rows], "unread": len(unread)}


@router.post("/{notification_id}/read")
def mark_read(notification_id: str, workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    notification = db.get(Notification, notification_id)
    if not notification or notification.business_id != business.id:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notification.read = True
    db.commit()
    return notification_out(notification)


@router.post("/read-all")
def mark_all_read(workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    rows = db.execute(
        select(Notification).where(Notification.business_id == business.id, Notification.read.is_(False))
    ).scalars().all()
    for row in rows:
        row.read = True
    db.commit()
    return {"updated": len(rows)}
