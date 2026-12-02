import re
import secrets
from datetime import datetime, timezone

from sqlalchemy import select

from app.core.config import settings
from app.core.security import create_access_token, create_refresh_token, hash_password
from app.models import Business, BusinessMember, User


def slugify(value: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-") or "workspace"
    return f"{base}-{secrets.token_hex(3)}"


def create_user_with_business(db, full_name: str, email: str, password: str, business_name: str):
    user = User(
        email=email.lower().strip(),
        full_name=full_name.strip(),
        password_hash=hash_password(password),
        avatar_color="#4F46E5",
    )
    db.add(user)
    db.flush()
    business = Business(
        name=business_name.strip(),
        slug=slugify(business_name),
        email=user.email,
        country="India",
        onboarding_step=1,
    )
    db.add(business)
    db.flush()
    db.add(BusinessMember(business_id=business.id, user_id=user.id, role="owner"))
    user.last_login_at = datetime.now(timezone.utc).isoformat()
    db.commit()
    return user, business


def tokens_for(user):
    return {
        "access_token": create_access_token(user.id),
        "refresh_token": create_refresh_token(user.id),
        "token_type": "bearer",
    }


def cookie_kwargs() -> dict:
    return {
        "httponly": True,
        "samesite": "lax",
        "secure": settings.COOKIE_SECURE,
        "domain": settings.COOKIE_DOMAIN or None,
        "path": "/",
    }


def primary_membership(db, user_id: str):
    return db.execute(
        select(BusinessMember).where(BusinessMember.user_id == user_id, BusinessMember.status == "active")
    ).scalars().first()
