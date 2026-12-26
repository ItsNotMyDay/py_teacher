from fastapi.testclient import TestClient

from app.main import app


def login(client):
    response = client.post(
        "/api/auth/login",
        json={
            "username": "ci-admin",
            "password": "ci-password-at-least-12-characters",
        },
    )
    assert response.status_code == 200
    return {"Authorization": "Bearer " + response.json()["access_token"]}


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


def test_admin_api_requires_admin_token():
    with TestClient(app) as client:
        assert client.get("/api/admin/overview").status_code == 401
        headers = login(client)
        response = client.get("/api/admin/overview", headers=headers)

    assert response.status_code == 200
    assert response.json()["stats"]["lessons"] == 8


def test_admin_can_create_and_edit_course_content():
    with TestClient(app) as client:
        headers = login(client)
        course_response = client.post(
            "/api/admin/courses",
            headers=headers,
            json={
                "slug": "admin-test-course",
                "title": "Admin test course",
                "description": "Created from the admin API.",
                "level": "Intern",
            },
        )
        assert course_response.status_code == 201
        course = course_response.json()

        topic_response = client.post(
            f"/api/admin/courses/{course['id']}/topics",
            headers=headers,
            json={"title": "Test topic", "description": "Topic details", "position": 0},
        )
        assert topic_response.status_code == 201
        topic_id = topic_response.json()["id"]

        lesson_response = client.post(
            f"/api/admin/topics/{topic_id}/lessons",
            headers=headers,
            json={
                "slug": "admin-test-lesson",
                "title": "Test lesson",
                "summary": "A lesson made by admin.",
                "content": "## Markdown theory",
                "estimated_minutes": 12,
                "position": 0,
            },
        )
        assert lesson_response.status_code == 201
        lesson = lesson_response.json()

        exercise_response = client.post(
            f"/api/admin/lessons/{lesson['id']}/exercise",
            headers=headers,
            json={
                "title": "Test exercise",
                "instructions": "Print hello.",
                "kind": "preset",
                "task_type": "code",
                "level": "Intern",
                "starter_code": "",
                "reference_code": "print('hello')",
                "expected_output": "hello\n",
                "timeout_seconds": 5,
                "ai_system_prompt": None,
                "is_active": True,
            },
        )
        assert exercise_response.status_code == 201
        assert exercise_response.json()["reference_code"] == "print('hello')"

        course_detail = client.get(f"/api/admin/courses/{course['id']}", headers=headers)
        assert course_detail.status_code == 200
        assert course_detail.json()["topics"][0]["lessons"][0]["content"] == "## Markdown theory"

        ai_payload = {
            "title": "AI review",
            "instructions": "Explain the solution.",
            "kind": "ai_challenge",
            "task_type": "debug",
            "level": "Intern",
            "starter_code": "",
            "reference_code": "",
            "expected_output": "",
            "timeout_seconds": 5,
            "ai_system_prompt": "Act as a strict Python teacher.",
            "is_active": True,
        }
        ai_update = client.put(
            f"/api/admin/exercises/{exercise_response.json()['id']}",
            headers=headers,
            json=ai_payload,
        )
        assert ai_update.status_code == 200
        ai_submit = client.post(
            f"/api/exercises/{exercise_response.json()['id']}/submit",
            json={"code": "print('hello')"},
        )
        assert ai_submit.status_code == 501

        delete_response = client.delete(f"/api/admin/courses/{course['id']}", headers=headers)
        assert delete_response.status_code == 200


def test_non_admin_user_cannot_access_admin_api():
    from app.database import SessionLocal
    from app.models import User
    from app.services.auth import hash_password

    with SessionLocal() as db:
        demo_user = db.query(User).filter(User.username == "demo").one()
        demo_user.password_hash = hash_password("demo-password-at-least-12")
        db.commit()

    with TestClient(app) as client:
        unauthenticated = client.get("/api/admin/overview")
        login_response = client.post(
            "/api/auth/login",
            json={"username": "demo", "password": "demo-password-at-least-12"},
        )
        assert login_response.status_code == 200
        token = login_response.json()["access_token"]
        forbidden = client.get(
            "/api/admin/overview",
            headers={"Authorization": "Bearer " + token},
        )

    assert unauthenticated.status_code == 401
    assert forbidden.status_code == 403
