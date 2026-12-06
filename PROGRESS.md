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
- [x] Module B4: Async Alembic Migrations & Private Idempotent Officer Provisioning + `pytest`
- [x] Profiles & Approvals: Student/employer profiles, officer-only company/posting reviews, migration, and focused `pytest`
- [x] Module B6: Employer Postings, Student Saved Internships & Interview Scheduling + `pytest`
- [ ] Module B5: AI / Insights Module & Docker Compose / Env Wiring + `pytest`

## Frontend Modules (Calm-Futuristic Design System + Per-Module Checks)
- [x] Module F1: Calm-Futuristic Design System Tokens, Typography, Glass/Hairline Surfaces & App Shell
- [x] Module F2: Live Authentication & Application/Company Integration + checks
- [x] Module F3: Interactive Pipeline Board & Company Profile Directory
- [ ] Module F4: Application Detail Drawer, Filters/Search, Create/Edit Modal & AI Helper Panel

## Deployment Modules
- [x] Module D1: Dockerfiles, Persistent PostgreSQL Compose Stack & Environment Documentation
- [ ] Module D2: Production Deployment Hardening

## Handoff Notes (Update Whenever Model Stops or Task Is Partial)
- Current Module: Employer Postings, Student Saved Internships & Interview Scheduling completed
- Files Touched: Added `routers/`, `schemas/`, `services/`, and `repositories/` for postings, saved internships, and interviews; extended posting/interview models and application availability checks; registered routes in `main.py`; added workflow migration and focused API tests. This commit also includes the previously uncommitted profiles/approvals foundation.
- Unfinished / Partial Items: AI/insights, reminders, and later frontend modules remain. PostgreSQL runtime connectivity was not exercised. Legacy applications migrated without historical CV data receive an empty frozen snapshot because the old schema stored no snapshot.
- Last Commands & Results: `pytest -v backend/tests` — 33 passed (one Starlette `TestClient`/httpx deprecation warning); configured SQLite `alembic upgrade head` — applied through `61b1aa7293c1`; `alembic check` — no schema drift.
