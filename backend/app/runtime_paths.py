"""Runtime path helpers for development and packaged (PyInstaller) execution.

Provides deterministic resolution for bundled/read-only resources (frontend SPA
assets) and writable runtime locations without hardcoding secrets.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path


def is_frozen() -> bool:
    """Return True when running from a PyInstaller-frozen bundle."""
    return bool(getattr(sys, "frozen", False)) and hasattr(sys, "_MEIPASS")


def bundle_base_dir() -> Path:
    """Base directory for bundled/read-only resources.

    - Frozen: PyInstaller extraction/bundle dir (`sys._MEIPASS`)
    - Dev: repository root inferred from this module location
    """
    meipass = getattr(sys, "_MEIPASS", None)
    if meipass:
        return Path(meipass)
    # backend/app/runtime_paths.py -> repo root
    return Path(__file__).resolve().parents[2]


def executable_dir() -> Path:
    """Directory containing the launched executable (frozen) or repo root (dev)."""
    if is_frozen():
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parents[2]


def _dedupe_paths(paths: list[Path]) -> list[Path]:
    seen: set[str] = set()
    result: list[Path] = []
    for path in paths:
        try:
            key = str(path.expanduser())
        except Exception:
            continue
        if key in seen:
            continue
        seen.add(key)
        result.append(Path(key))
    return result


def candidate_frontend_dist_dirs() -> list[Path]:
    """Return ordered candidate directories that may contain SPA build output.

    Expected layout inside a candidate directory:
    - index.html
    - assets/ (Vite output)
    - optional root static files (favicon, manifest, etc.)
    """
    candidates: list[Path] = []

    # Explicit override for custom/package layouts.
    for env_name in ("ORADBMON_FRONTEND_DIST_DIR", "FRONTEND_DIST_DIR"):
        value = os.getenv(env_name)
        if value and value.strip():
            candidates.append(Path(value.strip()).expanduser())

    meipass = getattr(sys, "_MEIPASS", None)
    if meipass:
        bundle = Path(meipass)
        candidates.extend(
            [
                bundle / "frontend" / "dist",
                bundle / "app" / "static",
                bundle / "backend" / "app" / "static",
                bundle / "static",
            ]
        )

    repo_root = Path(__file__).resolve().parents[2]
    cwd = Path.cwd()
    candidates.extend(
        [
            cwd / "frontend" / "dist",
            cwd / "backend" / "app" / "static",
            repo_root / "frontend" / "dist",
            repo_root / "backend" / "app" / "static",
            Path(__file__).resolve().parent / "static",  # backend/app/static
        ]
    )

    return _dedupe_paths(candidates)


def resolve_frontend_dist_dir() -> Path | None:
    """Return first existing frontend dist/static directory containing index.html."""
    for candidate in candidate_frontend_dist_dirs():
        try:
            if (candidate / "index.html").is_file():
                return candidate.resolve()
        except Exception:
            continue
    return None
