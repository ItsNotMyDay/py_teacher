from pydantic import BaseModel, Field
from app.config import MAX_CODE_LENGTH


class SubmissionRequest(BaseModel):
    code: str = Field(max_length=MAX_CODE_LENGTH)


class ExecutionRequest(BaseModel):
    code: str = Field(max_length=MAX_CODE_LENGTH)
    timeout_seconds: int = Field(default=5, ge=1, le=10)
