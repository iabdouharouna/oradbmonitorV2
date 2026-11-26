"""Monitoring and MVP UI-aligned API contract schemas.

This module defines implementable DTOs/contracts for prioritized MVP screens:
- Supervision inventory cards/table (00_home_view, 00_home_view3)
- Target enrollment/test-connection flows (00_home_view2, on-demand checks)
- Alert history placeholders (01_home_view)
- Alert log on-demand analysis placeholders (02_home_view)

Oracle performance metrics collection and scheduler-driven automation are postponed;
status/freshness/score fields therefore include explicit placeholder semantics.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import Field

from app.schemas.common import BaseSchema, PaginationMeta


# --- Shared enums/literals (MVP, extensible) ---
EnvironmentLabel = Literal["dev", "test", "prod"]
SupervisionStatus = Literal["unknown", "ok", "warning", "error", "disabled", "not_configured"]
CollecteStatus = Literal["not_configured", "manual_only", "pending", "unknown"]
TestStatus = Literal["not_tested", "success", "failed"]
AlertStatus = Literal["active", "resolved", "acknowledged", "open"]
AlertSeverity = Literal["critical", "high", "medium", "low", "info", "unknown"]
SortOrder = Literal["asc", "desc"]


class SupervisionCounts(BaseSchema):
    """Aggregate counters displayed in supervision summary/toolbars."""

    total: int = Field(default=0, ge=0)
    supervised_auto: int = Field(default=0, ge=0, description="Placeholder in MVP (no scheduler).")
    supervised_manual: int = Field(default=0, ge=0)
    environments: dict[str, int] = Field(default_factory=dict, description="Counts by environment label.")


class TargetsPageMeta(PaginationMeta):
    """Pagination metadata extended with supervision counters."""

    counts: SupervisionCounts = Field(default_factory=SupervisionCounts)


class TargetBase(BaseSchema):
    """Base non-secret target fields used across inventory/enrollment contracts."""

    name: str = Field(min_length=1, description="Connection display name.")
    host: str = Field(min_length=1, description="Oracle host/IP address.")
    port: int = Field(default=1521, ge=1, le=65535, description="Oracle listener port.")
    service_name: str = Field(min_length=1, description="Oracle service name.")
    username: str = Field(min_length=1, description="Oracle username.")
    environment: str | None = Field(default=None, description="Environment label (dev/test/prod or custom).")
    as_sysdba: bool = Field(default=False, description="Connect with SYSDBA role (if supported by flow).")


class TargetCreateRequest(TargetBase):
    """Target enrollment request (popup). Password is sensitive input only."""

    password: str = Field(min_length=1, description="Oracle password (sensitive input, never returned).")
    description: str | None = Field(default=None, description="Optional target description.")
    keep_in_inventory: bool = Field(default=True, description="UI option placeholder; semantics TBD.")


class TargetUpdateRequest(BaseSchema):
    """Partial target update request (password optional for rotation/update)."""

    name: str | None = Field(default=None, min_length=1)
    host: str | None = Field(default=None, min_length=1)
    port: int | None = Field(default=None, ge=1, le=65535)
    service_name: str | None = Field(default=None, min_length=1)
    username: str | None = Field(default=None, min_length=1)
    environment: str | None = Field(default=None)
    as_sysdba: bool | None = Field(default=None)
    description: str | None = Field(default=None)
    password: str | None = Field(default=None, min_length=1, description="New password (sensitive input).")


class TargetSummary(TargetBase):
    """Inventory target summary without supervision placeholders (base contract)."""

    id: str = Field(description="Target identifier.")
    supervision_status: str | None = Field(default=None, description="Supervision status placeholder/derived.")
    last_checked_at: datetime | None = Field(default=None, description="Last check timestamp placeholder.")
    last_test_status: str | None = Field(default=None, description="Last connection test status.")
    last_tested_at: datetime | None = Field(default=None, description="Last connection test timestamp.")
    created_at: datetime | None = Field(default=None)
    updated_at: datetime | None = Field(default=None)


class TargetSummaryView(TargetSummary):
    """UI-aligned supervision row/card view model with placeholder freshness/score fields."""

    collecte_status: str = Field(default="not_configured", description="Collection state placeholder (MVP).")
    last_collected_at: datetime | None = Field(default=None, description="No auto-collection in MVP; usually null.")
    score: float | int | None = Field(default=None, description="Health score placeholder (metrics postponed).")
    score_label: str | None = Field(default="—", description="Display label when score unavailable.")
    status_source: str | None = Field(default="manual_or_test", description="Origin of displayed status/freshness.")
    freshness_note: str | None = Field(
        default="Métriques et collecte automatique reportées (MVP).",
        description="Optional explanatory note for UI/tooltips.",
    )
    last_test_error: str | None = Field(default=None, description="Sanitized last test error summary.")


class TargetsListResponse(BaseSchema):
    """Paginated targets response for supervision cards/table views."""

    data: list[TargetSummaryView] = Field(default_factory=list)
    meta: TargetsPageMeta = Field(default_factory=TargetsPageMeta)


class TargetConnectionTestRequest(BaseSchema):
    """Connection test request (saved target or transient enrollment form)."""

    target_id: str | None = Field(default=None, description="Saved target ID to test.")
    host: str | None = Field(default=None, description="Transient host/IP for pre-save test.")
    port: int | None = Field(default=None, ge=1, le=65535)
    service_name: str | None = Field(default=None)
    username: str | None = Field(default=None)
    password: str | None = Field(default=None, description="Sensitive transient password; never persisted by this DTO.")
    as_sysdba: bool = Field(default=False)


class TargetConnectionTestResult(BaseSchema):
    """On-demand Oracle connection test result (sanitized)."""

    target_id: str | None = Field(default=None)
    status: TestStatus = Field(description="Test outcome status.")
    tested_at: datetime | None = Field(default=None)
    latency_ms: int | None = Field(default=None, ge=0)
    message: str | None = Field(default=None, description="Sanitized user-facing summary.")
    details_code: str | None = Field(default=None, description="Optional non-sensitive internal/UI mapping code.")


# --- Alerts history (01_home_view) ---
class AlertEvent(BaseSchema):
    """Alert history record contract for MVP listing/detail."""

    id: str | None = Field(default=None, description="Alert identifier.")
    target_id: str | None = Field(default=None, description="Related target identifier.")
    target_name: str | None = Field(default=None, description="Related target/database name.")
    source: str | None = Field(default=None, description="Alert source (manual/supervision/alert_log/system).")
    category: str | None = Field(default=None, description="Alert category/domain.")
    severity: str | None = Field(default=None, description="Alert severity.")
    status: str | None = Field(default=None, description="Alert status (active/resolved/acknowledged/open).")
    title: str | None = Field(default=None, description="Short title/summary.")
    message: str | None = Field(default=None, description="Alert message/summary.")
    occurred_at: datetime | str | None = Field(default=None, description="Event timestamp.")
    triggered_at: datetime | str | None = Field(default=None, description="Trigger timestamp (alias/compat).")
    resolved_at: datetime | str | None = Field(default=None)
    acknowledged_at: datetime | str | None = Field(default=None)
    details: dict[str, Any] | None = Field(default=None, description="Structured non-secret details.")


class AlertEventDetail(AlertEvent):
    """Detailed alert view contract (MVP-compatible extension)."""

    created_at: datetime | str | None = Field(default=None)
    updated_at: datetime | str | None = Field(default=None)


class AlertsPageMeta(PaginationMeta):
    """Pagination/filter summary metadata for alert history."""

    counts_by_status: dict[str, int] = Field(default_factory=dict)


class AlertsListResponse(BaseSchema):
    """Paginated alerts history response."""

    data: list[AlertEvent] = Field(default_factory=list)
    meta: AlertsPageMeta = Field(default_factory=AlertsPageMeta)


# --- Alert log analysis (02_home_view) ---
class AlertLogAnalysisRequest(BaseSchema):
    """On-demand alert.log analysis request (JSON mode; multipart upload handled at endpoint layer)."""

    target_id: str | None = Field(default=None, description="Optional associated target identifier.")
    filename: str | None = Field(default=None, description="Original filename when applicable.")
    content: str | None = Field(default=None, description="Optional pasted alert.log content.")
    options: dict[str, Any] = Field(default_factory=dict, description="Parsing/analysis options placeholder.")


class AlertLogFinding(BaseSchema):
    """Extracted alert.log finding/event entry."""

    severity: str | None = Field(default=None)
    code: str | None = Field(default=None, description="e.g. ORA-* code when detected.")
    message: str | None = Field(default=None)
    line_number: int | None = Field(default=None, ge=1)
    timestamp: datetime | str | None = Field(default=None)
    raw_excerpt: str | None = Field(default=None, description="Optional bounded excerpt (sanitized as needed).")
    metadata: dict[str, Any] = Field(default_factory=dict)


class AlertLogAnalysisResult(BaseSchema):
    """On-demand alert.log analysis result contract."""

    analysis_id: str | None = Field(default=None, description="Persisted analysis identifier (if stored).")
    target_id: str | None = Field(default=None)
    status: str = Field(default="completed", description="Analysis status.")
    analyzed_at: datetime | str | None = Field(default=None)
    source_filename: str | None = Field(default=None)
    summary: str | None = Field(default=None, description="Human-readable analysis summary.")
    findings: list[AlertLogFinding | dict[str, Any]] = Field(default_factory=list)
    stats: dict[str, Any] = Field(default_factory=dict, description="Counts/aggregates (errors, warnings, etc.).")


# --- Backward-compatible/simple monitoring placeholder ---
class MonitoringStatus(BaseSchema):
    """Simple target monitoring status summary (legacy placeholder contract)."""

    target_id: str | None = Field(default=None, description="Target identifier.")
    state: str = Field(default="not_configured", description="Monitoring state placeholder.")
    message: str | None = Field(default=None, description="Optional status message.")
    collecte_status: str = Field(default="not_configured", description="Collection placeholder status.")
    supervision_status: str = Field(default="unknown", description="Supervision placeholder status.")
    last_checked_at: datetime | None = Field(default=None)
    last_collected_at: datetime | None = Field(default=None)


# --- Subtask 11: on-demand collection / latest-state API schemas (MVP-safe) ---
class MonitoringCollectRequest(BaseSchema):
    """Request payload for on-demand monitoring collection."""

    target_ids: list[str] | None = Field(default=None, description="Target IDs for batch collection (endpoint-dependent).")
    domains: list[str] | None = Field(
        default=None,
        description="Collector domains to execute (e.g. ['connectivity']). Defaults to all registered domains.",
    )
    timeout_seconds: int | None = Field(default=5, ge=1, le=60, description="Per-collection timeout budget hint.")


class MonitoringCollectionError(BaseSchema):
    """Sanitized collection error entry."""

    target_id: str | None = Field(default=None)
    domain: str | None = Field(default=None)
    code: str | None = Field(default=None)
    message: str | None = Field(default=None)


class MonitoringDomainResult(BaseSchema):
    """Per-domain collection result."""

    domain: str | None = Field(default=None)
    status: str | None = Field(default=None)
    collected_at: datetime | str | None = Field(default=None)
    duration_ms: int | None = Field(default=None, ge=0)
    summary: str | None = Field(default=None)
    snapshot_id: str | None = Field(default=None)
    payload: dict[str, Any] = Field(default_factory=dict)
    error: MonitoringCollectionError | dict[str, Any] | None = Field(default=None)


class MonitoringCollectResponse(BaseSchema):
    """On-demand collection response for a single target."""

    target_id: str = Field(description="Target identifier.")
    target_name: str | None = Field(default=None)
    status: str = Field(description="Overall collection status (success/partial/failed/not_found/not_configured).")
    collected_at: datetime | str | None = Field(default=None)
    domains: list[str] = Field(default_factory=list)
    results: list[MonitoringDomainResult | dict[str, Any]] = Field(default_factory=list)
    errors: list[MonitoringCollectionError | dict[str, Any]] = Field(default_factory=list)


class MonitoringSnapshotItem(BaseSchema):
    """Normalized monitoring snapshot item for API responses."""

    snapshot_id: str | None = Field(default=None)
    target_id: str | None = Field(default=None)
    domain: str | None = Field(default=None)
    status: str | None = Field(default=None)
    collected_at: datetime | str | None = Field(default=None)
    source: str | None = Field(default=None)
    summary: str | None = Field(default=None)
    payload: dict[str, Any] = Field(default_factory=dict)
    error: MonitoringCollectionError | dict[str, Any] | None = Field(default=None)
    created_at: datetime | str | None = Field(default=None)


class MonitoringSnapshotsResponse(BaseSchema):
    """List response for monitoring snapshots."""

    data: list[MonitoringSnapshotItem | dict[str, Any]] = Field(default_factory=list)
    meta: dict[str, Any] = Field(default_factory=dict)


class LatestTargetState(BaseSchema):
    """Derived latest supervision/monitoring state for a target (MVP placeholder-aware)."""

    target_id: str = Field(description="Target identifier.")
    target: dict[str, Any] | None = Field(default=None, description="Sanitized target summary fields.")
    supervision_status: str = Field(default="unknown")
    collecte_status: str = Field(default="not_configured")
    last_collected_at: datetime | str | None = Field(default=None)
    last_checked_at: datetime | str | None = Field(default=None)
    score: float | int | None = Field(default=None)
    score_label: str | None = Field(default="—")
    latest_snapshot: MonitoringSnapshotItem | dict[str, Any] | None = Field(default=None)
    latest_by_domain: dict[str, Any] | None = Field(default=None, description="Latest snapshot per collector domain (instance/capacity/sessions/waits/...).")
    overview: dict[str, Any] | None = Field(default=None, description="Deynao-shaped derived overview payload.")
    performance: dict[str, Any] | None = None
    reachable: bool | None = Field(default=None)
    status_source: str | None = Field(default="inventory")
    freshness_note: str | None = Field(default=None)


class LatestTargetStatesResponse(BaseSchema):
    """List response for latest target states."""

    data: list[LatestTargetState] = Field(default_factory=list)
