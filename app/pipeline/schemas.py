"""Pydantic shapes for the apply-and-prepare pipeline's API surface."""
from typing import Optional
from pydantic import BaseModel


class ApplyAndPrepareRequest(BaseModel):
    job_title: str
    company: str
    job_description: str
    job_url: Optional[str] = None
    interview_days: int = 5


class ApplyAndPrepareResponse(BaseModel):
    application_id: int
    status: str
    matched_skills: list[str]
    missing_skills: list[str]
    fit_summary: str
    cover_letter: str
    interview_session_id: int
    interview_plan: dict
