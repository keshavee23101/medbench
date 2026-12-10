"""GDM risk service: GET /health, GET /metadata, POST /predict.

No patient values are stored or logged.
"""
import os
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

from .features import DISCLAIMER, FEATURES
from .predictor import FLAG_BAND, THRESHOLD, Predictor

state: dict = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    state["predictor"] = Predictor()
    yield


app = FastAPI(title="GDM Risk Service", version="1.1.0", lifespan=lifespan,
              description="Gestational diabetes early-screening risk score. Research demo on simulated data.")

origins = [o for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",") if o]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["*"])


class Patient(BaseModel):
    model_config = ConfigDict(extra="forbid")   # misspelled field names -> 422

    age_years: int = Field(ge=12, le=60)
    ethnicity: int = Field(ge=0, le=1)
    diabetes_mellitus_preexisting: int = Field(0, ge=0, le=1)
    mean_diastolic_bp: float = Field(ge=30, le=150)
    mean_systolic_bp: float = Field(ge=60, le=250)
    central_armellini_fat_mm: float = Field(ge=5, le=150)
    current_gestational_age_weeks: int = Field(ge=4, le=20)
    pregnancies_number: Optional[int] = Field(None, ge=1, le=20)
    first_fasting_glucose_mgdl: Optional[float] = Field(None, ge=40, le=300)
    bmi_pregestational_kgm2: float = Field(ge=12, le=70)


@app.get("/health")
def health():
    return {"status": "ok", "use_case": "gdm", "model_version": state["predictor"].version}


@app.get("/metadata")
def metadata():
    p: Predictor = state["predictor"]
    return {
        "use_case": "gdm",
        "title": "Gestational diabetes (GDM) early-screening risk",
        "model_version": p.version,
        "model_type": "Logistic regression (median imputation, standard scaling)",
        "inputs": [f.as_dict() for f in FEATURES],
        "threshold": THRESHOLD,
        "band_thresholds": {"flag": FLAG_BAND, "high": THRESHOLD},
        "metrics": p.metrics,
        "disclaimer": DISCLAIMER,
    }


@app.post("/predict")
def predict(patient: Patient):
    p: Predictor = state["predictor"]
    data = patient.model_dump()
    if data["diabetes_mellitus_preexisting"] == 1:
        return p.not_applicable()
    return p.predict(data)
