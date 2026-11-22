"""DuckDB embedded persistence foundation for oradbmon.

Design notes:
- Single-process embedded writer model with app-managed long-lived connection.
- Per-request/per-unit-of-work cursors created from the app connection.
- Idempotent bootstrap schema applied at startup with schema version tracking.
- Transaction helpers for safe CRUD/service orchestration.
- No plaintext secrets should be persisted or logged; encrypted fields are stored
  as ciphertext by application-layer services (e.g. Fernet).
"""

from __future__ import annotations

import logging
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

import duckdb
from fastapi import FastAPI, Request

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

SCHEMA_VERSION = "1"
_SCHEMA_FILENAME = "schema.sql"


def ensure_db_directory(database_path: str | Path) -> Path:
    """Ensure the parent directory for a DuckDB file path exists."""
    db_path = Path(database_path).expanduser()
    if db_path.parent and str(db_path.parent) not in ("", "."):
        db_path.parent.mkdir(parents=True, exist_ok=True)
    return db_path


def _read_schema_sql() -> str:
    schema_path = Path(__file__).with_name(_SCHEMA_FILENAME)
    return schema_path.read_text(encoding="utf-8")


def _split_sql_statements(sql_script: str) -> list[str]:
    """Split a simple SQL script on semicolons while ignoring comment-only lines.

    This is sufficient for the bootstrap schema file (no semicolons inside string
    literals). It avoids driver-specific multi-statement behavior.
    """
    statements: list[str] = []
    current: list[str] = []
    for raw_line in sql_script.splitlines():
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("--"):
            continue
        current.append(raw_line)
        if stripped.endswith(";"):
            statement = "\n".join(current).strip()
            if statement.endswith(";"):
                statement = statement[:-1].strip()
            if statement:
                statements.append(statement)
            current = []
    tail = "\n".join(current).strip()
    if tail:
        if tail.endswith(";"):
            tail = tail[:-1].strip()
        if tail:
            statements.append(tail)
    return statements


def connect_database(settings: Settings | None = None) -> duckdb.DuckDBPyConnection:
    """Create a DuckDB connection using configured database path."""
    resolved_settings = settings or get_settings()
    db_path = ensure_db_directory(resolved_settings.database_path)
    # DuckDB embedded file-backed connection (single writer process model).
    return duckdb.connect(str(db_path))


def initialize_database(connection: duckdb.DuckDBPyConnection) -> None:
    """Apply bootstrap schema and record schema metadata idempotently."""
    schema_sql = _read_schema_sql()
    statements = _split_sql_statements(schema_sql)
    for statement in statements:
        connection.execute(statement)

    # Track schema version for future migrations/bootstrap evolution.
    # Use explicit timestamp parameter for DuckDB version compatibility.
    now_utc = datetime.now(timezone.utc)
    connection.execute(
        """
        INSERT INTO app_meta (key, value, updated_at)
        VALUES ('schema_version', ?, ?)
        ON CONFLICT(key) DO UPDATE SET
            value = excluded.value,
            updated_at = excluded.updated_at
        """,
        [SCHEMA_VERSION, now_utc],
    )


@contextmanager
def cursor_scope(connection: duckdb.DuckDBPyConnection) -> Iterator[duckdb.DuckDBPyConnection]:
    """Yield a DuckDB cursor and ensure it is closed after use."""
    cursor = connection.cursor()
    try:
        yield cursor
    finally:
        cursor.close()


@contextmanager
def transaction(cursor: duckdb.DuckDBPyConnection) -> Iterator[duckdb.DuckDBPyConnection]:
    """Context manager for explicit transaction-safe operations on a cursor."""
    cursor.begin()
    try:
        yield cursor
        cursor.commit()
    except Exception:
        try:
            cursor.rollback()
        except Exception:
            logger.exception("Failed to rollback DuckDB transaction")
        raise


class DatabaseManager:
    """Application-level DuckDB lifecycle manager."""

    def __init__(self) -> None:
        self._connection: duckdb.DuckDBPyConnection | None = None
        self._lock = threading.RLock()

    @property
    def connection(self) -> duckdb.DuckDBPyConnection:
        if self._connection is None:
            raise RuntimeError("Database connection is not initialized")
        return self._connection

    @property
    def is_initialized(self) -> bool:
        return self._connection is not None

    def startup(self, settings: Settings | None = None) -> duckdb.DuckDBPyConnection:
        """Open DB connection and bootstrap schema once for app startup."""
        with self._lock:
            if self._connection is not None:
                return self._connection
            resolved_settings = settings or get_settings()
            db_path = ensure_db_directory(resolved_settings.database_path)
            logger.info("Initializing DuckDB persistence at path: %s", db_path)
            connection = connect_database(resolved_settings)
            try:
                initialize_database(connection)
            except Exception:
                connection.close()
                logger.exception("DuckDB initialization failed")
                raise
            self._connection = connection
            return connection

    def shutdown(self) -> None:
        """Close the managed DuckDB connection if initialized."""
        with self._lock:
            if self._connection is None:
                return
            try:
                self._connection.close()
            finally:
                self._connection = None

    @contextmanager
    def cursor(self) -> Iterator[duckdb.DuckDBPyConnection]:
        """Yield a cursor from the managed app connection."""
        with cursor_scope(self.connection) as cursor:
            yield cursor


# Module-level manager for simple app integration/lifecycle wiring.
db_manager = DatabaseManager()


def get_database_manager() -> DatabaseManager:
    """Return the shared database manager instance."""
    return db_manager


def get_db_cursor(request: Request) -> Iterator[duckdb.DuckDBPyConnection]:
    """FastAPI dependency yielding a per-request DuckDB cursor.

    Requires app startup to initialize and attach the database manager/connection.
    """
    manager: DatabaseManager | None = getattr(request.app.state, "db_manager", None)
    if manager is None or not manager.is_initialized:
        manager = get_database_manager()
    if not manager.is_initialized:
        raise RuntimeError("Database is not initialized")
    with manager.cursor() as cursor:
        yield cursor


def ping(cursor: duckdb.DuckDBPyConnection) -> bool:
    """Lightweight DB connectivity check for health/readiness checks."""
    row = cursor.execute("SELECT 1").fetchone()
    return bool(row and row[0] == 1)


def get_schema_version(cursor: duckdb.DuckDBPyConnection) -> str | None:
    """Return recorded schema version from app_meta, if present."""
    row = cursor.execute(
        "SELECT value FROM app_meta WHERE key = 'schema_version'"
    ).fetchone()
    return str(row[0]) if row and row[0] is not None else None
