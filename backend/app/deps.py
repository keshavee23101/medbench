"""Request context: current user, current tenant and role. Tenant comes from the token, never the client body."""
from dataclasses import dataclass
from typing import Optional

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import get_db
from .models import AuditLog, Membership, Tenant, User
from .security import decode_token

bearer = HTTPBearer(auto_error=False)


@dataclass
class Ctx:
    db: Session
    user: User
    tenant: Optional[Tenant]
    role: Optional[str]

    def audit(self, action: str, project_id: str | None = None, **detail):
        self.db.add(AuditLog(tenant_id=self.tenant.id if self.tenant else None, user_id=self.user.id,
                             action=action, project_id=project_id, detail=detail or None))


def get_ctx(cred: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)) -> Ctx:
    if cred is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in")
    try:
        data = decode_token(cred.credentials, "access")
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired, please sign in again")
    user = db.get(User, data["sub"])
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Unknown user")
    tenant, role = None, None
    if data.get("tid"):
        m = db.scalar(select(Membership).where(Membership.user_id == user.id, Membership.tenant_id == data["tid"]))
        if m is None:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "No access to this organisation")
        tenant, role = m.tenant, m.role
    return Ctx(db, user, tenant, role)


def tenant_ctx(ctx: Ctx = Depends(get_ctx)) -> Ctx:
    if ctx.tenant is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "No organisation selected")
    return ctx


def require_roles(*roles: str):
    def dep(ctx: Ctx = Depends(tenant_ctx)) -> Ctx:
        if ctx.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Your role cannot do this")
        return ctx
    return dep


def require_writable(ctx: Ctx = Depends(tenant_ctx)) -> Ctx:
    if ctx.tenant.status == "read_only":
        raise HTTPException(status.HTTP_402_PAYMENT_REQUIRED, "Subscription lapsed: account is read-only")
    return ctx


def platform_admin(ctx: Ctx = Depends(get_ctx)) -> Ctx:
    if not ctx.user.is_platform_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Platform admins only")
    return ctx
