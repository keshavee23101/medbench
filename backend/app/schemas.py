from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

Role = Literal["owner", "lead", "clinician"]
MLType = Literal["classification", "regression"]


class SignupIn(BaseModel):
    organisation_name: str = Field(min_length=2, max_length=200)
    name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class RefreshIn(BaseModel):
    refresh_token: str


class TokenOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class OrgOut(BaseModel):
    id: str
    name: str
    plan: str
    status: str


class MeOut(BaseModel):
    id: str
    name: str
    email: str
    is_platform_admin: bool
    role: Optional[Role]
    organisation: Optional[OrgOut]


class GoalIn(BaseModel):
    objective: str = Field(min_length=3)
    prediction_target: str
    ml_type: MLType = "classification"
    primary_metric: str
    target_value: float
    constraints: Optional[str] = None
    deadline: Optional[date] = None


class GoalOut(GoalIn):
    model_config = ConfigDict(from_attributes=True)
    version: int
    created_at: datetime


class ProjectIn(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    description: str = ""
    ml_type: MLType = "classification"
    template: Optional[Literal["gdm"]] = None


class ProjectPatch(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=200)
    description: Optional[str] = None


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    description: str
    ml_type: str
    template: Optional[str]
    use_case: Optional[str]
    status: str
    lifecycle: dict
    headline_metric: Optional[dict]
    owner_name: str
    goal: Optional[GoalOut]
    created_at: datetime
    updated_at: datetime


class MemberIn(BaseModel):
    email: EmailStr
    name: str
    role: Literal["lead", "clinician"]


class MemberOut(BaseModel):
    user_id: str
    name: str
    email: str
    role: Role


class AuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    action: str
    user_name: Optional[str]
    project_id: Optional[str]
    detail: Optional[dict]
    created_at: datetime
