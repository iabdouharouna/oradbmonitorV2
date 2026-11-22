"""FastAPI application entrypoint and app factory."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from starlette.staticfiles import StaticFiles

from app.api.router import api_router
from app.core.config import Settings, get_settings
from app.core.errors import register_exception_handlers
from app.core.scheduler import shutdown_scheduler, startup_scheduler
from app.db.duckdb import db_manager
from app.runtime_paths import resolve_frontend_dist_dir

logger = logging.getLogger(__name__)


def _resolve_frontend_dist_dir() -> Path | None:
    """Return SPA dist/static directory containing index.html (dev or packaged)."""
    return resolve_frontend_dist_dir()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan hook for startup/shutdown resource wiring.

    Initializes the embedded DuckDB persistence foundation at startup and closes
    the managed connection on shutdown. Also wires scheduler foundation hooks:
    scheduler is disabled by default (MVP postponed), so no automatic collection or
    retention jobs run unless explicitly enabled in configuration.
    """
    settings: Settings = getattr(app.state, "settings", get_settings())
    db_manager.startup(settings)
    app.state.db_manager = db_manager

    # Scheduler foundation (safe no-op when disabled/unavailable).
    try:
        startup_scheduler(app, settings, db_manager=db_manager)
    except Exception:
        # Defensive guard: scheduling is optional/foundation-only in MVP.
        app.state.scheduler_runtime_state = {"started": False, "skipped_reason": "startup_exception"}

    try:
        yield
    finally:
        try:
            shutdown_scheduler(app)
        finally:
            db_manager.shutdown()


def _configure_cors(app: FastAPI, settings: Settings) -> None:
    """Configure CORS middleware based on application settings."""
    origins = settings.cors_origins_list
    allow_credentials = settings.cors_allow_credentials
    # Avoid wildcard origins when credentials are enabled (browser/security constraint).
    if allow_credentials and "*" in origins:
        origins = [origin for origin in origins if origin != "*"]
        allow_credentials = False

    if not origins:
        return

    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=allow_credentials,
        allow_methods=["*"],
        allow_headers=["*"],
    )


def _register_spa_routes(app: FastAPI, settings: Settings) -> None:
    """Mount SPA assets and fallback route without interfering with API routes.

    Activates only when a built frontend/static directory containing
    `index.html` is available (dev `frontend/dist`, `backend/app/static`, or
    packaged resources resolved via runtime path helpers).
    """
    dist_dir = _resolve_frontend_dist_dir()
    if dist_dir is None:
        return

    dist_dir = dist_dir.resolve()
    index_file = dist_dir / "index.html"
    if not index_file.is_file():
        return

    assets_dir = dist_dir / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="spa-assets")

    api_prefix = (settings.api_base_path or "/api").strip().strip("/") or "api"

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa_fallback(full_path: str):
        # Never hijack API paths from SPA fallback.
        if full_path == api_prefix or full_path.startswith(f"{api_prefix}/") or full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")

        # Serve existing root/static files from dist (favicon, manifest, etc.) safely.
        if full_path:
            candidate = (dist_dir / full_path).resolve()
            try:
                candidate.relative_to(dist_dir)
            except ValueError:
                raise HTTPException(status_code=404, detail="Not found")
            if candidate.is_file():
                return FileResponse(candidate)

        return FileResponse(index_file)

    logger.info("SPA static serving enabled from: %s", dist_dir)


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    resolved_settings = settings or get_settings()

    app = FastAPI(
        title=resolved_settings.app_name,
        version=resolved_settings.app_version,
        debug=resolved_settings.app_debug,
        lifespan=lifespan,
    )
    app.state.settings = resolved_settings

    _configure_cors(app, resolved_settings)
    register_exception_handlers(app)

    # Register API routes first so they take precedence over SPA fallback.
    app.include_router(api_router, prefix=resolved_settings.api_base_path)
    _register_spa_routes(app, resolved_settings)

    return app


app = create_app()
