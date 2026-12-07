"""Pydantic shapes for the interview-prep agent's API surface."""
from typing import Optional
from pydantic import BaseModel


class StartPlanRequest(BaseModel):
    target_role: str
    days: int = 5
    job_description: Optional[str] = None  # when set, the plan targets this specific job, not just the role name


class AnswerSubmission(BaseModel):
    session_id: int
    day_number: int
    question: str
    user_answer: str


class ScoredFeedback(BaseModel):
    score: float
    feedback: str
    next_action: str  # "repeat_topic" | "advance" | "nudge_break"
