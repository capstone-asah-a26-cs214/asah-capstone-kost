"""POST /predict-price endpoint for kost-ml (docs/api-contract.md 4.5, price-prediction Phase 2)."""

from __future__ import annotations

import anyio
from fastapi import APIRouter, Request

from app.errors import error_response
from app.log import get_logger
from app.responses import ContractJSONResponse
from app.schemas.error import ErrorBody
from app.schemas.predict_price import PredictPriceRequest, PredictPriceResponse
from app.services.price_predictor import (
    DEFAULT_PREDICT_PRICE_TIMEOUT_SECONDS,
    PriceFeatureValidationError,
    PricePredictionInput,
    PricePredictor,
    PricePredictorTimeoutError,
    PricePredictorUnavailableError,
)

PRICE_PREDICTOR_UNAVAILABLE_MESSAGE = (
    "Model perkiraan harga belum siap dipakai. Coba lagi beberapa saat lagi."
)
PRICE_PREDICTOR_TIMEOUT_MESSAGE = (
    "Model perkiraan harga tidak menjawab dalam batas waktu. Coba lagi beberapa saat lagi."
)
PRICE_PREDICTOR_VALIDATION_MESSAGE = "Isi permintaan perkiraan harga tidak memenuhi aturan."

router = APIRouter()


@router.post(
    "/predict-price",
    operation_id="predict_price",
    summary="Predict monthly market price range",
    response_class=ContractJSONResponse,
    responses={
        200: {"model": PredictPriceResponse, "description": "Perkiraan kisaran harga pasar kamar kost."},
        400: {"model": ErrorBody, "description": "Body bukan JSON yang sah atau kosong (BAD_REQUEST)."},
        422: {"model": ErrorBody, "description": "Isi permintaan tidak memenuhi aturan validasi (VALIDATION_ERROR)."},
        503: {"model": ErrorBody, "description": "Model perkiraan harga belum siap dipakai (SERVICE_UNAVAILABLE)."},
        504: {"model": ErrorBody, "description": "Model perkiraan harga melewati batas waktu (UPSTREAM_TIMEOUT)."},
    },
)
async def predict_price(body: PredictPriceRequest, request: Request) -> ContractJSONResponse:
    predictor: PricePredictor = request.app.state.price_predictor
    timeout_seconds: float = getattr(
        request.app.state,
        "predict_price_timeout_seconds",
        DEFAULT_PREDICT_PRICE_TIMEOUT_SECONDS,
    )
    features = PricePredictionInput(
        size_m2=body.size_m2,
        gender=body.gender,
        electricity_included=body.electricity_included,
        latitude=body.latitude,
        longitude=body.longitude,
        nearest_campus=body.nearest_campus,
        dist_nearest_campus_km=body.dist_nearest_campus_km,
        facilities=body.facilities,
        subdistrict=body.subdistrict,
        facility_total=body.facility_total,
    )

    try:
        with anyio.fail_after(timeout_seconds):
            result = await anyio.to_thread.run_sync(
                predictor.predict,
                features,
                abandon_on_cancel=True,
            )
    except PriceFeatureValidationError as exc:
        get_logger().warning("Predict-price rejected (VALIDATION_ERROR).")
        return error_response(
            422,
            "VALIDATION_ERROR",
            PRICE_PREDICTOR_VALIDATION_MESSAGE,
            details=[{"field": exc.field, "message": exc.message}],
        )
    except PricePredictorUnavailableError:
        get_logger().warning("Predict-price rejected (SERVICE_UNAVAILABLE).")
        return error_response(503, "SERVICE_UNAVAILABLE", PRICE_PREDICTOR_UNAVAILABLE_MESSAGE)
    except (TimeoutError, PricePredictorTimeoutError):
        get_logger().warning("Predict-price failed (UPSTREAM_TIMEOUT).")
        return error_response(504, "UPSTREAM_TIMEOUT", PRICE_PREDICTOR_TIMEOUT_MESSAGE)

    payload = {
        "predicted_price": result.predicted_price,
        "lower_bound": result.lower_bound,
        "upper_bound": result.upper_bound,
        "cv_mape_pct": result.cv_mape_pct,
        "model_version": result.model_version,
        "resolved_subdistrict": result.resolved_subdistrict,
        "assumed_absent_features": list(result.assumed_absent_features),
    }
    return ContractJSONResponse(payload, headers={"Cache-Control": "no-store"})
