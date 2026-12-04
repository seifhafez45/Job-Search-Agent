"""Unit tests for app/skill_gap/: service.py orchestration with LLM client mocked, asserts DB row written."""
import json
from unittest.mock import patch

from app.skill_gap.service import analyze_skill_gap
from app.models.user import User


def _make_user(db_session, email="skillgap@example.com"):
    user = User(email=email, hashed_password="x")
    db_session.add(user)
    db_session.commit()
    return user


def test_analyze_skill_gap_persists_a_report(db_session):
    user = _make_user(db_session)
    fake_response = json.dumps({
        "matched_skills": ["Python", "FastAPI"],
        "missing_skills": ["Docker"],
        "fit_summary": "Strong backend fit, lacks containerization experience.",
    })

    with patch("app.skill_gap.service.complete", return_value=fake_response) as mock_complete:
        report = analyze_skill_gap(db_session, user.id, "Backend Engineer", "Needs Python, FastAPI, Docker.")

    assert report.id is not None
    assert report.user_id == user.id
    assert report.job_title == "Backend Engineer"
    assert json.loads(report.matched_skills) == ["Python", "FastAPI"]
    assert json.loads(report.missing_skills) == ["Docker"]
    assert report.fit_summary == "Strong backend fit, lacks containerization experience."

    # Confirms the fix: structured output is requested, not just asked for in the prompt.
    assert mock_complete.call_args.kwargs["response_format"]["type"] == "json_schema"


def test_analyze_skill_gap_raises_cleanly_on_malformed_llm_output(db_session):
    """Before the fix, a truncated/invalid LLM response crashed with an
    unhandled json.decoder.JSONDecodeError deep in the request. It should
    still raise (there's nothing sane to persist), but as a clear,
    recognizable validation error rather than a confusing low-level one."""
    import pytest
    from pydantic import ValidationError

    user = _make_user(db_session)

    with patch("app.skill_gap.service.complete", return_value='{"matched_skills": ["Python"'):
        with pytest.raises(ValidationError):
            analyze_skill_gap(db_session, user.id, "Backend Engineer", "Needs Python.")
