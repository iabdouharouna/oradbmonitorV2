"""Capacity/tablespace collector (read-only)."""

from __future__ import annotations

import time

from app.services.oracle.collectors._sql import fetch_all, open_connection, safe_error
from app.services.oracle.collectors.base import CollectorContext, CollectorResult, OracleCollector
from app.services.oracle.connection_service import OracleConnectionService


class CapacityCollector(OracleCollector):
    domain = "capacity"  # type: ignore[assignment]

    def __init__(self, connection_service: OracleConnectionService | None = None) -> None:
        self._connection_service = connection_service or OracleConnectionService()

    def collect(self, context: CollectorContext) -> CollectorResult:
        started = time.perf_counter()
        collected_at = self.now()
        if not context.password:
            return CollectorResult(
                domain="capacity",
                status="failed",
                collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Mot de passe cible indisponible pour la collecte.",
                payload={},
                error_code="missing_password",
                error_message="Aucun mot de passe disponible pour exécuter la collecte.",
            )
        conn = None
        try:
            conn = open_connection(context, self._connection_service)
            data_rows = fetch_all(
                conn,
                """
                SELECT df.tablespace_name,
                       ROUND(SUM(df.bytes) / 1024 / 1024, 2) AS size_mb,
                       ROUND((SUM(df.bytes) - NVL(fs.free_bytes, 0)) / 1024 / 1024, 2) AS used_mb,
                       ROUND(NVL(fs.free_bytes, 0) / 1024 / 1024, 2) AS free_mb,
                       ROUND(((SUM(df.bytes) - NVL(fs.free_bytes, 0)) / NULLIF(SUM(df.bytes), 0)) * 100, 2) AS used_pct,
                       MAX(df.autoextensible) AS autoextensible,
                       ROUND(SUM(CASE WHEN df.autoextensible = 'YES'
                                       THEN GREATEST(NVL(df.maxbytes, 0) - df.bytes, 0)
                                       ELSE 0 END) / 1024 / 1024, 2) AS space_remaining_mb,
                       MAX(CASE WHEN df.autoextensible = 'YES' AND df.bytes < df.maxbytes
                                THEN 1 ELSE 0 END) AS can_grow_flag
                FROM dba_data_files df
                LEFT JOIN (
                    SELECT tablespace_name, SUM(bytes) AS free_bytes
                    FROM dba_free_space
                    GROUP BY tablespace_name
                ) fs ON df.tablespace_name = fs.tablespace_name
                GROUP BY df.tablespace_name, fs.free_bytes
                """,
                max_rows=200,
            )

            tablespaces = []
            for r in data_rows:
                tablespaces.append({
                    "name": r.get("tablespace_name"),
                    "size_mb": float(r.get("size_mb") or 0),
                    "used_mb": float(r.get("used_mb") or 0),
                    "free_mb": float(r.get("free_mb") or 0),
                    "used_pct": float(r.get("used_pct") or 0),
                    "autoextensible": r.get("autoextensible"),
                    # Deynao zJ classifier inputs: MAXSIZE margin and growth ability.
                    "space_remaining_mb": float(r.get("space_remaining_mb") or 0),
                    "can_grow": bool(r.get("can_grow_flag")),
                })

            # TEMP tablespaces: prefer dba_temp_free_space (bytes) + autoextensible from dba_temp_files.
            try:
                temp_rows = fetch_all(
                    conn,
                    """
                    SELECT tf.tablespace_name,
                           ROUND(MAX(tfs.tablespace_size) / 1024 / 1024, 2) AS size_mb,
                           ROUND((MAX(tfs.tablespace_size) - MAX(NVL(tfs.free_space, 0))) / 1024 / 1024, 2) AS used_mb,
                           ROUND(MAX(NVL(tfs.free_space, 0)) / 1024 / 1024, 2) AS free_mb,
                           ROUND(((MAX(tfs.tablespace_size) - MAX(NVL(tfs.free_space, 0))) / NULLIF(MAX(tfs.tablespace_size), 0)) * 100, 2) AS used_pct,
                           MAX(tf.autoextensible) AS autoextensible
                    FROM dba_temp_files tf
                    LEFT JOIN dba_temp_free_space tfs ON tf.tablespace_name = tfs.tablespace_name
                    GROUP BY tf.tablespace_name
                    """,
                    max_rows=50,
                )
                for r in temp_rows:
                    tablespaces.append({
                        "name": r.get("tablespace_name"),
                        "size_mb": float(r.get("size_mb") or 0),
                        "used_mb": float(r.get("used_mb") or 0),
                        "free_mb": float(r.get("free_mb") or 0),
                        "used_pct": float(r.get("used_pct") or 0),
                        "autoextensible": r.get("autoextensible"),
                        # TEMP is never classified by the zJ rules (Deynao).
                        "space_remaining_mb": None,
                        "can_grow": None,
                    })
            except Exception:
                # Fallback: basic temp files size only (usage unknown)
                try:
                    temp_rows = fetch_all(
                        conn,
                        """
                        SELECT tablespace_name,
                               ROUND(SUM(bytes)/1024/1024,2) AS size_mb,
                               MAX(autoextensible) AS autoextensible
                        FROM dba_temp_files
                        GROUP BY tablespace_name
                        """,
                        max_rows=50,
                    )
                    for r in temp_rows:
                        tablespaces.append({
                            "name": r.get("tablespace_name"),
                            "size_mb": float(r.get("size_mb") or 0),
                            "used_mb": 0.0,
                            "free_mb": float(r.get("size_mb") or 0),
                            "used_pct": 0.0,
                            "autoextensible": r.get("autoextensible"),
                            "space_remaining_mb": None,
                            "can_grow": None,
                        })
                except Exception:
                    pass

            tablespaces.sort(key=lambda t: float(t.get("used_pct") or 0), reverse=True)
            total_size = sum(t["size_mb"] for t in tablespaces)
            total_used = sum(t["used_mb"] for t in tablespaces)
            summary = {
                "tablespace_count": len(tablespaces),
                "total_size_mb": round(total_size, 2),
                "total_used_mb": round(total_used, 2),
                "total_free_mb": round(max(total_size - total_used, 0), 2),
                "total_used_pct": round((total_used / total_size * 100), 2) if total_size else 0.0,
            }
            return CollectorResult(
                domain="capacity",
                status="success",
                collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Capacité tablespaces collectée.",
                payload={"summary": summary, "tablespaces": tablespaces},
            )
        except Exception as exc:
            code, msg = safe_error(exc)
            return CollectorResult(
                domain="capacity",
                status="failed",
                collected_at=collected_at,
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary="Échec collecte capacité.",
                payload={},
                error_code=code,
                error_message=msg,
            )
        finally:
            try:
                if conn is not None:
                    conn.close()
            except Exception:
                pass
