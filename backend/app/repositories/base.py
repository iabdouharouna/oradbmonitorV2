"""Base repository utilities for DuckDB cursor-based data access."""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from typing import Any

import duckdb


class BaseRepository:
    """Base class for repositories operating on a DuckDB cursor/connection.

    The provided handle should typically be a per-request or per-unit-of-work
    cursor created from the managed application connection.
    """

    def __init__(self, db: duckdb.DuckDBPyConnection) -> None:
        self._db = db

    @property
    def db(self) -> duckdb.DuckDBPyConnection:
        return self._db

    def execute(self, query: str, params: Sequence[Any] | dict[str, Any] | None = None) -> duckdb.DuckDBPyConnection:
        if params is None:
            return self._db.execute(query)
        return self._db.execute(query, params)

    def fetchone(self, query: str, params: Sequence[Any] | dict[str, Any] | None = None) -> tuple[Any, ...] | None:
        return self.execute(query, params).fetchone()

    def fetchall(self, query: str, params: Sequence[Any] | dict[str, Any] | None = None) -> list[tuple[Any, ...]]:
        return self.execute(query, params).fetchall()

    @staticmethod
    def row_to_dict(columns: Iterable[str], row: tuple[Any, ...] | None) -> dict[str, Any] | None:
        if row is None:
            return None
        return dict(zip(columns, row, strict=False))

    @staticmethod
    def rows_to_dicts(columns: Iterable[str], rows: Iterable[tuple[Any, ...]]) -> list[dict[str, Any]]:
        cols = list(columns)
        return [dict(zip(cols, row, strict=False)) for row in rows]
