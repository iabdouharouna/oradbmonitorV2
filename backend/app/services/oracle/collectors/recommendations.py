"""Recommendations collector (best-effort, read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class RecommendationsCollector(OracleCollector):
    domain = "recommendations"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter()
        collected_at = self.now()
        if not context.password:
            return CollectorResult(
                domain="recommendations", status="failed", collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Mot de passe cible indisponible pour la collecte.", payload={},
                error_code="missing_password", error_message="Aucun mot de passe disponible pour exécuter la collecte.",
            )

        conn = None
        warnings: list[dict[str, str]] = []
        findings: list[dict] = []
        try:
            conn = open_connection(context, self._connection_service)

            # DBA_ADVISOR findings are best-effort; privileges/views vary.
            try:
                findings = fetch_all(conn, """
                    SELECT task_name, execution_name, type, impact_type, message, more_info
                    FROM dba_advisor_findings
                    ORDER BY finding_id DESC
                """, max_rows=50)
            except Exception as exc:
                code, msg = safe_error(exc)
                warnings.append({"metric": "dba_advisor_findings", "code": code, "message": msg})

            try:
                recommendations = fetch_all(conn, """
                    SELECT task_name, execution_name, type, rank, benefit, benefit_type
                    FROM dba_advisor_recommendations
                    ORDER BY rank ASC
                """, max_rows=50)
            except Exception as exc:
                code, msg = safe_error(exc)
                warnings.append({"metric": "dba_advisor_recommendations", "code": code, "message": msg})

            payload = {
                "findings": findings,
                "recommendations": recommendations,
                "warnings": warnings,
                "note": "Données consultatives Oracle (ADVISOR). Disponibilité selon privilèges et configuration.",
            }
            if not findings and not recommendations and warnings:
                return CollectorResult(
                    domain="recommendations", status="failed", collected_at=collected_at,
                    duration_ms=int((time.perf_counter() - started) * 1000),
                    summary="Recommandations indisponibles (privilèges/vues ADVISOR).", payload=payload,
                    error_code=warnings[0]["code"], error_message=warnings[0]["message"],
                )
            status = "success" if not warnings else "partial"
            summary = "Recommandations collectées." if not warnings else "Recommandations collectées partiellement."
            return CollectorResult(
                domain="recommendations", status=status, collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary=summary, payload=payload,
            )
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(
                domain="recommendations", status="failed", collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Échec collecte recommandations.", payload={"warnings": warnings},
                error_code=code, error_message=msg,
            )
        finally:
            try:
                conn and conn.close()
            except Exception:
                pass
