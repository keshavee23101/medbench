import jwt
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import Ctx, get_ctx
from ..models import AuditLog, Membership, Tenant, User
from ..schemas import LoginIn, MeOut, OrgOut, RefreshIn, SignupIn, TokenOut
from ..security import decode_token, hash_password, make_token, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


def _tokens(user: User, tenant_id: str | None) -> TokenOut:
    return TokenOut(access_token=make_token(user.id, tenant_id, "access"),
                    refresh_token=make_token(user.id, tenant_id, "refresh"))


def _first_tenant(db: Session, user: User) -> str | None:
    m = db.scalar(select(Membership).where(Membership.user_id == user.id))
    return m.tenant_id if m else None


@router.post("/signup", response_model=TokenOut, status_code=201)
def signup(body: SignupIn, db: Session = Depends(get_db)):
    email = body.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "An account with this email already exists. Please log in.")
    tenant = Tenant(name=body.organisation_name.strip())
    user = User(email=email, name=body.name.strip(), password_hash=hash_password(body.password))
    db.add_all([tenant, user])
    db.flush()
    db.add(Membership(user_id=user.id, tenant_id=tenant.id, role="owner"))
    db.add(AuditLog(tenant_id=tenant.id, user_id=user.id, action="signup"))
    db.commit()
    return _tokens(user, tenant.id)


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Email or password is incorrect")
    tid = _first_tenant(db, user)
    db.add(AuditLog(tenant_id=tid, user_id=user.id, action="login"))
    db.commit()
    return _tokens(user, tid)


@router.post("/refresh", response_model=TokenOut)
def refresh(body: RefreshIn, db: Session = Depends(get_db)):
    try:
        data = decode_token(body.refresh_token, "refresh")
    except jwt.PyJWTError:
        raise HTTPException(401, "Session expired, please sign in again")
    user = db.get(User, data["sub"])
    if not user:
        raise HTTPException(401, "Unknown user")
    return _tokens(user, data.get("tid"))


@router.get("/me", response_model=MeOut)
def me(ctx: Ctx = Depends(get_ctx)):
    t = ctx.tenant
    return MeOut(id=ctx.user.id, name=ctx.user.name, email=ctx.user.email,
                 is_platform_admin=ctx.user.is_platform_admin, role=ctx.role,
                 organisation=OrgOut(id=t.id, name=t.name, plan=t.plan, status=t.status) if t else None)
