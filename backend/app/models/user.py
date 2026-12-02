from sqlalchemy import Boolean, Column, String

from app.database.base import Base, TimestampMixin, UUIDMixin


class User(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "users"

    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(160), nullable=False, default="")
    phone = Column(String(40), default="")
    job_title = Column(String(120), default="")
    avatar_color = Column(String(20), default="#4F46E5")
    is_active = Column(Boolean, default=True, nullable=False)
    onboarding_complete = Column(Boolean, default=False, nullable=False)
    last_login_at = Column(String(40), default="")
