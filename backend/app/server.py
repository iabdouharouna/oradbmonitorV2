"""Runtime server entrypoint for local/dev and packaged execution.

Uses the FastAPI app object directly (import-based) for PyInstaller/frozen
compatibility. Configuration is loaded from environment variables / .env via
`app.core.config.Settings` (no secrets hardcoded).
"""

from __future__ import annotations

import os


def main() -> None:
    """Start Uvicorn server using configured host/port."""
    # Import inside main to keep module import side effects minimal.
    import uvicorn

    from app.core.config import get_settings
    from app.main import app

    settings = get_settings()
    host = os.getenv("ORADBMON_HOST") or settings.api_host
    port_raw = os.getenv("ORADBMON_PORT")
    try:
        port = int(port_raw) if port_raw else int(settings.api_port)
    except Exception:
        port = int(settings.api_port)

    uvicorn.run(
        app,
        host=host,
        port=port,
        reload=False,
        log_level=os.getenv("ORADBMON_LOG_LEVEL", "info"),
    )


if __name__ == "__main__":
    main()
