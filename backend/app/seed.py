"""Idempotent seed: platform admin, a sample organisation with a GDM demo project, and the GDM model service."""
import os
from sqlalchemy import select

from .config import settings
from .db import SessionLocal
from .models import Membership, ModelService, Project, ProjectGoal, Tenant, User
from .security import hash_password
from .templates import TEMPLATES

DEMO_ORG = "MedBench Demo Hospital"
DEMO_USERS = [("owner@demo.medbench.in", "Demo Owner", "owner"),
              ("lead@demo.medbench.in", "Demo Project Lead", "lead"),
              ("clinician@demo.medbench.in", "Demo Clinician", "clinician")]
DEMO_PASSWORD = "Demo!2026"


def seed() -> None:
    with SessionLocal() as db:
        svc = db.get(ModelService, "gdm")
        if svc is None:
            db.add(ModelService(key="gdm", name="Gestational diabetes (GDM) risk",
                                base_url=settings.gdm_service_url, public_demo=True))
        else:
            svc.base_url = settings.gdm_service_url

        if not db.scalar(select(User).where(User.email == settings.seed_admin_email)):
            db.add(User(email=settings.seed_admin_email, name="Platform Admin",
                        password_hash=hash_password(settings.seed_admin_password), is_platform_admin=True))

        if (settings.env == "local" or os.getenv("SEED_DEMO") == "true") and not db.scalar(select(Tenant).where(Tenant.name == DEMO_ORG)):
            t = Tenant(name=DEMO_ORG, plan="team")
            db.add(t)
            db.flush()
            users = {}
            for email, name, role in DEMO_USERS:
                u = db.scalar(select(User).where(User.email == email)) or User(
                    email=email, name=name, password_hash=hash_password(DEMO_PASSWORD))
                db.add(u)
                db.flush()
                db.add(Membership(user_id=u.id, tenant_id=t.id, role=role))
                users[role] = u
            tpl = TEMPLATES["gdm"]
            p = Project(tenant_id=t.id, name="GDM early screening", description=tpl["description"],
                        ml_type="classification", template="gdm", use_case="gdm",
                        lifecycle=dict(tpl["lifecycle"]), headline_metric=dict(tpl["headline_metric"]),
                        owner_id=users["lead"].id)
            db.add(p)
            db.flush()
            db.add(ProjectGoal(tenant_id=t.id, project_id=p.id, version=1, created_by=users["lead"].id, **tpl["goal"]))
        db.commit()
