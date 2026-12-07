"""HTTP endpoint for the apply-and-prepare pipeline ONLY."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.common.dependencies import get_current_user
from app.pipeline.schemas import ApplyAndPrepareRequest, ApplyAndPrepareResponse
from app.pipeline.service import apply_and_prepare

router = APIRouter()


@router.post("/apply-and-prepare", response_model=ApplyAndPrepareResponse)
def apply_and_prepare_endpoint(
    payload: ApplyAndPrepareRequest,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    return apply_and_prepare(db, user.id, payload)
