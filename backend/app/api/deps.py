"""FastAPI dependency providers.

Includes settings access and DuckDB persistence dependencies for route modules.
"""

from __future__ import annotations

from app.core.config import Settings, get_settings
from app.db.duckdb import DatabaseManager, get_database_manager, get_db_cursor

__all__ = [
    "DatabaseManager",
    "Settings",
    "get_database_manager",
    "get_db_cursor",
    "get_settings",
]
