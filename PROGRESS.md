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
- [ ] Module F2: Auth Flow (Login / Register / Session Handling) + checks
- [ ] Module F3: Command/Tracker Dashboard, KPI Telemetry & Application Pipeline/Table
- [ ] Module F4: Application Detail Drawer, Filters/Search, Create/Edit Modal & AI Helper Panel

## Handoff Notes (Update Whenever Model Stops or Task Is Partial)
- Current Module: Module F1 completed
- Files Touched: `backend/app/main.py`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/tailwind.config.js`, `frontend/postcss.config.cjs`, `frontend/src/index.css`, `frontend/src/App.tsx`, `frontend/src/components/AppShell.tsx`, `frontend/src/components/primitives.tsx`, `frontend/src/views/*.tsx`, `frontend/src/api/client.ts`, `frontend/src/api/types.ts`, and Vite configuration/scaffold files
- Unfinished / Partial Items: None for Module F1
- Last Command & Result: `cd frontend && npx tsc --noEmit -p tsconfig.app.json && npm run build` — TypeScript check passed; Vite production build passed
