.PHONY: help \
	setup-venv install-backend install-frontend install \
	bootstrap-admin \
	start start-backend stop stop-backend restart restart-backend status logs \
	dev-backend dev-frontend \
	validate ci test-backend validate-oracle test-backend-oracle \
	typecheck-frontend test-frontend build-frontend sync-frontend rebuild rebuild-frontend

SHELL := /bin/bash
PYTHON ?= python3
VENV := .venv
VENV_PY := $(VENV)/bin/python
VENV_PIP := $(VENV)/bin/pip
BACKEND_PYTHONPATH := $(PWD)/backend
RUN_DIR := .run
PID_FILE := $(RUN_DIR)/oradbmon.pid
LOG_FILE := $(RUN_DIR)/oradbmon.log

# Runtime overrides (can be passed as make vars: make start HOST=0.0.0.0 PORT=18000)
HOST ?= 0.0.0.0
PORT ?= 18000

# Prefer repo-local venv when present
ifeq ($(wildcard $(VENV_PY)),)
  PY := $(PYTHON)
else
  PY := $(VENV_PY)
endif

help:
	@echo "oradbmon Make targets (run from repo root)"
	@echo ""
	@echo "Setup/install:"
	@echo "  make setup-venv          Create .venv (if missing) and upgrade pip/setuptools/wheel"
	@echo "  make install-backend     Install backend deps from requirements.txt into .venv"
	@echo "  make install-frontend    Install frontend deps (npm install)"
	@echo "  make install             install-backend + install-frontend"
	@echo ""
	@echo "Runtime (uses repo-root .env; no secrets hardcoded):"
	@echo "  make bootstrap-admin     Create initial admin from INITIAL_ADMIN_* if no users exist"
	@echo "  make start               Start backend+integrated SPA in background (HOST=$(HOST) PORT=$(PORT))"
	@echo "  make stop                Stop background backend started by make start"
	@echo "  make restart             Restart background backend"
	@echo "  make status              Show backend process/health status"
	@echo "  make logs                Tail backend log ($(LOG_FILE))"
	@echo "  make dev-backend         Run backend in foreground (uvicorn --reload)"
	@echo "  make dev-frontend        Run Vite dev server (proxies /api to VITE_DEV_API_TARGET or localhost:8000)"
	@echo ""
	@echo "Quality/validation:"
	@echo "  make validate            Deterministic MVP gates (backend+frontend, no live Oracle)"
	@echo "  make test-backend        Backend compileall + pytest (live Oracle env-gated)"
	@echo "  make validate-oracle     Env-gated live Oracle integration test"
	@echo "  make typecheck-frontend  Frontend TypeScript/Vue typecheck"
	@echo "  make test-frontend       Frontend Vitest smoke/unit tests"
	@echo "  make build-frontend      Frontend production build"
	@echo "  make sync-frontend       Sync frontend/dist into backend/app/static (served by FastAPI)"
	@echo "  make rebuild             Build frontend + sync into backend/app/static"
	@echo "  make rebuild-frontend    Alias for rebuild"
	@echo "  make ci                  Alias for validate"
	@echo ""
	@echo "Notes:"
	@echo "  - Configure runtime via .env (see backend/.env.example). Do not commit secrets."
	@echo "  - bootstrap-admin is idempotent; it creates admin only when users table is empty."
	@echo "  - start uses .venv/bin/python when available, else PYTHON=$(PYTHON)."

$(RUN_DIR):
	@mkdir -p $(RUN_DIR)

setup-venv:
	@test -d $(VENV) || $(PYTHON) -m venv $(VENV)
	@$(VENV_PY) -m pip install --upgrade pip setuptools wheel
	@echo "Virtualenv ready: $(VENV)"

install-backend: setup-venv
	@$(VENV_PIP) install -r requirements.txt
	@echo "Backend dependencies installed into $(VENV)"

install-frontend:
	@cd frontend && npm install
	@echo "Frontend dependencies installed"

install: install-backend install-frontend

bootstrap-admin:
	@echo "Bootstrapping admin user from env (idempotent)..."
	@PYTHONPATH="$(BACKEND_PYTHONPATH)" $(PY) -c 'from app.core.config import get_settings; from app.db.duckdb import db_manager; from app.services.auth.service import AuthService; s=get_settings(); db_manager.startup(s); \
created=AuthService(db_manager).ensure_bootstrap_admin(); \
print("bootstrap_admin_created" if created else "bootstrap_admin_not_created_or_already_exists"); \
db_manager.shutdown()'

