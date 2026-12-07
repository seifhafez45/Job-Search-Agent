"""Unit tests for app/pipeline/service.py::apply_and_prepare.

This tests ONLY the orchestration (which step runs, in what order, with
what data flowing from one into the next) by mocking every step it calls.
Each individual step's own correctness (skill-gap prompting, cover-letter
drafting, interview planning) is that feature's own responsibility and is
tested separately where coverage exists."""
import json
from unittest.mock import MagicMock, patch

from app.pipeline import service as pipeline_service
from app.pipeline.schemas import ApplyAndPrepareRequest


def _make_request(**overrides):
    defaults = dict(
        job_title="Backend Engineer",
        company="Acme",
        job_description="Needs Python, FastAPI, SQL.",
        job_url="https://example.com/job/1",
        interview_days=3,
    )
    defaults.update(overrides)
    return ApplyAndPrepareRequest(**defaults)


def test_apply_and_prepare_runs_every_step_with_the_right_data(db_session):
    created_app = MagicMock(id=42, status="saved", cover_letter_text=None)
    tailored_app = MagicMock(id=42, status="saved", cover_letter_text="Dear Acme,...")
    applied_app = MagicMock(id=42, status="applied", cover_letter_text="Dear Acme,...")

    fake_report = MagicMock(
        matched_skills=json.dumps(["Python"]),
        missing_skills=json.dumps(["Docker"]),
        fit_summary="Good fit overall.",
    )
    fake_session = MagicMock(
        id=7,
        plan_json=json.dumps({"days": [{"day_number": 1, "topic": "Python", "focus_areas": ["basics"]}]}),
    )

    with patch.object(pipeline_service, "create_application", return_value=created_app) as mock_create, \
         patch.object(pipeline_service, "analyze_skill_gap", return_value=fake_report) as mock_skill_gap, \
         patch.object(pipeline_service, "tailor_application", return_value=tailored_app) as mock_tailor, \
         patch.object(pipeline_service, "update_application", return_value=applied_app) as mock_update, \
         patch.object(pipeline_service, "start_session", return_value=fake_session) as mock_start:

        result = pipeline_service.apply_and_prepare(
            db_session, user_id=1, payload=_make_request()
        )

    # 1. Application created with the job's full description attached.
    mock_create.assert_called_once()
    assert mock_create.call_args[0][0] is db_session
    assert mock_create.call_args[0][1] == 1
    create_payload = mock_create.call_args[0][2]
    assert create_payload.job_title == "Backend Engineer"
    assert create_payload.job_description == "Needs Python, FastAPI, SQL."

    # 2. Skill gap analyzed against this job specifically.
    mock_skill_gap.assert_called_once_with(
        db_session, 1, "Backend Engineer", "Needs Python, FastAPI, SQL."
    )

    # 3. Cover letter tailored for the application just created (no job_description
    #    re-passed — it reads it back from the application row itself).
    mock_tailor.assert_called_once_with(db_session, 1, 42)

    # 4. Marked as applied, with a timestamp set.
    mock_update.assert_called_once()
    assert mock_update.call_args[0][2] == 42
    update_payload = mock_update.call_args[0][3]
    assert update_payload.status == "applied"
    assert update_payload.applied_at is not None

    # 5. Interview plan started for this specific job's requirements.
    mock_start.assert_called_once_with(
        db_session, 1, "Backend Engineer", 3, "Needs Python, FastAPI, SQL."
    )

    # Response assembled from each step's output.
    assert result == {
        "application_id": 42,
        "status": "applied",
        "matched_skills": ["Python"],
        "missing_skills": ["Docker"],
        "fit_summary": "Good fit overall.",
        "cover_letter": "Dear Acme,...",
        "interview_session_id": 7,
        "interview_plan": {"days": [{"day_number": 1, "topic": "Python", "focus_areas": ["basics"]}]},
    }
