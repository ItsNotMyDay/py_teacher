from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.config import MAX_CODE_LENGTH


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SubmissionRequest(StrictModel):
    code: str = Field(max_length=MAX_CODE_LENGTH)


class ExecutionRequest(StrictModel):
    code: str = Field(max_length=MAX_CODE_LENGTH)
    timeout_seconds: int = Field(default=5, ge=1, le=10)


class LoginRequest(StrictModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=256)


class CourseInput(StrictModel):
    slug: str = Field(min_length=2, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=2, max_length=180)
    description: str = Field(default="", max_length=20_000)
    level: Literal["Intern", "Junior", "Middle", "Senior", "Midl"] = "Intern"


class TopicInput(StrictModel):
    title: str = Field(min_length=2, max_length=180)
    description: str = Field(default="", max_length=10_000)
    position: int = Field(default=0, ge=0, le=100_000)
    parent_id: int | None = None


class LessonInput(StrictModel):
    slug: str = Field(min_length=2, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=2, max_length=180)
    summary: str = Field(default="", max_length=300)
    content: str = Field(default="", max_length=100_000)
    estimated_minutes: int = Field(default=15, ge=1, le=600)
    position: int = Field(default=0, ge=0, le=100_000)


class ExerciseInput(StrictModel):
    title: str = Field(min_length=2, max_length=180)
    instructions: str = Field(min_length=1, max_length=20_000)
    kind: Literal["preset", "ai_challenge"] = "preset"
    task_type: Literal["code", "debug", "pytest"] = "code"
    level: Literal["Intern", "Junior", "Middle", "Senior", "Midl"] = "Intern"
    starter_code: str = Field(default="", max_length=20_000)
    reference_code: str = Field(default="", max_length=20_000)
    expected_output: str = Field(default="", max_length=20_000)
    timeout_seconds: int = Field(default=5, ge=1, le=10)
    ai_system_prompt: str | None = Field(default=None, max_length=20_000)
    is_active: bool = True
