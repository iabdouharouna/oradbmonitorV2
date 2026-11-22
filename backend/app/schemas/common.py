"""Common/shared API schema definitions."""

from __future__ import annotations

from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict, Field

T = TypeVar("T")


class BaseSchema(BaseModel):
    """Base schema with common Pydantic configuration for API models."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)


class MessageResponse(BaseSchema):
    """Generic message response."""

    message: str = Field(description="Human-readable status or informational message.")


class DataResponse(BaseSchema, Generic[T]):
    """Generic data envelope for successful responses."""

    data: T = Field(description="Response payload.")


class PaginationMeta(BaseSchema):
    """Pagination metadata placeholder for list endpoints."""

    total: int = Field(default=0, ge=0, description="Total number of items.")
    page: int = Field(default=1, ge=1, description="Current page number.")
    page_size: int = Field(default=20, ge=1, description="Items per page.")


class PaginatedResponse(BaseSchema, Generic[T]):
    """Generic paginated response envelope placeholder."""

    data: list[T] = Field(default_factory=list, description="Page items.")
    meta: PaginationMeta = Field(default_factory=PaginationMeta, description="Pagination metadata.")
