import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app

SAMPLE = json.loads((Path(__file__).parent.parent / "sample_request.json").read_text())


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health_and_metadata(client):
    assert client.get("/health").json()["status"] == "ok"
    md = client.get("/metadata").json()
    assert len(md["inputs"]) == 10 and md["threshold"] == 0.5


def test_predict(client):
    r = client.post("/predict", json=SAMPLE).json()
    assert 0 <= r["risk_score"] <= 1
    assert r["band"] in {"low", "flag", "high"}
    assert len(r["top_factors"]) == 5 and r["imputed_fields"] == []


def test_optional_fields_imputed(client):
    body = {k: v for k, v in SAMPLE.items() if k not in ("pregnancies_number", "first_fasting_glucose_mgdl")}
    r = client.post("/predict", json=body).json()
    assert set(r["imputed_fields"]) == {"pregnancies_number", "first_fasting_glucose_mgdl"}


def test_bad_input_rejected(client):
    assert client.post("/predict", json={**SAMPLE, "age_years": 5}).status_code == 422
    assert client.post("/predict", json={**SAMPLE, "agee": 30}).status_code == 422


def test_preexisting_diabetes_not_applicable(client):
    r = client.post("/predict", json={**SAMPLE, "diabetes_mellitus_preexisting": 1}).json()
    assert r["applicable"] is False and r["risk_score"] is None