start-backend start: $(RUN_DIR)
	@set -euo pipefail; \
	if [ -f "$(PID_FILE)" ] && kill -0 "$$(cat "$(PID_FILE)")" 2>/dev/null; then \
		echo "oradbmon already running (PID $$(cat "$(PID_FILE)")) on $$(grep -E '^API_PORT=' .env 2>/dev/null | tail -1 | cut -d= -f2 || echo "$(PORT)")"; \
		exit 0; \
	fi; \
	rm -f "$(PID_FILE)"; \
	echo "Starting oradbmon backend (HOST=$(HOST) PORT=$(PORT))..."; \
	PYTHONPATH="$(BACKEND_PYTHONPATH)" nohup setsid env ORADBMON_HOST="$(HOST)" ORADBMON_PORT="$(PORT)" "$(PY)" -m uvicorn app.main:app --app-dir backend --host "$(HOST)" --port "$(PORT)" > "$(LOG_FILE)" 2>&1 < /dev/null & \
	echo $$! > "$(PID_FILE)"; \
	sleep 2; \
	if kill -0 "$$(cat "$(PID_FILE)")" 2>/dev/null; then \
		echo "Started PID $$(cat "$(PID_FILE)")"; \
		echo "UI:    http://localhost:$(PORT)/"; \
		echo "API:   http://localhost:$(PORT)/api"; \
		echo "Health:http://localhost:$(PORT)/api/health/ready"; \
		echo "Logs:  $(LOG_FILE)"; \
	else \
		echo "Failed to start. Last logs:"; tail -n 60 "$(LOG_FILE)" || true; \
		rm -f "$(PID_FILE)"; exit 1; \
	fi

stop-backend stop:
	@set -euo pipefail; \
	if [ ! -f "$(PID_FILE)" ]; then \
		echo "No PID file ($(PID_FILE))."; \
		exit 0; \
	fi; \
	PID="$$(cat "$(PID_FILE)")"; \
	if kill -0 "$$PID" 2>/dev/null; then \
		echo "Stopping oradbmon PID $$PID..."; \
		kill "$$PID" || true; \
		for i in 1 2 3 4 5; do kill -0 "$$PID" 2>/dev/null || break; sleep 1; done; \
		if kill -0 "$$PID" 2>/dev/null; then echo "Force killing $$PID"; kill -9 "$$PID" || true; fi; \
		echo "Stopped."; \
	else \
		echo "Process $$PID not running."; \
	fi; \
	rm -f "$(PID_FILE)"

restart-backend restart: stop-backend start-backend

status:
	@set -euo pipefail; \
	if [ -f "$(PID_FILE)" ] && kill -0 "$$(cat "$(PID_FILE)")" 2>/dev/null; then \
		PID="$$(cat "$(PID_FILE)")"; \
		echo "running pid=$$PID"; \
		ps -p "$$PID" -o pid,etime,command 2>/dev/null | tail -n +1 || true; \
	else \
		echo "not running"; \
	fi; \
	if command -v curl >/dev/null 2>&1; then \
		echo "--- health ---"; \
		curl -sS -m 3 "http://127.0.0.1:$(PORT)/api/health/ready" || true; echo; \
	fi

logs: $(RUN_DIR)
	@touch "$(LOG_FILE)"
	@tail -n 100 -f "$(LOG_FILE)"

dev-backend:
	@PYTHONPATH="$(BACKEND_PYTHONPATH)" ORADBMON_HOST="$(HOST)" ORADBMON_PORT="$(PORT)" "$(PY)" -m uvicorn app.main:app --app-dir backend --host "$(HOST)" --port "$(PORT)" --reload

dev-frontend:
	@cd frontend && VITE_DEV_API_TARGET="$${VITE_DEV_API_TARGET:-http://localhost:$(PORT)}" npm run dev -- --host 0.0.0.0

validate:
	bash scripts/validate-mvp.sh

ci: validate

test-backend:
	PYTHONPATH="$(BACKEND_PYTHONPATH)" $(PY) -m compileall backend/app
	PYTHONPATH="$(BACKEND_PYTHONPATH)" $(PY) -m pytest backend/tests -q

validate-oracle test-backend-oracle:
	bash scripts/validate-oracle-integration.sh

typecheck-frontend:
	cd frontend && npm run typecheck

test-frontend:
	cd frontend && npm run test

build-frontend:
	cd frontend && npm run build

sync-frontend:
	@test -d frontend/dist || (echo "frontend/dist not found. Run: make build-frontend" && exit 1)
	@mkdir -p backend/app/static
	@rm -rf backend/app/static/assets
	@cp -r frontend/dist/* backend/app/static/
	@echo "Synced frontend/dist -> backend/app/static"

rebuild: build-frontend sync-frontend
	@echo "Rebuild complete. Hard refresh browser (Ctrl+Shift+R)."

rebuild-frontend: rebuild
