# Progress & Handoff Checklist — Internship Application Tracker (v2.1)

## Active AI & Runtime Setup
- Local Endpoint: `http://localhost:12434/engines/v1`
- Local Primary Model: `huggingface.co/qwen/qwen2.5-7b-instruct-gguf:Q4_K_M`
- Escalation / Fallback: Gemini (for complex multi-file debugging or deep reasoning)
- Active Workspace: `/data/Projects/internship-application-tracker`

## Governance & Design Files
- [x] `AGENTS.md` created
- [x] `.cline/skills/backend-invariants/SKILL.md` created
- [x] `PROGRESS.md` created

## Backend Modules (Slice-by-Slice + Per-Module Pytest)
- [x] Module B1: Core Config, DB Session, Base Model & Health/Readiness (`/health`, `/ready`) + `pytest`
- [x] Module B2: Auth Module (`User` model, schemas, password hashing, JWT/session, auth routes) + `pytest`
- [ ] Module B3: Applications & Company Profile Module (models, FKs, CRUD, status transitions, ownership checks) + `pytest`
- [ ] Module B4: Alembic Migrations & Idempotent `app.seed` + `pytest`
- [ ] Module B5: AI / Insights Module & Docker Compose / Env Wiring + `pytest`

## Frontend Modules (Calm-Futuristic Design System + Per-Module Checks)
- [ ] Module F1: Calm-Futuristic Design System Tokens, Typography, Glass/Hairline Surfaces & App Shell
- [ ] Module F2: Auth Flow (Login / Register / Session Handling) + checks
- [ ] Module F3: Command/Tracker Dashboard, KPI Telemetry & Application Pipeline/Table
- [ ] Module F4: Application Detail Drawer, Filters/Search, Create/Edit Modal & AI Helper Panel

## Handoff Notes (Update Whenever Model Stops or Task Is Partial)
- Current Module: Module B2 completed
- Files Touched: `backend/app/core/config.py`, `backend/app/main.py`, `backend/app/modules/auth/models.py`, `backend/app/modules/auth/passwords.py`, `backend/app/modules/auth/tokens.py`, `backend/app/modules/auth/schemas.py`, `backend/app/modules/auth/dependencies.py`, `backend/app/modules/auth/router.py`, `backend/app/modules/auth/__init__.py`, `backend/app/modules/__init__.py`, and `backend/tests/test_b2_auth.py`
- Unfinished / Partial Items: None for Module B2
- Last Command & Result: `pytest -v backend/tests/test_b2_auth.py` — 9 passed, 1 third-party Starlette deprecation warning
