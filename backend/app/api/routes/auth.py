from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import ACCESS_COOKIE, REFRESH_COOKIE, get_current_user
from app.api.serialize import business_out, user_out
from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    reset_token,
    verify_password,
)
from app.database.database import get_db
from app.models import Business, BusinessMember, User
from app.schemas.auth import ChangePasswordIn, ForgotPasswordIn, LoginIn, ProfileUpdateIn, RegisterIn, ResetPasswordIn
from app.services.auth_service import cookie_kwargs, create_user_with_business, primary_membership, tokens_for

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_auth_cookies(response: Response, tokens: dict) -> None:
    kwargs = cookie_kwargs()
    response.set_cookie(ACCESS_COOKIE, tokens["access_token"], max_age=settings.ACCESS_TOKEN_MINUTES * 60, **kwargs)
    response.set_cookie(REFRESH_COOKIE, tokens["refresh_token"], max_age=settings.REFRESH_TOKEN_DAYS * 86400, **kwargs)


def _session_payload(db: Session, user: User) -> dict:
    membership = primary_membership(db, user.id)
    business = db.get(Business, membership.business_id) if membership else None
    return {
        "user": user_out(user),
        "business": business_out(business) if business else None,
        "role": membership.role if membership else None,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterIn, response: Response, db: Session = Depends(get_db)):
    existing = db.execute(select(User).where(User.email == payload.email.lower())).scalars().first()
    if existing:
        raise HTTPException(status_code=409, detail="An account already exists for this email.")
    user, business = create_user_with_business(
        db, payload.full_name, payload.email, payload.password, payload.business_name
    )
    tokens = tokens_for(user)
    _set_auth_cookies(response, tokens)
    return {**tokens, "user": user_out(user), "business": business_out(business), "role": "owner"}


@router.post("/login")
def login(payload: LoginIn, response: Response, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.email == payload.email.lower())).scalars().first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account has been deactivated.")
    user.last_login_at = datetime.utcnow().isoformat()
    db.commit()
    tokens = tokens_for(user)
    _set_auth_cookies(response, tokens)
    return {**tokens, **_session_payload(db, user)}


@router.post("/refresh")
def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    token = request.cookies.get(REFRESH_COOKIE)
    payload = decode_token(token, "refresh") if token else None
    if not payload:
        raise HTTPException(status_code=401, detail="Refresh token is missing or expired.")
    user = db.get(User, payload["sub"])
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Account unavailable.")
    access = create_access_token(user.id)
    refresh_value = create_refresh_token(user.id)
    _set_auth_cookies(response, {"access_token": access, "refresh_token": refresh_value})
    return {"access_token": access, "refresh_token": refresh_value, "token_type": "bearer", **_session_payload(db, user)}


@router.post("/logout")
def logout(response: Response):
    kwargs = cookie_kwargs()
    response.delete_cookie(ACCESS_COOKIE, **{k: v for k, v in kwargs.items() if k != "max_age"})
    response.delete_cookie(REFRESH_COOKIE, **{k: v for k, v in kwargs.items() if k != "max_age"})
    return {"detail": "Signed out."}


@router.get("/me")
def me(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _session_payload(db, user)


@router.get("/workspaces")
def workspaces(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.execute(
        select(BusinessMember).where(BusinessMember.user_id == user.id, BusinessMember.status == "active")
    ).scalars().all()
    items = []
    for row in rows:
        business = db.get(Business, row.business_id)
        if business:
            items.append({"business": business_out(business), "role": row.role})
    return {"items": items}


@router.put("/profile")
def update_profile(payload: ProfileUpdateIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    for key, value in payload.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(user, key, value)
    db.commit()
    return user_out(user)


@router.post("/change-password")
def change_password(payload: ChangePasswordIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"detail": "Password updated."}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordIn, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.email == payload.email.lower())).scalars().first()
    response = {"detail": "If an account exists for that email, a reset link has been generated."}
    if user:
        token = reset_token(user.id)
        # The token is only ever returned in development so the flow is testable
        # without an email provider. Production installs must deliver it by email.
        if settings.ENV == "development":
            response["reset_token"] = token
            response["reset_url"] = f"{settings.FRONTEND_URL}/forgot-password?token={token}"
    return response


@router.post("/reset-password")
def reset_password(payload: ResetPasswordIn, db: Session = Depends(get_db)):
    decoded = decode_token(payload.token, "reset")
    if not decoded:
        raise HTTPException(status_code=400, detail="This reset link is invalid or has expired.")
    user = db.get(User, decoded["sub"])
    if not user:
        raise HTTPException(status_code=400, detail="This reset link is invalid or has expired.")
    user.password_hash = hash_password(payload.password)
    db.commit()
    return {"detail": "Your password has been reset."}
