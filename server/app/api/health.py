import threading
from concurrent.futures import ThreadPoolExecutor
from typing import Literal

from fastapi import APIRouter, Response
from pydantic import BaseModel
from sqlalchemy import text

from app import settings
from app.db.session import engine
from app.oauth.providers import PROVIDERS

router = APIRouter()
checks = ThreadPoolExecutor(max_workers=2, thread_name_prefix="health")
TIMEOUT_SECONDS = 0.8


class Dependency(BaseModel):
    status: Literal["ok", "down", "disabled", "not_configured"]
    required: bool


class HealthResponse(BaseModel):
    status: Literal["ok", "fail"]
    dependencies: dict[str, Dependency]


# Requête minimale à la base
def ping_database() -> None:
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))


# Base joignable en moins d'une seconde
def database() -> Dependency:
    try:
        checks.submit(ping_database).result(timeout=TIMEOUT_SECONDS)
        return Dependency(status="ok", required=True)
    except Exception:
        return Dependency(status="down", required=True)


# Thread des hooks encore vivant
def hooks() -> Dependency:
    if not settings.HOOKS_ENABLED:
        return Dependency(status="disabled", required=False)
    alive = any(thread.name == "hooks" and thread.is_alive() for thread in threading.enumerate())
    return Dependency(status="ok" if alive else "down", required=True)


# Identifiants OAuth présents ou non
def provider(name: str) -> Dependency:
    configured = bool(PROVIDERS[name].client_id and PROVIDERS[name].client_secret)
    return Dependency(status="ok" if configured else "not_configured", required=False)


# État de chaque dépendance
@router.get("/health", responses={503: {"model": HealthResponse}})
def health(response: Response) -> HealthResponse:
    dependencies = {"database": database(), "hooks": hooks()}
    dependencies.update({name: provider(name) for name in PROVIDERS})
    failed = any(dependency.required and dependency.status != "ok" for dependency in dependencies.values())
    if failed:
        response.status_code = 503
    return HealthResponse(status="fail" if failed else "ok", dependencies=dependencies)
