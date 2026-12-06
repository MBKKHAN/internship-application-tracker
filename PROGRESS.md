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
- [x] Module B3: Applications & Company Profile Module (models, FKs, CRUD, status transitions, ownership checks) + `pytest`
- [ ] Module B4: Alembic Migrations & Idempotent `app.seed` + `pytest`
- [ ] Module B5: AI / Insights Module & Docker Compose / Env Wiring + `pytest`

## Frontend Modules (Calm-Futuristic Design System + Per-Module Checks)
- [x] Module F1: Calm-Futuristic Design System Tokens, Typography, Glass/Hairline Surfaces & App Shell
- [x] Module F2: Live Authentication & Application/Company Integration + checks
- [x] Module F3: Interactive Pipeline Board & Company Profile Directory
- [ ] Module F4: Application Detail Drawer, Filters/Search, Create/Edit Modal & AI Helper Panel

## Deployment Modules
- [x] Module D1: Dockerfiles, Persistent SQLite Compose Stack & Environment Documentation
- [ ] Module D2: Production Deployment Hardening

## Handoff Notes (Update Whenever Model Stops or Task Is Partial)
- Current Module: Module D1 completed
- Files Touched: `backend/Dockerfile`, `backend/requirements.txt`, `backend/app/core/config.py`, `backend/app/main.py`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml`, `.env.example`, `.dockerignore`, and `README.md`
- Unfinished / Partial Items: None for Module D1
- Last Command & Result: `SECRET_KEY=d1-validation-only-secret CORS_ORIGINS=http://localhost docker compose config` — passed and rendered both services and the persistent named volume
