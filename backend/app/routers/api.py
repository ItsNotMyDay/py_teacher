from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import DEMO_USER_ID, SANDBOX_URL
from app.database import get_db
from app.models import Course, Exercise, Lesson, LessonProgress, Submission, Topic
from app.schemas import SubmissionRequest
from app.services.assessment import output_matches

router = APIRouter(prefix="/api")


def get_or_create_progress(db: Session, lesson_id: int) -> LessonProgress:
    progress = db.scalar(
        select(LessonProgress).where(
            LessonProgress.user_id == DEMO_USER_ID,
            LessonProgress.lesson_id == lesson_id,
        )
    )
    if progress is None:
        progress = LessonProgress(
            user_id=DEMO_USER_ID,
            lesson_id=lesson_id,
            status="in_progress",
            attempts=0,
        )
        db.add(progress)
        db.flush()
    elif progress.status == "pending":
        progress.status = "in_progress"
    return progress


def flatten_lessons(db: Session, course_id: int) -> list[Lesson]:
    return list(
        db.scalars(
            select(Lesson)
            .join(Topic, Lesson.topic_id == Topic.id)
            .where(Topic.course_id == course_id)
            .order_by(Topic.position, Lesson.position, Lesson.id)
        ).all()
    )


def course_payload(db: Session, course: Course) -> dict:
    topics = db.scalars(
        select(Topic).where(Topic.course_id == course.id).order_by(Topic.position, Topic.id)
    ).all()
    lessons = flatten_lessons(db, course.id)
    lesson_ids = [lesson.id for lesson in lessons] or [-1]
    progress_rows = db.scalars(
        select(LessonProgress).where(
            LessonProgress.user_id == DEMO_USER_ID,
            LessonProgress.lesson_id.in_(lesson_ids),
        )
    ).all()
    progress_by_lesson = {row.lesson_id: row for row in progress_rows}
    children_by_parent: dict[int | None, list[Topic]] = {}
    for topic in topics:
        children_by_parent.setdefault(topic.parent_id, []).append(topic)

    def serialize_topic(topic: Topic) -> dict:
        topic_lessons = [lesson for lesson in lessons if lesson.topic_id == topic.id]
        return {
            "id": topic.id,
            "title": topic.title,
            "description": topic.description,
            "lessons": [
                {
                    "id": lesson.id,
                    "slug": lesson.slug,
                    "title": lesson.title,
                    "summary": lesson.summary,
                    "estimated_minutes": lesson.estimated_minutes,
                    "status": progress_by_lesson[lesson.id].status
                    if lesson.id in progress_by_lesson
                    else "pending",
                }
                for lesson in topic_lessons
            ],
            "children": [
                serialize_topic(child) for child in children_by_parent.get(topic.id, [])
            ],
        }

    mastered = sum(
        1 for lesson in lessons
        if progress_by_lesson.get(lesson.id)
        and progress_by_lesson[lesson.id].status == "mastered"
    )
    total = len(lessons)
    return {
        "id": course.id,
        "slug": course.slug,
        "title": course.title,
        "description": course.description,
        "level": course.level,
        "total_lessons": total,
        "mastered_lessons": mastered,
        "progress_percent": round(mastered / total * 100) if total else 0,
        "topics": [serialize_topic(topic) for topic in children_by_parent.get(None, [])],
    }


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/courses")
def list_courses(db: Session = Depends(get_db)):
    courses = db.scalars(select(Course).order_by(Course.id)).all()
    return [course_payload(db, course) for course in courses]


@router.get("/courses/{slug}")
def get_course(slug: str, db: Session = Depends(get_db)):
    course = db.scalar(select(Course).where(Course.slug == slug))
    if course is None:
        raise HTTPException(status_code=404, detail="Курс не найден")
    return course_payload(db, course)


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db)):
    courses = db.scalars(select(Course).order_by(Course.id)).all()
    course_items = [course_payload(db, course) for course in courses]
    all_lessons: list[Lesson] = []
    for course in courses:
        all_lessons.extend(flatten_lessons(db, course.id))

    progress_rows = db.scalars(
        select(LessonProgress).where(LessonProgress.user_id == DEMO_USER_ID)
    ).all()
    progress_by_lesson = {item.lesson_id: item for item in progress_rows}
    mastered = sum(1 for item in progress_rows if item.status == "mastered")
    total = len(all_lessons)
    next_lesson = next(
        (
            lesson for lesson in all_lessons
            if not progress_by_lesson.get(lesson.id)
            or progress_by_lesson[lesson.id].status != "mastered"
        ),
        None,
    )

    recent = db.execute(
        select(Submission, Exercise, Lesson)
        .join(Exercise, Submission.exercise_id == Exercise.id)
        .join(Lesson, Exercise.lesson_id == Lesson.id)
        .where(Submission.user_id == DEMO_USER_ID)
        .order_by(Submission.created_at.desc(), Submission.id.desc())
        .limit(6)
    ).all()
    activity = [
        {
            "id": submission.id,
            "lesson_title": lesson.title,
            "passed": submission.passed,
            "created_at": submission.created_at.isoformat() if submission.created_at else None,
        }
        for submission, _exercise, lesson in recent
    ]

    recommendation = None
    if next_lesson:
        recommendation = {
            "id": next_lesson.id,
            "title": next_lesson.title,
            "summary": next_lesson.summary,
            "estimated_minutes": next_lesson.estimated_minutes,
            "slug": next_lesson.slug,
        }

    return {
        "learner": {"display_name": "Ученик"},
        "stats": {
            "progress_percent": round(mastered / total * 100) if total else 0,
            "mastered_lessons": mastered,
            "total_lessons": total,
            "submissions": sum(item.attempts for item in progress_rows),
        },
        "courses": course_items,
        "recommendation": recommendation,
        "activity": activity,
    }


