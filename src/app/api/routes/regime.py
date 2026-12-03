"""Market Regime REST API Routes."""

from typing import Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel

from app.api.deps import RegimeServiceDep
from app.auth.dependencies import require_admin
from app.schemas.regime import CurrentRegimeResponse, RegimeHistoryResponse, RegimeTrainResponse

router = APIRouter(prefix="/regime", tags=["Market Regime"])


class TrainRegimeRequest(BaseModel):
    start_date: Optional[str] = None
    end_date: Optional[str] = None


@router.get("/current", response_model=CurrentRegimeResponse)
def get_current_regime(
    service: RegimeServiceDep,
):
    """Retrieve active macroeconomic market regime, confidence, and class probabilities."""
    return service.get_current_regime()


@router.get("/history", response_model=RegimeHistoryResponse)
def get_regime_history(
    service: RegimeServiceDep,
    start_date: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date (YYYY-MM-DD)"),
):
    """Retrieve historical market regime classification timeline and overall regime distribution."""
    return service.get_regime_history(start_date=start_date, end_date=end_date)


@router.post("/train", response_model=RegimeTrainResponse, dependencies=[Depends(require_admin)])
def train_regime_model(
    service: RegimeServiceDep,
    payload: Optional[TrainRegimeRequest] = None,
):
    """Trigger explicit training of the unsupervised regime classifier. Operator only (X-Admin-Key)."""
    start = payload.start_date if payload else None
    end = payload.end_date if payload else None
    return service.train_model(start_date=start, end_date=end)
