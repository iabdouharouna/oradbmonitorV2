"""MVP monitoring service: on-demand collection and latest-state retrieval.

MVP constraints:
- Oracle performance metric collection and scheduler-driven automation are postponed.
- This service provides extensible, on-demand/manual-safe collection (e.g. connectivity
  domain placeholder) with snapshot persistence, per-target/domain isolation, and
  sanitized error handling. No plaintext secrets are logged or persisted.
"""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone
from typing import Any

from app.db.duckdb import DatabaseManager, transaction
from app.repositories.monitoring_repository import MonitoringRepository
from app.repositories.targets_repository import TargetsRepository
from app.services.monitoring.parity import build_overview_state, build_performance_state
from app.services.oracle.collectors.base import CollectorContext
from app.services.oracle.collectors.registry import CollectorRegistry, default_collector_registry
from app.services.security.fernet_crypto import CredentialEncryptionError, FernetCryptoService

logger = logging.getLogger(__name__)


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _json_dumps_safe(data: Any) -> str:
    return json.dumps(data, ensure_ascii=False, default=str)


class MonitoringService:
    """Coordinates collector execution, snapshot persistence, and read models."""

    def __init__(
        self,
        db_manager: DatabaseManager,
        *,
        crypto_service: FernetCryptoService | None = None,
        collector_registry: CollectorRegistry | None = None,
    ) -> None:
        self._db_manager = db_manager
        self._crypto = crypto_service or FernetCryptoService()
        self._registry = collector_registry or default_collector_registry()

    @property
    def registry(self) -> CollectorRegistry:
        return self._registry

    def _get_target_for_collection(self, target_id: str) -> dict[str, Any] | None:
        with self._db_manager.cursor() as cursor:
            repo = TargetsRepository(cursor, crypto_service=self._crypto)
            record = repo.get_by_id(target_id)
            if not record:
                return None
            # Decrypt just-in-time for point-of-use execution context.
            password = None
            decrypt_error = None
            try:
                password = self._crypto.decrypt_optional_to_text(record.get("oracle_password_ciphertext"))
            except CredentialEncryptionError:
                decrypt_error = "credential_decrypt_failed"
            record["_collection_password"] = password
            record["_collection_decrypt_error"] = decrypt_error
            return record

    def _build_context(self, target: dict[str, Any], *, timeout_seconds: int = 5) -> CollectorContext:
        return CollectorContext(
            target_id=str(target.get("id")),
            host=str(target.get("host_ip") or ""),
            port=int(target.get("port") or 1521),
            service_name=str(target.get("service_name") or ""),
            username=str(target.get("oracle_username") or ""),
            password=target.get("_collection_password"),
            as_sysdba=False,
            timeout_seconds=timeout_seconds,
            metadata={"target_name": target.get("name"), "environment": target.get("environment")},
        )

    def _persist_snapshot(
        self,
        *,
        target_id: str,
        domain: str,
        status: str,
        collected_at: datetime,
        payload: dict[str, Any],
        source: str = "on_demand",
        notes: str | None = None,
    ) -> dict[str, Any] | None:
        snapshot = {
            "id": str(uuid.uuid4()),
            "target_id": target_id,
            "source": source,
            "status": status,
            "collected_at": collected_at,
            "payload_json": _json_dumps_safe({"domain": domain, **payload}),
            "notes": notes,
            "created_at": _utc_now(),
        }
        with self._db_manager.cursor() as cursor:
            with transaction(cursor):
                repo = MonitoringRepository(cursor)
                return repo.create(snapshot)

    def collect_target(
        self,
        target_id: str,
        *,
        domains: list[str] | None = None,
        timeout_seconds: int = 5,
        source: str = "on_demand",
    ) -> dict[str, Any]:
        """Run requested collectors for one target with per-domain isolation."""
        target = self._get_target_for_collection(target_id)
        if not target:
            return {
                "target_id": target_id,
                "status": "not_found",
                "collected_at": _utc_now().isoformat(),
                "results": [],
                "errors": [{"code": "target_not_found", "message": "Cible introuvable."}],
            }

        collectors = self._registry.resolve(domains)
        if not collectors:
            snap = self._persist_snapshot(
                target_id=target_id,
                domain=(domains[0] if domains else "unknown"),
                status="not_configured",
                collected_at=_utc_now(),
                payload={
                    "summary": "Aucun collecteur disponible pour le domaine demandé.",
                    "requested_domains": domains or [],
                },
                source=source,
                notes="No collector resolved",
            )
            return {
                "target_id": target_id,
                "status": "not_configured",
                "collected_at": _utc_now().isoformat(),
                "results": [self._snapshot_to_result(snap)] if snap else [],
                "errors": [{"code": "collector_not_found", "message": "Collecteur indisponible."}],
            }

        context = self._build_context(target, timeout_seconds=timeout_seconds)
        results: list[dict[str, Any]] = []
        errors: list[dict[str, str]] = []
        overall = "success"

        for collector in collectors:
            domain_name = collector.domain.value if hasattr(collector.domain, "value") else str(collector.domain)
            try:
                result = collector.collect(context)
                payload = result.to_snapshot_payload()
                snap = self._persist_snapshot(
                    target_id=target_id,
                    domain=result.domain,
                    status=result.status,
                    collected_at=result.collected_at,
                    payload=payload,
                    source=source,
                    notes=result.summary,
                )
                item = {
                    "domain": result.domain,
                    "status": result.status,
                    "collected_at": result.collected_at.isoformat(),
                    "duration_ms": result.duration_ms,
                    "summary": result.summary,
                    "snapshot_id": snap.get("id") if snap else None,
                    "payload": result.payload,
                    "error": (
                        {"code": result.error_code, "message": result.error_message}
                        if result.error_code or result.error_message
                        else None
                    ),
                }
                results.append(item)
                if result.status in ("failed", "partial"):
                    overall = "partial" if overall == "success" else overall
                    if result.error_code or result.error_message:
                        errors.append({
                            "code": result.error_code or "collection_failed",
                            "message": result.error_message or "Échec de collecte.",
                            "domain": result.domain,
                        })
            except Exception:
                logger.exception("Collector execution failed (target_id=%s, domain=%s)", target_id, domain_name)
                failure_payload = {
                    "domain": domain_name,
                    "status": "failed",
                    "collected_at": _utc_now().isoformat(),
                    "summary": "Erreur lors de l'exécution du collecteur.",
                    "payload": {},
                    "error": {"code": "collector_execution_failed", "message": "Erreur lors de l'exécution du collecteur."},
                }
                snap = self._persist_snapshot(
                    target_id=target_id,
                    domain=domain_name,
                    status="failed",
                    collected_at=_utc_now(),
                    payload=failure_payload,
                    source=source,
                    notes="Collector execution failure",
                )
                results.append({
                    "domain": domain_name,
                    "status": "failed",
                    "collected_at": failure_payload["collected_at"],
                    "duration_ms": None,
                    "summary": failure_payload["summary"],
                    "snapshot_id": snap.get("id") if snap else None,
                    "payload": {},
                    "error": failure_payload["error"],
                })
                errors.append({"code": "collector_execution_failed", "message": "Erreur lors de l'exécution du collecteur.", "domain": domain_name})
                overall = "partial" if overall == "success" else overall

        if results and all(r.get("status") == "failed" for r in results):
            overall = "failed"

        return {
            "target_id": target_id,
            "target_name": target.get("name"),
            "status": overall,
            "collected_at": _utc_now().isoformat(),
            "domains": [c.domain.value if hasattr(c.domain, "value") else str(c.domain) for c in collectors],
            "results": results,
            "errors": errors,
        }

    def collect_many(
        self,
        target_ids: list[str] | None = None,
        *,
        domains: list[str] | None = None,
        timeout_seconds: int = 5,
        source: str = "on_demand",
    ) -> dict[str, Any]:
        """Collect for multiple targets with per-target isolation."""
        if target_ids is None:
            with self._db_manager.cursor() as cursor:
                repo = TargetsRepository(cursor, crypto_service=self._crypto)
                targets = repo.list_all()
            target_ids = [str(t["id"]) for t in targets if t.get("id")]

        items: list[dict[str, Any]] = []
        errors: list[dict[str, Any]] = []
        for target_id in target_ids:
            try:
                item = self.collect_target(target_id, domains=domains, timeout_seconds=timeout_seconds, source=source)
                items.append(item)
                if item.get("status") in ("failed", "partial", "not_found", "not_configured"):
                    for err in item.get("errors", []) or []:
                        errors.append({"target_id": target_id, **err})
            except Exception:
                logger.exception("Target collection failed unexpectedly (target_id=%s)", target_id)
                items.append({
                    "target_id": target_id,
                    "status": "failed",
                    "collected_at": _utc_now().isoformat(),
                    "results": [],
                    "errors": [{"code": "target_collection_failed", "message": "Échec de collecte pour la cible."}],
                })
                errors.append({"target_id": target_id, "code": "target_collection_failed", "message": "Échec de collecte pour la cible."})

        success_count = sum(1 for i in items if i.get("status") == "success")
        failed_count = sum(1 for i in items if i.get("status") in ("failed", "not_found"))
        partial_count = sum(1 for i in items if i.get("status") in ("partial", "not_configured"))
        overall = "success" if items and failed_count == 0 and partial_count == 0 else ("failed" if items and success_count == 0 else "partial")
        if not items:
            overall = "empty"

        return {
            "status": overall,
            "collected_at": _utc_now().isoformat(),
            "summary": {"total": len(items), "success": success_count, "partial": partial_count, "failed": failed_count},
            "items": items,
            "errors": errors,
        }

    @staticmethod
    def _snapshot_to_result(snapshot: dict[str, Any] | None) -> dict[str, Any] | None:
        if snapshot is None:
            return None
        payload_json = snapshot.get("payload_json")
        payload: dict[str, Any] = {}
        if isinstance(payload_json, str) and payload_json.strip():
            try:
                parsed = json.loads(payload_json)
                if isinstance(parsed, dict):
                    payload = parsed
            except Exception:
                payload = {"raw": payload_json}
        elif isinstance(payload_json, dict):
            payload = payload_json
        return {
            "snapshot_id": snapshot.get("id"),
            "target_id": snapshot.get("target_id"),
            "domain": payload.get("domain"),
            "status": snapshot.get("status") or payload.get("status"),
            "collected_at": snapshot.get("collected_at") or payload.get("collected_at"),
            "source": snapshot.get("source"),
            "summary": payload.get("summary") or snapshot.get("notes"),
            "payload": payload.get("payload") if isinstance(payload.get("payload"), dict) else payload,
            "error": payload.get("error"),
            "created_at": snapshot.get("created_at"),
        }

    def get_latest_target_state(self, target_id: str) -> dict[str, Any] | None:
        with self._db_manager.cursor() as cursor:
            target_repo = TargetsRepository(cursor, crypto_service=self._crypto)
            target = target_repo.get_by_id(target_id)
            if not target:
                return None
            mon_repo = MonitoringRepository(cursor)
            latest = mon_repo.get_latest_by_target(target_id)
        target_safe = TargetsRepository.sanitize_for_response(target) or {}
        target_safe["host"] = target_safe.get("host_ip")
        latest_state = self._snapshot_to_result(latest)
        payload = (latest_state or {}).get("payload") if isinstance(latest_state, dict) else None
        reachable = None
        if isinstance(payload, dict):
            reachable = payload.get("reachable")
            nested = payload.get("payload") if isinstance(payload.get("payload"), dict) else None
            if reachable is None and isinstance(nested, dict):
                reachable = nested.get("reachable")

        supervision_status = target_safe.get("status") or "unknown"
        if latest_state:
            if latest_state.get("status") == "success":
                supervision_status = "ok"
            elif latest_state.get("status") in ("failed", "partial"):
                supervision_status = "error" if latest_state.get("status") == "failed" else "warning"
        elif target_safe.get("last_test_status") == "success":
            supervision_status = "ok"
        elif target_safe.get("last_test_status") == "failed":
            supervision_status = "error"

        # Aggregate latest snapshot per domain for UI consumption.
        latest_by_domain: dict[str, Any] = {}
        with self._db_manager.cursor() as cursor:
            mon_repo = MonitoringRepository(cursor)
            for row in mon_repo.list_by_target(target_id, limit=100):
                st = self._snapshot_to_result(row)
                if not st:
                    continue
                dom = str(st.get("domain") or "")
                if dom and dom not in latest_by_domain:
                    latest_by_domain[dom] = st

        overview = build_overview_state(
            latest_by_domain,
            target_safe,
            now=_utc_now(),
        )
        performance = build_performance_state(latest_by_domain, now=_utc_now())
        global_health = overview.get("global_health") or {}
        return {
            "target_id": target_id,
            "target": target_safe,
            "supervision_status": supervision_status,
            "collecte_status": "manual_only" if latest_state else "not_configured",
            "last_collected_at": (latest_state or {}).get("collected_at"),
            "last_checked_at": target_safe.get("last_tested_at") or (latest_state or {}).get("collected_at"),
            "score": global_health.get("global_score"),
            "score_label": str(global_health.get("status") or "—"),
            "latest_snapshot": latest_state,
            "latest_by_domain": latest_by_domain,
            "overview": overview,
            "performance": performance,
            "reachable": reachable,
            "status_source": "on_demand_snapshot" if latest_state else ("connection_test" if target_safe.get("last_tested_at") else "inventory"),
            "freshness_note": "Collecte à la demande disponible. Métriques/scheduler automatique encore partiels selon domaines.",
        }

    def list_latest_states(self, target_ids: list[str] | None = None) -> list[dict[str, Any]]:
        if target_ids is None:
            with self._db_manager.cursor() as cursor:
                targets = TargetsRepository(cursor, crypto_service=self._crypto).list_all()
            target_ids = [str(t["id"]) for t in targets if t.get("id")]
        states = []
        for tid in target_ids:
            state = self.get_latest_target_state(tid)
            if state:
                states.append(state)
        return states

    def list_snapshots(
        self,
        *,
        target_id: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        # Simple MVP implementation using repository helpers and in-memory paging.
        limit = max(1, min(int(limit), 200))
        offset = max(0, int(offset))
        with self._db_manager.cursor() as cursor:
            repo = MonitoringRepository(cursor)
            if target_id:
                rows = repo.list_by_target(target_id, limit=limit + offset)
            else:
                rows = repo.list_recent(limit=limit + offset)
        sliced = rows[offset : offset + limit]
        return [self._snapshot_to_result(r) for r in sliced if r is not None]  # type: ignore[misc]
