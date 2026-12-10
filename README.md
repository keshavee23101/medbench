# MedBench

Multi-tenant platform for building, checking and explaining predictive models on clinical tabular data.
GDM (gestational diabetes early screening) is the first project template. Target domain: **medbench.in**.

Built from: *MedBench Productization Spec v0.1*, *Tech Stack, Architecture & UI/UX v0.1*,
*GDM Risk Calculator Frontend and UI/UX Guide*, *GDM Service Run and Integration Guide*, and `medcord-medbench.ipynb`.

```
medbench/
  frontend/              React + TypeScript (Vite), Tailwind, React Router, TanStack Query, React Hook Form + Zod
  backend/               FastAPI API: auth (JWT), organisations, roles, projects + versioned goals, audit, model proxy
  services/gdm-service/  GDM model service: /health, /metadata, /predict (trained from the MedCord dataset)
  ml-engine/, workers/   Phase 3 (lifecycle stages as background jobs)
  infra/aws/             Terraform + Caddy (auto TLS) + deploy script for the AWS dev environment
  docker-compose.yml     Postgres, Redis, MinIO, gdm-service, api, frontend
```

## Run locally

### Option A: Docker (one command)
```bash
cp .env.example .env
docker compose up --build        # open http://localhost:3000
```

### Option B: without Docker (3 terminals; Python 3.12+, Node 22+)
```bash
# 1. GDM model service  -> http://localhost:8000/docs
cd services/gdm-service && pip install -r requirements.txt && python train.py
python -m uvicorn app.main:app --port 8000

# 2. API (SQLite by default)  -> http://localhost:8080/api/docs
cd backend && pip install -r requirements.txt
GDM_SERVICE_URL=http://localhost:8000 python -m uvicorn app.main:app --port 8080

# 3. Frontend  -> http://localhost:5173
cd frontend && npm install && npm run dev
```
On Windows PowerShell set env vars with `$env:GDM_SERVICE_URL="http://localhost:8000"` first.

### Demo accounts (local only; password `Demo!2026`)
| Email | Role | Sees |
|---|---|---|
| owner@demo.medbench.in | Tenant Owner | Projects, Team, Billing, Audit |
| lead@demo.medbench.in | Project Lead | Create/clone/archive projects, set goals |
| clinician@demo.medbench.in | Clinician | Open project dashboard, make predictions |

Public pages need no login: `/`, `/pricing`, `/demo/gdm`, `/about-model`.

### Tests
```bash
cd services/gdm-service && pip install -r requirements-dev.txt && python -m pytest   # 5 tests
cd backend && pip install -r requirements-dev.txt && python -m pytest               # 4 tests
cd frontend && npm run typecheck
```

## How the GDM model is wired
`Browser -> /api/v1/projects/{id}/predict (or /api/v1/public/gdm/predict) -> MedBench API -> gdm-service /predict -> gdm_model.joblib`

- MedBench imports no model code; it registers the service URL (`model_services` table) and calls it over HTTP.
- The calculator form is built from the service's `GET /metadata` (labels, units, ranges, optional fields).
- `train.py` follows the notebook: excludes the 6 pre-existing-diabetes patients (94 left, 12 GDM), early-screening
  features only, median imputation, scaling, logistic regression. It reproduces the guide's figures:
  CV AUC 0.987 ± 0.023; 30%: sensitivity 91.7%, specificity 96.3%; 50%: 75.0%, 98.8%.
- Bands: low < 0.30 ≤ flag < 0.50 ≤ high. The score is shown as a 0–1 score, not a percentage, because it is not calibrated.
- Patient values are never stored or logged; the audit log records only that a prediction ran and the model version.

## Decisions taken where the docs differ
| Topic | Frontend guide | Service guide | Built |
|---|---|---|---|
| Field names | `age`, `bmi`, … | `age_years`, `bmi_pregestational_kgm2`, … | Service names (the integration contract) |
| Training set | 94 patients, pre-existing DM excluded | 100 patients, DM as input | Notebook / frontend guide (94); DM = 1 returns "does not apply" |
| Score display | Percentage gauge | Score, never "x% chance" | Gauge showing a 0–1 score with band text |
| Top factors | 5 | 3 | 5 |
| Gestational age range | 4–40 | 4–20 | 4–20 (early-screening window) |

## Deploy to AWS (dev.medbench.in)
See `infra/aws/README.md`.

## Not built yet (later phases in the spec)
Lifecycle stages as jobs (upload, profile, clean, bias, train, tune, explain), Paddle checkout/webhooks,
Postgres row-level security + Alembic migrations, email invites, PDF export, platform-admin area, CI/CD.
