def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["database"] is True


def test_unauthenticated_requests_are_rejected(client):
    response = client.get("/api/v1/opportunities")
    assert response.status_code == 401


def test_login_sets_session_cookies(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@opportunityos.in", "password": "Demo@12345"},
    )
    assert response.status_code == 200
    assert response.json()["user"]["email"] == "demo@opportunityos.in"
    assert client.cookies.get("oos_access")


def test_wrong_password_is_rejected(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "demo@opportunityos.in", "password": "wrong-password"},
    )
    assert response.status_code in (400, 401)


def test_workspace_isolation_requires_membership(client, auth, headers):
    other = client.get(
        "/api/v1/opportunities",
        headers={"X-Workspace-Id": "00000000-0000-0000-0000-000000000000"},
    )
    assert other.status_code in (403, 404)

    allowed = client.get("/api/v1/opportunities", headers=headers)
    assert allowed.status_code == 200
    assert allowed.json()["total"] > 0


def test_dashboard_and_seeded_data(client, headers):
    dashboard = client.get("/api/v1/dashboard", headers=headers)
    assert dashboard.status_code == 200
    body = dashboard.json()
    assert body["kpis"]["total_opportunities"] > 0
    assert body["business"]["name"]

    opportunities = client.get("/api/v1/opportunities?page_size=5", headers=headers).json()
    assert len(opportunities["items"]) <= 5
    for item in opportunities["items"]:
        assert 0 <= item["match_score"] <= 100


def test_opportunity_detail_includes_eligibility_checks(client, headers):
    listing = client.get("/api/v1/opportunities?page_size=1", headers=headers).json()
    opportunity_id = listing["items"][0]["id"]
    detail = client.get(f"/api/v1/opportunities/{opportunity_id}", headers=headers)
    assert detail.status_code == 200
    body = detail.json()
    assert body["requirements"]
    assert body["match"]["dimensions"]


def test_task_lifecycle(client, headers):
    created = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={"title": "Test follow-up", "priority": "high", "kind": "follow_up"},
    )
    assert created.status_code in (200, 201), created.text
    task = created.json()

    updated = client.put(f"/api/v1/tasks/{task['id']}", headers=headers, json={"status": "done"})
    assert updated.status_code == 200
    assert updated.json()["status"] == "done"

    deleted = client.delete(f"/api/v1/tasks/{task['id']}", headers=headers)
    assert deleted.status_code in (200, 204)


def test_contact_endpoint_records_reference(client):
    response = client.post(
        "/api/v1/contact",
        json={
            "name": "Test User",
            "email": "test@example.com",
            "company": "Test Co",
            "topic": "sales",
            "message": "We would like a walkthrough of the platform.",
        },
    )
    assert response.status_code in (200, 201)
    assert response.json()["reference"]


def test_workflow_executor_is_validated_and_saved(client, headers):
    created = client.post(
        "/api/v1/automation/workflows",
        headers=headers,
        json={"name": "Executor check", "executor": "n8n", "actions": [{"type": "notify"}]},
    )
    assert created.status_code == 201, created.text
    workflow = created.json()
    assert workflow["executor"] == "n8n"

    invalid = client.post(
        "/api/v1/automation/workflows",
        headers=headers,
        json={"name": "Bad executor", "executor": "cron"},
    )
    assert invalid.status_code == 422

    client.delete(f"/api/v1/automation/workflows/{workflow['id']}", headers=headers)
