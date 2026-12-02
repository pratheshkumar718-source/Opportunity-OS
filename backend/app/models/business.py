from sqlalchemy import Boolean, Column, ForeignKey, Integer, JSON, String, Text

from app.database.base import Base, TimestampMixin, UUIDMixin


class Business(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "businesses"

    name = Column(String(200), nullable=False)
    slug = Column(String(220), unique=True, nullable=False, index=True)
    website = Column(String(255), default="")
    email = Column(String(255), default="")
    phone = Column(String(40), default="")
    country = Column(String(80), default="India")
    state = Column(String(80), default="")
    city = Column(String(80), default="")
    registration_number = Column(String(120), default="")
    gstin = Column(String(40), default="")
    industry = Column(String(120), default="")
    category = Column(String(120), default="")
    company_size = Column(String(40), default="")
    year_established = Column(Integer, default=None)
    description = Column(Text, default="")
    certifications = Column(JSON, default=list)
    licenses = Column(JSON, default=list)
    service_regions = Column(JSON, default=list)
    manufacturing_capacity = Column(String(255), default="")
    years_experience = Column(Integer, default=None)
    previous_projects = Column(JSON, default=list)
    available_documents = Column(JSON, default=list)
    growth_objectives = Column(JSON, default=list)
    onboarding_step = Column(Integer, default=1)
    onboarding_complete = Column(Boolean, default=False, nullable=False)
    is_demo = Column(Boolean, default=False, nullable=False)
    plan = Column(String(40), default="growth")


class BusinessMember(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "business_members"

    business_id = Column(String(36), ForeignKey("businesses.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(30), default="member", nullable=False)
    status = Column(String(20), default="active")


class BusinessProduct(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "business_products"

    business_id = Column(String(36), nullable=False, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, default="")
    category = Column(String(120), default="")
    target_industry = Column(String(120), default="")
    keywords = Column(JSON, default=list)


class BusinessService(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "business_services"

    business_id = Column(String(36), nullable=False, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, default="")
    category = Column(String(120), default="")
    target_industry = Column(String(120), default="")
    keywords = Column(JSON, default=list)


class BusinessCertification(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "business_certifications"

    business_id = Column(String(36), nullable=False, index=True)
    name = Column(String(200), nullable=False)
    issuer = Column(String(160), default="")
    valid_until = Column(String(40), default="")
    document_url = Column(String(500), default="")


class BusinessDocument(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "business_documents"

    business_id = Column(String(36), nullable=False, index=True)
    name = Column(String(200), nullable=False)
    kind = Column(String(60), default="")
    file_url = Column(String(500), default="")
    size_kb = Column(Integer, default=0)
