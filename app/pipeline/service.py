"""
The "apply and prepare" agent: given one job a user picked, plans and runs
the full sequence across every feature that needs to react to it — track the
application, analyze the skill gap, generate a tailored cover letter, mark
the application as applied, and build a personalized interview-prep plan —
by calling each feature's own service layer directly, in the right order,
using each step's output to inform the next.

This is deliberately the ONLY module that chains these features together;
none of them know about each other or about this pipeline.
"""
import json
from datetime import datetime

from sqlalchemy.orm import Session

from app.schemas.application import ApplicationCreate, ApplicationUpdate
from app.application_tracker.service import create_application, update_application
from app.skill_gap.service import analyze_skill_gap
from app.tailoring.service import tailor_application
from app.interview_agent.state import start_session
from app.pipeline.schemas import ApplyAndPrepareRequest


def apply_and_prepare(db: Session, user_id: int, payload: ApplyAndPrepareRequest) -> dict:
    # 1. Track the application, with its full job description attached so
    #    later steps (tailoring) can read it back without it being passed again.
    application = create_application(
        db,
        user_id,
        ApplicationCreate(
            job_title=payload.job_title,
            company=payload.company,
            job_url=payload.job_url,
            job_description=payload.job_description,
        ),
    )

    # 2. Skill-gap analysis against this specific job. Persists a
    #    SkillGapReport row, which also flows into this user's memory for
    #    step 5 below (build_plan reads memory fresh from the DB).
    report = analyze_skill_gap(db, user_id, payload.job_title, payload.job_description)

    # 3. Cover letter, grounded in the application's own stored description.
    application = tailor_application(db, user_id, application.id)

    # 4. Mark as applied now that materials exist.
    application = update_application(
        db,
        user_id,
        application.id,
        ApplicationUpdate(status="applied", applied_at=datetime.utcnow()),
    )

    # 5. Interview plan tailored to this job's actual requirements, not just
    #    a generic role name.
    session = start_session(
        db, user_id, payload.job_title, payload.interview_days, payload.job_description
    )

    return {
        "application_id": application.id,
        "status": application.status,
        "matched_skills": json.loads(report.matched_skills),
        "missing_skills": json.loads(report.missing_skills),
        "fit_summary": report.fit_summary,
        "cover_letter": application.cover_letter_text,
        "interview_session_id": session.id,
        "interview_plan": json.loads(session.plan_json),
    }
