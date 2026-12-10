from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func, or_, select

from ..deps import Ctx, require_roles, require_writable, tenant_ctx
from ..models import LIFECYCLE_STAGES, Project, ProjectGoal
from ..schemas import GoalIn, GoalOut, ProjectIn, ProjectOut, ProjectPatch
from ..templates import TEMPLATES

router = APIRouter(prefix="/projects", tags=["projects"])
BUILDERS = ("owner", "lead")


def _out(p: Project) -> ProjectOut:
    goal = p.goals[-1] if p.goals else None
    return ProjectOut(id=p.id, name=p.name, description=p.description, ml_type=p.ml_type, template=p.template,
                      use_case=p.use_case, status=p.status, lifecycle=p.lifecycle, headline_metric=p.headline_metric,
                      owner_name=p.owner.name, goal=GoalOut.model_validate(goal) if goal else None,
                      created_at=p.created_at, updated_at=p.updated_at)


def _get(ctx: Ctx, project_id: str) -> Project:
    p = ctx.db.scalar(select(Project).where(Project.id == project_id, Project.tenant_id == ctx.tenant.id))
    if p is None:
        raise HTTPException(404, "Project not found")
    return p


def _add_goal(ctx: Ctx, p: Project, g: GoalIn) -> ProjectGoal:
    version = (ctx.db.scalar(select(func.max(ProjectGoal.version)).where(ProjectGoal.project_id == p.id)) or 0) + 1
    goal = ProjectGoal(tenant_id=ctx.tenant.id, project_id=p.id, version=version, created_by=ctx.user.id,
                       **g.model_dump())
    ctx.db.add(goal)
    p.goals.append(goal)
    return goal


@router.get("", response_model=list[ProjectOut])
def list_projects(ctx: Ctx = Depends(tenant_ctx), q: Optional[str] = None, status: Optional[str] = "active",
                  ml_type: Optional[str] = None):
    stmt = select(Project).where(Project.tenant_id == ctx.tenant.id)
    if status and status != "all":
        stmt = stmt.where(Project.status == status)
    if ml_type:
        stmt = stmt.where(Project.ml_type == ml_type)
    if q:
        like = f"%{q.lower()}%"
        stmt = stmt.where(or_(func.lower(Project.name).like(like), func.lower(Project.description).like(like)))
    return [_out(p) for p in ctx.db.scalars(stmt.order_by(Project.updated_at.desc()))]


@router.post("", response_model=ProjectOut, status_code=201)
def create_project(body: ProjectIn, ctx: Ctx = Depends(require_roles(*BUILDERS)), _w=Depends(require_writable)):
    p = Project(tenant_id=ctx.tenant.id, name=body.name, description=body.description, ml_type=body.ml_type,
                owner_id=ctx.user.id, owner=ctx.user,
                lifecycle={s: "not_started" for s in LIFECYCLE_STAGES})
    ctx.db.add(p)
    if body.template:
        tpl = TEMPLATES[body.template]
        p.template, p.use_case, p.ml_type = body.template, tpl["use_case"], tpl["ml_type"]
        p.description = body.description or tpl["description"]
        p.lifecycle, p.headline_metric = dict(tpl["lifecycle"]), dict(tpl["headline_metric"])
        ctx.db.flush()
        _add_goal(ctx, p, GoalIn(**tpl["goal"]))
    ctx.db.flush()
    ctx.audit("project.create", p.id, template=body.template)
    ctx.db.commit()
    return _out(p)


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: str, ctx: Ctx = Depends(tenant_ctx)):
    return _out(_get(ctx, project_id))


@router.patch("/{project_id}", response_model=ProjectOut)
def patch_project(project_id: str, body: ProjectPatch, ctx: Ctx = Depends(require_roles(*BUILDERS)),
                  _w=Depends(require_writable)):
    p = _get(ctx, project_id)
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(p, k, v)
    ctx.db.commit()
    return _out(p)


@router.put("/{project_id}/goal", response_model=ProjectOut)
def set_goal(project_id: str, body: GoalIn, ctx: Ctx = Depends(require_roles(*BUILDERS)),
             _w=Depends(require_writable)):
    p = _get(ctx, project_id)
    _add_goal(ctx, p, body)
    lc = dict(p.lifecycle)
    lc["goal"] = "done"
    if p.goals and len(p.goals) > 1:      # a changed goal marks downstream evaluation out of date
        for s in ("evaluate", "finetune"):
            if lc.get(s) == "done":
                lc[s] = "out_of_date"
    p.lifecycle = lc
    ctx.audit("project.goal", p.id, version=p.goals[-1].version)
    ctx.db.commit()
    return _out(p)


@router.get("/{project_id}/goals", response_model=list[GoalOut])
def goal_history(project_id: str, ctx: Ctx = Depends(tenant_ctx)):
    return [GoalOut.model_validate(g) for g in _get(ctx, project_id).goals]


@router.post("/{project_id}/archive", response_model=ProjectOut)
def archive(project_id: str, ctx: Ctx = Depends(require_roles(*BUILDERS))):
    p = _get(ctx, project_id)
    p.status = "archived" if p.status == "active" else "active"
    ctx.audit("project.archive" if p.status == "archived" else "project.restore", p.id)
    ctx.db.commit()
    return _out(p)


@router.post("/{project_id}/clone", response_model=ProjectOut, status_code=201)
def clone(project_id: str, ctx: Ctx = Depends(require_roles(*BUILDERS)), _w=Depends(require_writable)):
    src = _get(ctx, project_id)
    p = Project(tenant_id=ctx.tenant.id, name=f"{src.name} (copy)", description=src.description,
                ml_type=src.ml_type, template=src.template, use_case=src.use_case,
                lifecycle=dict(src.lifecycle), headline_metric=src.headline_metric,
                owner_id=ctx.user.id, owner=ctx.user)
    ctx.db.add(p)
    ctx.db.flush()
    if src.goals:
        g = src.goals[-1]
        _add_goal(ctx, p, GoalIn(objective=g.objective, prediction_target=g.prediction_target, ml_type=g.ml_type,
                                 primary_metric=g.primary_metric, target_value=g.target_value,
                                 constraints=g.constraints, deadline=g.deadline))
    ctx.audit("project.clone", p.id, source=src.id)
    ctx.db.commit()
    return _out(p)


@router.delete("/{project_id}", status_code=204)
def delete(project_id: str, ctx: Ctx = Depends(require_roles(*BUILDERS))):
    p = _get(ctx, project_id)
    ctx.audit("project.delete", p.id, name=p.name)
    ctx.db.delete(p)
    ctx.db.commit()
    return Response(status_code=204)
