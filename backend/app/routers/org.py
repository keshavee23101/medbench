"""Team, audit, billing and plans (Owner-only areas), plus the Paddle webhook stub."""
import hashlib
import hmac
import secrets
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select

from ..config import settings
from ..deps import Ctx, require_roles
from ..models import AuditLog, Membership, Project, User
from ..schemas import AuditOut, MemberIn, MemberOut
from ..security import hash_password

router = APIRouter(tags=["organisation"])

# Draft plans: limits are [OPEN] in the spec; values here are placeholders to be replaced.
PLANS = [
    {"key": "trial", "name": "Trial", "price": "Free for 14 days", "projects": 2, "users": 3,
     "dataset_mb": 25, "training_minutes": 60, "xai": True, "api": False},
    {"key": "team", "name": "Team", "price": "Contact us", "projects": 10, "users": 10,
     "dataset_mb": 250, "training_minutes": 600, "xai": True, "api": False},
    {"key": "organization", "name": "Organization", "price": "Contact us", "projects": 50, "users": 50,
     "dataset_mb": 2000, "training_minutes": 5000, "xai": True, "api": True},
    {"key": "enterprise", "name": "Enterprise", "price": "Custom", "projects": None, "users": None,
     "dataset_mb": None, "training_minutes": None, "xai": True, "api": True},
]


@router.get("/plans")
def plans():
    return PLANS


@router.get("/team", response_model=list[MemberOut])
def team(ctx: Ctx = Depends(require_roles("owner"))):
    ms = ctx.db.scalars(select(Membership).where(Membership.tenant_id == ctx.tenant.id))
    return [MemberOut(user_id=m.user.id, name=m.user.name, email=m.user.email, role=m.role) for m in ms]


@router.post("/team", status_code=201)
def invite(body: MemberIn, ctx: Ctx = Depends(require_roles("owner"))):
    plan = next(p for p in PLANS if p["key"] == ctx.tenant.plan)
    count = len(list(ctx.db.scalars(select(Membership).where(Membership.tenant_id == ctx.tenant.id))))
    if plan["users"] is not None and count >= plan["users"]:
        raise HTTPException(402, f"Your {plan['name']} plan allows {plan['users']} users.")
    email = body.email.lower()
    user = ctx.db.scalar(select(User).where(User.email == email))
    temp_password = None
    if user is None:
        temp_password = secrets.token_urlsafe(9)
        user = User(email=email, name=body.name, password_hash=hash_password(temp_password))
        ctx.db.add(user)
        ctx.db.flush()
    elif ctx.db.scalar(select(Membership).where(Membership.user_id == user.id, Membership.tenant_id == ctx.tenant.id)):
        raise HTTPException(409, "This person is already in your organisation")
    ctx.db.add(Membership(user_id=user.id, tenant_id=ctx.tenant.id, role=body.role))
    ctx.audit("team.invite", role=body.role)
    ctx.db.commit()
    # Until email sending is set up, the temporary password is returned once so the owner can pass it on.
    return {"user_id": user.id, "temporary_password": temp_password}


@router.delete("/team/{user_id}", status_code=204)
def remove_member(user_id: str, ctx: Ctx = Depends(require_roles("owner"))):
    if user_id == ctx.user.id:
        raise HTTPException(400, "You cannot remove yourself")
    m = ctx.db.scalar(select(Membership).where(Membership.user_id == user_id, Membership.tenant_id == ctx.tenant.id))
    if m is None:
        raise HTTPException(404, "Member not found")
    ctx.db.delete(m)
    ctx.audit("team.remove")
    ctx.db.commit()


@router.get("/audit", response_model=list[AuditOut])
def audit(ctx: Ctx = Depends(require_roles("owner")), action: Optional[str] = None,
          project_id: Optional[str] = None, limit: int = 200):
    stmt = select(AuditLog).where(AuditLog.tenant_id == ctx.tenant.id)
    if action:
        stmt = stmt.where(AuditLog.action == action)
    if project_id:
        stmt = stmt.where(AuditLog.project_id == project_id)
    rows = ctx.db.scalars(stmt.order_by(AuditLog.created_at.desc()).limit(min(limit, 1000)))
    names = {u.id: u.name for u in ctx.db.scalars(select(User))}
    return [AuditOut(id=a.id, action=a.action, user_name=names.get(a.user_id), project_id=a.project_id,
                     detail=a.detail, created_at=a.created_at) for a in rows]


@router.get("/billing")
def billing(ctx: Ctx = Depends(require_roles("owner"))):
    plan = next(p for p in PLANS if p["key"] == ctx.tenant.plan)
    members = len(list(ctx.db.scalars(select(Membership).where(Membership.tenant_id == ctx.tenant.id))))
    projects = len(list(ctx.db.scalars(select(Project).where(Project.tenant_id == ctx.tenant.id))))
    return {"plan": plan, "status": ctx.tenant.status, "usage": {"users": members, "projects": projects},
            "portal_url": None}   # Paddle customer portal link once Paddle is connected


@router.post("/webhooks/paddle")
async def paddle_webhook(request: Request):
    """Stub: verifies the Paddle-Signature header when a secret is configured. Event handling comes in the billing phase."""
    raw = await request.body()
    if settings.paddle_webhook_secret:
        sig = request.headers.get("Paddle-Signature", "")
        parts = dict(p.split("=", 1) for p in sig.split(";") if "=" in p)
        expected = hmac.new(settings.paddle_webhook_secret.encode(), f"{parts.get('ts')}:{raw.decode()}".encode(),
                            hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, parts.get("h1", "")):
            raise HTTPException(401, "Bad signature")
    return {"received": True}
