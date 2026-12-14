import threading
import time

import pytest
from fastapi.testclient import TestClient

from app import settings
from app.api import health
from app.main import app

client = TestClient(app)


# Faux thread des hooks
@pytest.fixture
def hooks_thread():
    stop = threading.Event()
    thread = threading.Thread(target=stop.wait, name="hooks", daemon=True)
    thread.start()
    yield
    stop.set()
    thread.join()


# Tout va bien : 200
def test_all_required_dependencies_up(hooks_thread):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "dependencies": {
            "database": {"status": "ok", "required": True},
            "hooks": {"status": "ok", "required": True},
            "google": {"status": "ok", "required": False},
            "discord": {"status": "not_configured", "required": False},
        },
    }


# Hooks arrêtés : 503
def test_stopped_hooks_fail():
    response = client.get("/health")
    assert response.status_code == 503
    assert response.json()["status"] == "fail"
    assert response.json()["dependencies"]["hooks"] == {"status": "down", "required": True}


# Hooks désactivés : pas requis
def test_disabled_hooks_are_not_required(monkeypatch):
    monkeypatch.setattr(settings, "HOOKS_ENABLED", False)
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["dependencies"]["hooks"] == {"status": "disabled", "required": False}


# Base en panne, sans détail
def test_database_error_fails_without_details(monkeypatch, hooks_thread):
    def broken():
        raise RuntimeError("password authentication failed for user area")

    monkeypatch.setattr(health, "ping_database", broken)
    response = client.get("/health")
    assert response.status_code == 503
    assert response.json()["dependencies"]["database"] == {"status": "down", "required": True}
    assert "password" not in response.text


# Base bloquée : réponse rapide
def test_hanging_database_answers_within_a_second(monkeypatch, hooks_thread):
    monkeypatch.setattr(health, "ping_database", lambda: time.sleep(2))
    start = time.monotonic()
    response = client.get("/health")
    assert time.monotonic() - start < 1
    assert response.status_code == 503
    assert response.json()["dependencies"]["database"]["status"] == "down"


# Aucun secret dans la réponse
def test_no_secret_is_returned(hooks_thread):
    response = client.get("/health")
    assert "test-google-id" not in response.text
    assert "test-google-secret" not in response.text
