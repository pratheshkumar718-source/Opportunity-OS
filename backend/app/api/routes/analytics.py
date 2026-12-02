from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_workspace
from app.database.database import get_db
from app.services.analytics_service import overview

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("")
def analytics(days: int = 90, industry: str = "", workspace=Depends(get_workspace), db: Session = Depends(get_db)):
    business, _ = workspace
    return overview(db, business.id, days=days, industry=industry)
