"""Pydantic schema modules for API/domain contracts.

Submodules are organized by future domain areas to keep response/request models
modular and easy to extend.
"""

from app.schemas import alerts, auth, common, monitoring, scheduler, settings, targets

__all__ = [
    "alerts",
    "auth",
    "common",
    "monitoring",
    "scheduler",
    "settings",
    "targets",
]
