"""Application error models and FastAPI exception handlers.

Provides a consistent JSON error envelope without leaking internal details or
secrets in API responses.
"""

from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException as StarletteHTTPException


class ErrorDetail(BaseModel):
    """Structured error detail item for validation/business errors."""

    field: str | None = Field(default=None, description="Field/path related to the error.")
    message: str = Field(description="Human-readable error message.")


class ErrorPayload(BaseModel):
    """Standard error payload envelope."""

    code: str = Field(description="Stable machine-readable error code.")
    message: str = Field(description="Safe human-readable error message.")
    details: list[ErrorDetail] | list[dict[str, Any]] | None = Field(
        default=None,
        description="Optional structured error details.",
    )


class ErrorResponse(BaseModel):
    """Top-level error response schema."""

    error: ErrorPayload


class AppError(Exception):
    """Base class for application-specific errors."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "APP_ERROR",
        status_code: int = 400,
        details: list[ErrorDetail] | list[dict[str, Any]] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.details = details


def _error_response(
    *,
    status_code: int,
    code: str,
    message: str,
    details: list[ErrorDetail] | list[dict[str, Any]] | None = None,
) -> JSONResponse:
    payload = ErrorResponse(error=ErrorPayload(code=code, message=message, details=details))
    return JSONResponse(status_code=status_code, content=payload.model_dump(exclude_none=True))


async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
    """Handle custom application errors."""
    return _error_response(
        status_code=exc.status_code,
        code=exc.code,
        message=exc.message,
        details=exc.details,
    )


async def http_exception_handler(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    """Handle Starlette/FastAPI HTTP exceptions with a consistent envelope."""
    status_code = exc.status_code
    code_map = {
        400: "BAD_REQUEST",
        401: "UNAUTHORIZED",
        403: "FORBIDDEN",
        404: "NOT_FOUND",
        405: "METHOD_NOT_ALLOWED",
        409: "CONFLICT",
        422: "UNPROCESSABLE_ENTITY",
    }
    code = code_map.get(status_code, "HTTP_ERROR")

    if status_code >= 500:
        # Avoid leaking internal/server details.
        message = "Internal server error"
    elif isinstance(exc.detail, str) and exc.detail:
        message = exc.detail
    else:
        message = "Request failed"

    return _error_response(status_code=status_code, code=code, message=message)


async def validation_exception_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    """Handle request validation errors with safe structured details."""
    details: list[dict[str, Any]] = []
    for error in exc.errors():
        loc = error.get("loc", [])
        # Drop top-level context tokens like "body"/"query" noise is kept minimal by joining path.
        field = ".".join(str(part) for part in loc) if loc else None
        details.append({"field": field, "message": str(error.get("msg", "Invalid value"))})

    return _error_response(
        status_code=422,
        code="VALIDATION_ERROR",
        message="Request validation failed",
        details=details,
    )


async def unhandled_exception_handler(_: Request, __: Exception) -> JSONResponse:
    """Handle unexpected exceptions without exposing internal information."""
    return _error_response(
        status_code=500,
        code="INTERNAL_SERVER_ERROR",
        message="Internal server error",
    )


def register_exception_handlers(app: FastAPI) -> None:
    """Register application-wide exception handlers."""
    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    app.add_exception_handler(Exception, unhandled_exception_handler)
