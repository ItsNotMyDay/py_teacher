from fastapi.testclient import TestClient

from app.main import app


def test_seeded_dashboard_has_a_curriculum():
    with TestClient(app) as client:
        response = client.get("/api/dashboard")

    assert response.status_code == 200
    payload = response.json()
    assert payload["stats"]["total_lessons"] == 8
    assert payload["courses"][0]["slug"] == "python-foundations"
    assert len(payload["courses"][0]["topics"]) == 3


def test_lesson_api_does_not_disclose_reference_before_submission():
    with TestClient(app) as client:
        dashboard = client.get("/api/dashboard").json()
        lesson_id = dashboard["courses"][0]["topics"][0]["lessons"][0]["id"]
        response = client.get("/api/lessons/" + str(lesson_id))

    assert response.status_code == 200
    payload = response.json()
    assert payload["exercise"]["starter_code"]
    assert "reference_code" not in payload["exercise"]
    assert "expected_output" not in payload["exercise"]
