from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .db import Base, engine
from .routers import auth, org, projects, usecases
from .seed import seed


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)    # replace with Alembic migrations before production
    seed()
    yield


app = FastAPI(title="MedBench API", version="0.1.0", lifespan=lifespan,
              docs_url="/api/docs", openapi_url="/api/openapi.json")
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

API = "/api/v1"
for r in (auth.router, projects.router, usecases.router, org.router):
    app.include_router(r, prefix=API)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "medbench-api", "env": settings.env}
