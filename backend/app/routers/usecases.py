"""Proxy to registered model services. MedBench imports no model code: it talks to each service over HTTP.

Patient values are passed through and never stored or logged; the audit log records only that a prediction ran.
"""
from typing import Any

import httpx
from fastapi import APIRouter, Body, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..deps import Ctx, tenant_ctx
from ..models import ModelService, Project

router = APIRouter(tags=["use cases"])


def _service(db: Session, key: str) -> ModelService:
    svc = db.get(ModelService, key)
    if svc is None:
        raise HTTPException(404, f"No model service registered for '{key}'")
    return svc


def _call(method: str, url: str, json: Any = None):
    try:
        r = httpx.request(method, url, json=json, timeout=settings.model_service_timeout)
    except httpx.HTTPError:
        raise HTTPException(503, "The model service is unavailable. Please try again later.")
    if r.status_code == 422:
        return JSONResponse(status_code=422, content=r.json())
    if r.status_code >= 400:
        raise HTTPException(503, f"The model service returned an error ({r.status_code}).")
    return r.json()


@router.get("/usecases")
def list_usecases(ctx: Ctx = Depends(tenant_ctx)):
    return [{"key": s.key, "name": s.name} for s in ctx.db.scalars(select(ModelService))]


@router.get("/usecases/{key}/health")
def usecase_health(key: str, ctx: Ctx = Depends(tenant_ctx)):
    return _call("GET", f"{_service(ctx.db, key).base_url}/health")


@router.get("/usecases/{key}/metadata")
def usecase_metadata(key: str, ctx: Ctx = Depends(tenant_ctx)):
    return _call("GET", f"{_service(ctx.db, key).base_url}/metadata")


@router.post("/projects/{project_id}/predict")
def project_predict(project_id: str, payload: dict = Body(...), ctx: Ctx = Depends(tenant_ctx)):
    p = ctx.db.scalar(select(Project).where(Project.id == project_id, Project.tenant_id == ctx.tenant.id))
    if p is None:
        raise HTTPException(404, "Project not found")
    if not p.use_case:
        raise HTTPException(409, "This project has no deployed model yet. Finish the lifecycle first.")
    out = _call("POST", f"{_service(ctx.db, p.use_case).base_url}/predict", payload)
    if isinstance(out, dict):
        ctx.audit("model.predict", p.id, use_case=p.use_case, model_version=out.get("model_version"))
        ctx.db.commit()
    return out


# ---- Public demo (no sign-in): only for services marked public_demo -----------------------------
@router.get("/public/{key}/metadata")
def public_metadata(key: str, db: Session = Depends(get_db)):
    svc = _service(db, key)
    if not svc.public_demo:
        raise HTTPException(404, "Not found")
    return _call("GET", f"{svc.base_url}/metadata")


@router.post("/public/{key}/predict")
def public_predict(key: str, payload: dict = Body(...), db: Session = Depends(get_db)):
    svc = _service(db, key)
    if not svc.public_demo:
        raise HTTPException(404, "Not found")
    return _call("POST", f"{svc.base_url}/predict", payload)
