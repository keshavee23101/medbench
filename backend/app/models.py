"""Relational model. Every tenant-owned table carries tenant_id; all queries filter on it."""
import uuid
from datetime import date, datetime, timezone
from typing import Optional

from sqlalchemy import JSON, Boolean, Date, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def _id() -> str:
    return uuid.uuid4().hex


def _now() -> datetime:
    return datetime.now(timezone.utc)


LIFECYCLE_STAGES = ["goal", "load", "profile", "clean", "bias", "train", "evaluate", "finetune", "explain", "predict"]
ROLES = ("owner", "lead", "clinician")


class Tenant(Base):
    __tablename__ = "tenants"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_id)
    name: Mapped[str] = mapped_column(String(200))
    plan: Mapped[str] = mapped_column(String(30), default="trial")
    status: Mapped[str] = mapped_column(String(30), default="active")   # active | grace | read_only
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_id)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(200))
    password_hash: Mapped[str] = mapped_column(String(200))
    is_platform_admin: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    memberships: Mapped[list["Membership"]] = relationship(back_populates="user")


class Membership(Base):
    __tablename__ = "memberships"
    __table_args__ = (UniqueConstraint("user_id", "tenant_id"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id"), index=True)
    role: Mapped[str] = mapped_column(String(20))
    user: Mapped[User] = relationship(back_populates="memberships")
    tenant: Mapped[Tenant] = relationship()


class Project(Base):
    __tablename__ = "projects"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_id)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id"), index=True)
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="")
    ml_type: Mapped[str] = mapped_column(String(30), default="classification")
    template: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    use_case: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)   # registered model service key
    status: Mapped[str] = mapped_column(String(20), default="active")           # active | archived
    lifecycle: Mapped[dict] = mapped_column(JSON, default=lambda: {s: "not_started" for s in LIFECYCLE_STAGES})
    headline_metric: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
    owner: Mapped[User] = relationship()
    goals: Mapped[list["ProjectGoal"]] = relationship(order_by="ProjectGoal.version", cascade="all, delete-orphan")


class ProjectGoal(Base):
    __tablename__ = "project_goals"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_id)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id"), index=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), index=True)
    version: Mapped[int] = mapped_column(Integer)
    objective: Mapped[str] = mapped_column(Text)
    prediction_target: Mapped[str] = mapped_column(String(200))
    ml_type: Mapped[str] = mapped_column(String(30))
    primary_metric: Mapped[str] = mapped_column(String(50))
    target_value: Mapped[float] = mapped_column()
    constraints: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    deadline: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    created_by: Mapped[str] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class ModelService(Base):
    """Platform-level registry: one HTTP service per use case, each with /health, /metadata, /predict."""
    __tablename__ = "model_services"
    key: Mapped[str] = mapped_column(String(50), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    base_url: Mapped[str] = mapped_column(String(500))
    public_demo: Mapped[bool] = mapped_column(Boolean, default=False)


class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_id)
    tenant_id: Mapped[Optional[str]] = mapped_column(ForeignKey("tenants.id"), index=True, nullable=True)
    user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(50))
    project_id: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    detail: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)   # never patient values
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)
