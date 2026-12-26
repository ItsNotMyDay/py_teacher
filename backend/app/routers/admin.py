from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Course, Exercise, Lesson, LessonProgress, Submission, Topic, User
from app.schemas import CourseInput, ExerciseInput, LessonInput, TopicInput
from app.security import require_admin

router = APIRouter(
    prefix="/api/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)


def ensure_unique_slug(db: Session, model, slug: str, current_id: int | None = None) -> None:
    query = select(model.id).where(model.slug == slug)
    if current_id is not None:
        query = query.where(model.id != current_id)
    if db.scalar(query) is not None:
        raise HTTPException(status_code=409, detail="Такой slug уже используется")


def serialize_exercise(exercise: Exercise | None) -> dict | None:
    if exercise is None:
        return None
    return {
        "id": exercise.id,
        "title": exercise.title,
        "instructions": exercise.instructions,
        "kind": exercise.kind,
        "task_type": exercise.task_type,
        "level": exercise.level,
        "starter_code": exercise.starter_code,
        "reference_code": exercise.reference_code,
        "expected_output": exercise.expected_output,
        "timeout_seconds": exercise.timeout_seconds,
        "ai_system_prompt": exercise.ai_system_prompt,
        "is_active": exercise.is_active,
    }


def serialize_lesson(lesson: Lesson, db: Session) -> dict:
    exercise = db.scalar(select(Exercise).where(Exercise.lesson_id == lesson.id))
    return {
        "id": lesson.id,
        "topic_id": lesson.topic_id,
        "slug": lesson.slug,
        "title": lesson.title,
        "summary": lesson.summary,
        "content": lesson.content,
        "estimated_minutes": lesson.estimated_minutes,
        "position": lesson.position,
        "exercise": serialize_exercise(exercise),
    }


def course_content(db: Session, course: Course) -> dict:
    topics = db.scalars(
        select(Topic).where(Topic.course_id == course.id).order_by(Topic.position, Topic.id)
    ).all()
    lessons = db.scalars(
        select(Lesson)
        .join(Topic, Lesson.topic_id == Topic.id)
        .where(Topic.course_id == course.id)
        .order_by(Lesson.position, Lesson.id)
    ).all()
    lessons_by_topic: dict[int, list[Lesson]] = {}
    for lesson in lessons:
        lessons_by_topic.setdefault(lesson.topic_id, []).append(lesson)
    children_by_parent: dict[int | None, list[Topic]] = {}
    for topic in topics:
        children_by_parent.setdefault(topic.parent_id, []).append(topic)

    def topic_payload(topic: Topic) -> dict:
        return {
            "id": topic.id,
            "course_id": topic.course_id,
            "parent_id": topic.parent_id,
            "title": topic.title,
            "description": topic.description,
            "position": topic.position,
            "lessons": [
                serialize_lesson(lesson, db) for lesson in lessons_by_topic.get(topic.id, [])
            ],
            "children": [
                topic_payload(child) for child in children_by_parent.get(topic.id, [])
            ],
        }

    return {
        "id": course.id,
        "slug": course.slug,
        "title": course.title,
        "description": course.description,
        "level": course.level,
        "topics": [topic_payload(topic) for topic in children_by_parent.get(None, [])],
    }


@router.get("/overview")
def overview(db: Session = Depends(get_db)):
    users_count = db.scalar(select(func.count(User.id))) or 0
    courses_count = db.scalar(select(func.count(Course.id))) or 0
    topics_count = db.scalar(select(func.count(Topic.id))) or 0
    lessons_count = db.scalar(select(func.count(Lesson.id))) or 0
    submissions_count = db.scalar(select(func.count(Submission.id))) or 0
    passed_count = db.scalar(
        select(func.count(Submission.id)).where(Submission.passed.is_(True))
    ) or 0
    latest = db.execute(
        select(Submission, User, Exercise, Lesson)
        .join(User, Submission.user_id == User.id)
        .join(Exercise, Submission.exercise_id == Exercise.id)
        .join(Lesson, Exercise.lesson_id == Lesson.id)
        .order_by(Submission.created_at.desc(), Submission.id.desc())
        .limit(10)
    ).all()
    return {
        "stats": {
            "users": users_count,
            "courses": courses_count,
            "topics": topics_count,
            "lessons": lessons_count,
            "submissions": submissions_count,
            "passed_submissions": passed_count,
            "pass_rate": round(passed_count / submissions_count * 100) if submissions_count else 0,
        },
        "recent_submissions": [
            {
                "id": submission.id,
                "username": user.username,
                "lesson_title": lesson.title,
                "passed": submission.passed,
                "created_at": submission.created_at.isoformat() if submission.created_at else None,
            }
            for submission, user, _exercise, lesson in latest
        ],
    }


@router.get("/courses")
def list_courses(db: Session = Depends(get_db)):
    courses = db.scalars(select(Course).order_by(Course.id)).all()
    result = []
    for course in courses:
        result.append({
            "id": course.id,
            "slug": course.slug,
            "title": course.title,
            "description": course.description,
            "level": course.level,
            "topics_count": db.scalar(select(func.count(Topic.id)).where(Topic.course_id == course.id)) or 0,
            "lessons_count": db.scalar(
                select(func.count(Lesson.id))
                .join(Topic, Lesson.topic_id == Topic.id)
                .where(Topic.course_id == course.id)
            ) or 0,
        })
    return result


@router.post("/courses", status_code=status.HTTP_201_CREATED)
def create_course(body: CourseInput, db: Session = Depends(get_db)):
    ensure_unique_slug(db, Course, body.slug)
    course = Course(**body.model_dump())
    db.add(course)
    db.commit()
    db.refresh(course)
    return course_content(db, course)


@router.get("/courses/{course_id}")
def get_course(course_id: int, db: Session = Depends(get_db)):
    course = db.get(Course, course_id)
    if course is None:
        raise HTTPException(status_code=404, detail="Курс не найден")
    return course_content(db, course)


@router.put("/courses/{course_id}")
def update_course(course_id: int, body: CourseInput, db: Session = Depends(get_db)):
    course = db.get(Course, course_id)
    if course is None:
        raise HTTPException(status_code=404, detail="Курс не найден")
    ensure_unique_slug(db, Course, body.slug, course.id)
    for key, value in body.model_dump().items():
        setattr(course, key, value)
    db.commit()
    db.refresh(course)
    return course_content(db, course)


@router.delete("/courses/{course_id}")
def delete_course(course_id: int, db: Session = Depends(get_db)):
    course = db.get(Course, course_id)
    if course is None:
        raise HTTPException(status_code=404, detail="Курс не найден")
    db.delete(course)
    db.commit()
    return {"deleted": True}


@router.post("/courses/{course_id}/topics", status_code=status.HTTP_201_CREATED)
def create_topic(course_id: int, body: TopicInput, db: Session = Depends(get_db)):
    if db.get(Course, course_id) is None:
        raise HTTPException(status_code=404, detail="Курс не найден")
    if body.parent_id is not None:
        parent = db.get(Topic, body.parent_id)
        if parent is None or parent.course_id != course_id:
            raise HTTPException(status_code=400, detail="Родительская тема должна принадлежать этому курсу")
    topic = Topic(course_id=course_id, **body.model_dump())
    db.add(topic)
    db.commit()
    db.refresh(topic)
    return {"id": topic.id, "course_id": topic.course_id, "parent_id": topic.parent_id}


@router.put("/topics/{topic_id}")
def update_topic(topic_id: int, body: TopicInput, db: Session = Depends(get_db)):
    topic = db.get(Topic, topic_id)
    if topic is None:
        raise HTTPException(status_code=404, detail="Тема не найдена")
    if body.parent_id is not None:
        parent = db.get(Topic, body.parent_id)
        if parent is None or parent.course_id != topic.course_id:
            raise HTTPException(status_code=400, detail="Родительская тема должна принадлежать этому курсу")
        ancestor = parent
        while ancestor is not None:
            if ancestor.id == topic.id:
                raise HTTPException(status_code=400, detail="Нельзя сделать тему родителем самой себя или её предка")
            ancestor = ancestor.parent
    for key, value in body.model_dump().items():
        setattr(topic, key, value)
    db.commit()
    return {"id": topic.id, "course_id": topic.course_id, "parent_id": topic.parent_id}


@router.delete("/topics/{topic_id}")
def delete_topic(topic_id: int, db: Session = Depends(get_db)):
    topic = db.get(Topic, topic_id)
    if topic is None:
        raise HTTPException(status_code=404, detail="Тема не найдена")
    db.delete(topic)
    db.commit()
    return {"deleted": True}


@router.post("/topics/{topic_id}/lessons", status_code=status.HTTP_201_CREATED)
def create_lesson(topic_id: int, body: LessonInput, db: Session = Depends(get_db)):
    topic = db.get(Topic, topic_id)
    if topic is None:
        raise HTTPException(status_code=404, detail="Тема не найдена")
    ensure_unique_slug(db, Lesson, body.slug)
    lesson = Lesson(topic_id=topic_id, **body.model_dump())
    db.add(lesson)
    db.commit()
    db.refresh(lesson)
    return serialize_lesson(lesson, db)


@router.put("/lessons/{lesson_id}")
def update_lesson(lesson_id: int, body: LessonInput, db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Урок не найден")
    ensure_unique_slug(db, Lesson, body.slug, lesson.id)
    for key, value in body.model_dump().items():
        setattr(lesson, key, value)
    db.commit()
    db.refresh(lesson)
    return serialize_lesson(lesson, db)


@router.delete("/lessons/{lesson_id}")
def delete_lesson(lesson_id: int, db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Урок не найден")
    db.delete(lesson)
    db.commit()
    return {"deleted": True}


@router.post("/lessons/{lesson_id}/exercise", status_code=status.HTTP_201_CREATED)
def create_exercise(lesson_id: int, body: ExerciseInput, db: Session = Depends(get_db)):
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(status_code=404, detail="Урок не найден")
    if db.scalar(select(Exercise.id).where(Exercise.lesson_id == lesson_id)) is not None:
        raise HTTPException(status_code=409, detail="Урок уже содержит задание")
    if body.kind == "ai_challenge" and not body.ai_system_prompt:
        raise HTTPException(status_code=422, detail="Для AI-Challenge нужен System Prompt")
    exercise = Exercise(lesson_id=lesson_id, **body.model_dump())
    db.add(exercise)
    db.commit()
    db.refresh(exercise)
    return serialize_exercise(exercise)


@router.put("/exercises/{exercise_id}")
def update_exercise(exercise_id: int, body: ExerciseInput, db: Session = Depends(get_db)):
    exercise = db.get(Exercise, exercise_id)
    if exercise is None:
        raise HTTPException(status_code=404, detail="Задание не найдено")
    if body.kind == "ai_challenge" and not body.ai_system_prompt:
        raise HTTPException(status_code=422, detail="Для AI-Challenge нужен System Prompt")
    for key, value in body.model_dump().items():
        setattr(exercise, key, value)
    db.commit()
    db.refresh(exercise)
    return serialize_exercise(exercise)


@router.delete("/exercises/{exercise_id}")
def delete_exercise(exercise_id: int, db: Session = Depends(get_db)):
    exercise = db.get(Exercise, exercise_id)
    if exercise is None:
        raise HTTPException(status_code=404, detail="Задание не найдено")
    db.delete(exercise)
    db.commit()
    return {"deleted": True}
