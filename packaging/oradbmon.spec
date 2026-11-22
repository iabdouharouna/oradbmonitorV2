# -*- mode: python ; coding: utf-8 -*-

"""PyInstaller spec for oradbmon (FastAPI backend + Vue SPA assets).

MVP packaging target: Linux, self-contained runtime (prefer onedir for smoke
testing/debuggability). Build from repository root with the target venv active.

Example:
  pyinstaller --clean --noconfirm packaging/oradbmon.spec
"""

from __future__ import annotations

from pathlib import Path

from PyInstaller.utils.hooks import collect_data_files, collect_submodules

block_cipher = None

# SPECPATH is provided by PyInstaller and points to this spec file directory.
spec_dir = Path(globals().get("SPECPATH", Path.cwd())).resolve()
project_root = spec_dir.parent
backend_dir = project_root / "backend"
frontend_dist_dir = project_root / "frontend" / "dist"
app_static_dir = backend_dir / "app" / "static"

# Bundle SPA assets if present. Build script can populate frontend/dist and/or
# backend/app/static (synced dist). At runtime, app.runtime_paths resolves paths
# for frozen/dev modes.
datas = []
if frontend_dist_dir.is_dir():
    datas.append((str(frontend_dist_dir), "frontend/dist"))
if app_static_dir.is_dir():
    datas.append((str(app_static_dir), "backend/app/static"))

# Package data / dynamic imports (MVP-safe explicit includes)
try:
    datas += collect_data_files("duckdb", include_py_files=True)
except Exception:
    pass

hiddenimports = []
for mod in ("uvicorn", "duckdb", "cryptography", "oracledb", "apscheduler", "passlib"):
    try:
        hiddenimports += collect_submodules(mod)
    except Exception:
        # Keep spec loadable even if optional collection fails; runtime may still
        # work if dependencies are statically importable in the build env.
        pass

# Entry point uses in-process uvicorn.run(app, ...) for frozen compatibility.
entry_script = str(backend_dir / "app" / "server.py")

a = Analysis(
    [entry_script],
    pathex=[str(project_root), str(backend_dir)],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

# Prefer onedir (COLLECT) for MVP smoke-testing/debugging on Linux.
exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="oradbmon",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=True,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=False,
    name="oradbmon",
)
