"""Unit tests for app/tailoring/service.py::tailor_application's own logic
(not cover_letter.py's draft/critique loop, which test_tailoring.py covers
separately). Focuses on the application-lookup bug fix: an unknown or
cross-user application_id must return None, not crash."""
from app.tailoring.service import tailor_application
from app.models.user import User
from app.models.application import Application


def _make_user_and_application(db_session, job_description="Needs Python."):
    user = User(email="tailor@example.com", hashed_password="x")
    db_session.add(user)
    db_session.commit()

    application = Application(
        user_id=user.id, job_title="Backend Engineer", company="Acme",
        job_description=job_description,
    )
    db_session.add(application)
    db_session.commit()
    db_session.refresh(application)
    return user, application


def test_tailor_application_returns_none_for_unknown_application_id(db_session):
    user, _ = _make_user_and_application(db_session)
    assert tailor_application(db_session, user.id, application_id=999999) is None


def test_tailor_application_returns_none_for_another_users_application(db_session):
    _, application = _make_user_and_application(db_session)
    other_user = User(email="other@example.com", hashed_password="x")
    db_session.add(other_user)
    db_session.commit()

    assert tailor_application(db_session, other_user.id, application.id) is None