@router.get("/lessons/{lesson_id}")
def get_lesson(lesson_id: int, db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Урок не найден")

    progress = get_or_create_progress(db, lesson.id)
    db.commit()
    exercise = db.scalar(
        select(Exercise).where(Exercise.lesson_id == lesson.id, Exercise.is_active.is_(True))
    )
    topic = db.get(Topic, lesson.topic_id)
    course = db.get(Course, topic.course_id) if topic else None
    lessons = flatten_lessons(db, course.id) if course else []
    current_index = next((index for index, item in enumerate(lessons) if item.id == lesson.id), -1)

    def nav_item(item):
        return {"id": item.id, "title": item.title} if item else None

    return {
        "lesson": {
            "id": lesson.id,
            "slug": lesson.slug,
            "title": lesson.title,
            "summary": lesson.summary,
            "content": lesson.content,
            "estimated_minutes": lesson.estimated_minutes,
            "topic_title": topic.title if topic else "",
            "course_title": course.title if course else "",
        },
        "exercise": (
            {
                "id": exercise.id,
                "title": exercise.title,
                "instructions": exercise.instructions,
                "kind": exercise.kind,
                "level": exercise.level,
                "starter_code": exercise.starter_code,
            }
            if exercise
            else None
        ),
        "progress": {"status": progress.status, "attempts": progress.attempts},
        "navigation": {
            "previous": nav_item(lessons[current_index - 1]) if current_index > 0 else None,
            "next": nav_item(lessons[current_index + 1])
            if 0 <= current_index < len(lessons) - 1
            else None,
        },
    }


@router.post("/lessons/{lesson_id}/start")
def start_lesson(lesson_id: int, db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Урок не найден")
    progress = get_or_create_progress(db, lesson.id)
    db.commit()
    return {"status": progress.status}


@router.post("/exercises/{exercise_id}/submit")
def submit_exercise(
    exercise_id: int,
    body: SubmissionRequest,
    db: Session = Depends(get_db),
):
    exercise = db.get(Exercise, exercise_id)
    if exercise is None or not exercise.is_active:
        raise HTTPException(status_code=404, detail="Задание не найдено или отключено")
    if exercise.kind == "ai_challenge":
        raise HTTPException(
            status_code=501,
            detail="AI-Challenge сохранён, но LLM-проверка будет подключена на следующем этапе.",
        )

    try:
        response = httpx.post(
            SANDBOX_URL,
            json={"code": body.code, "timeout_seconds": exercise.timeout_seconds},
            timeout=15.0,
        )
        response.raise_for_status()
        execution = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(
            status_code=503,
            detail="Сервис безопасного запуска кода временно недоступен. Попробуйте позже.",
        ) from exc

    stdout = execution.get("stdout", "")
    stderr = execution.get("stderr", "")
    timed_out = bool(execution.get("timed_out"))
    exit_code = execution.get("exit_code")
    passed = (
        not timed_out
        and exit_code == 0
        and output_matches(stdout, exercise.expected_output)
    )

    progress = get_or_create_progress(db, exercise.lesson_id)
    progress.attempts += 1
    if passed:
        progress.status = "mastered"
        progress.completed_at = datetime.now(timezone.utc)

    db.add(
        Submission(
            user_id=DEMO_USER_ID,
            exercise_id=exercise.id,
            code=body.code,
            stdout=stdout,
            stderr=stderr,
            passed=passed,
        )
    )
    db.commit()

    if passed:
        feedback = "Отлично! Вывод совпал с ожидаемым результатом. Урок засчитан."
    elif timed_out:
        feedback = "Время выполнения истекло. Проверьте, нет ли бесконечного цикла."
    elif exit_code != 0:
        feedback = "Программа завершилась с ошибкой. Изучите сообщение об ошибке и попробуйте ещё раз."
    else:
        feedback = (
            "Ваш код работает, но для достижения идеального результата ожидался такой "
            "стиль/подход. Посмотрите эталонный вариант:"
        )

    result = {
        "passed": passed,
        "stdout": stdout,
        "stderr": stderr,
        "feedback": feedback,
        "timed_out": timed_out,
        "output_limited": bool(execution.get("output_limited")),
        "progress": {"status": progress.status, "attempts": progress.attempts},
    }
    if not passed:
        result["reference_code"] = exercise.reference_code
        result["expected_output"] = exercise.expected_output
    return result
