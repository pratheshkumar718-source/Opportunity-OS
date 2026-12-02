import os
import tempfile

import pytest

TMP_DB = os.path.join(tempfile.gettempdir(), "opportunityos-tests.db")
if os.path.exists(TMP_DB):
    os.remove(TMP_DB)

# Must be set before the application modules read configuration.
os.environ["DATABASE_URL"] = f"sqlite:///{TMP_DB}"
os.environ["ENV"] = "test"
os.environ["SECRET_KEY"] = "test-secret-key"
os.environ["JWT_SECRET_KEY"] = "test-jwt-secret-key"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def auth(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@opportunityos.in", "password": "Demo@12345"},
    )
    assert response.status_code == 200, response.text
    workspaces = client.get("/api/v1/auth/workspaces").json()["items"]
    workspace_id = workspaces[0]["business"]["id"]
    return {"cookies": response.cookies, "workspace_id": workspace_id}


@pytest.fixture()
def headers(auth):
    return {"X-Workspace-Id": auth["workspace_id"]}
