import os

os.environ["DATABASE_URL"] = "sqlite:///./test.db"
if os.path.exists("test.db"):
    os.remove("test.db")

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def auth(c, email, pw):
    t = c.post("/api/v1/auth/login", json={"email": email, "password": pw}).json()["access_token"]
    return {"Authorization": f"Bearer {t}"}


def test_signup_and_tenant_isolation(client):
    r = client.post("/api/v1/auth/signup", json={"organisation_name": "Clinic A", "name": "A",
                                                 "email": "a@clinic-a.example.com", "password": "password123"})
    assert r.status_code == 201
    ha = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.post("/api/v1/auth/signup", json={"organisation_name": "Clinic X", "name": "A",
                                                    "email": "a@clinic-a.example.com", "password": "password123"}).status_code == 409
    me = client.get("/api/v1/auth/me", headers=ha).json()
    assert me["role"] == "owner" and me["organisation"]["name"] == "Clinic A"
    assert client.get("/api/v1/projects", headers=ha).json() == []
    p = client.post("/api/v1/projects", headers=ha, json={"name": "My GDM", "template": "gdm"}).json()
    assert p["goal"]["version"] == 1 and p["use_case"] == "gdm"

    hd = auth(client, "owner@demo.medbench.in", "Demo!2026")
    demo_projects = client.get("/api/v1/projects", headers=hd).json()
    assert [x["name"] for x in demo_projects] == ["GDM early screening"]
    assert client.get(f"/api/v1/projects/{p['id']}", headers=hd).status_code == 404   # other tenant's project


def test_roles(client):
    hc = auth(client, "clinician@demo.medbench.in", "Demo!2026")
    assert client.post("/api/v1/projects", headers=hc, json={"name": "nope"}).status_code == 403
    assert client.get("/api/v1/team", headers=hc).status_code == 403
    assert client.get("/api/v1/projects", headers=hc).status_code == 200


def test_goal_versioning(client):
    hl = auth(client, "lead@demo.medbench.in", "Demo!2026")
    pid = client.get("/api/v1/projects", headers=hl).json()[0]["id"]
    goal = {"objective": "Catch more cases", "prediction_target": "gdm", "ml_type": "classification",
            "primary_metric": "recall", "target_value": 0.9}
    p = client.put(f"/api/v1/projects/{pid}/goal", headers=hl, json=goal).json()
    assert p["goal"]["version"] == 2 and p["lifecycle"]["evaluate"] == "out_of_date"
    assert len(client.get(f"/api/v1/projects/{pid}/goals", headers=hl).json()) == 2


def test_model_service_down_gives_503(client):
    hl = auth(client, "lead@demo.medbench.in", "Demo!2026")
    pid = client.get("/api/v1/projects", headers=hl).json()[0]["id"]
    os.environ  # GDM service is not running in unit tests
    r = client.post(f"/api/v1/projects/{pid}/predict", headers=hl, json={"age_years": 30})
    assert r.status_code == 503
