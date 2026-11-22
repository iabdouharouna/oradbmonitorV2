"""Database-oriented service helpers and transaction orchestration."""

from __future__ import annotations

from contextlib import contextmanager
from typing import Iterator

import duckdb

from app.db.duckdb import DatabaseManager, cursor_scope, get_schema_version, ping, transaction
from app.repositories.app_meta import AppMetaRepository


class DatabaseService:
    """Coordinates database-level operations using the app DatabaseManager."""

    def __init__(self, manager: DatabaseManager) -> None:
        self._manager = manager

    @property
    def manager(self) -> DatabaseManager:
        return self._manager

    @contextmanager
    def cursor(self) -> Iterator[duckdb.DuckDBPyConnection]:
        with self._manager.cursor() as cursor:
            yield cursor

    @contextmanager
    def unit_of_work(self) -> Iterator[duckdb.DuckDBPyConnection]:
        """Yield a cursor wrapped in an explicit transaction."""
        with self._manager.cursor() as cursor:
            with transaction(cursor):
                yield cursor

    def health_check(self) -> bool:
        with self.cursor() as cursor:
            return ping(cursor)

    def schema_version(self) -> str | None:
        with self.cursor() as cursor:
            return get_schema_version(cursor)

    def get_meta(self, key: str) -> str | None:
        with self.cursor() as cursor:
            return AppMetaRepository(cursor).get(key)

    def set_meta(self, key: str, value: str | None) -> None:
        with self.unit_of_work() as cursor:
            AppMetaRepository(cursor).set(key, value)
