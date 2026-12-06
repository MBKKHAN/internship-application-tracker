# AGENTS.md — Internship Application Tracker (v2.1)

## 1. Mission & Execution Philosophy
- Build **Internship Application Tracker (v2.1)** solo with **FastAPI** (backend) and **React** (frontend), supported by a local-first AI workflow (`http://localhost:12434/engines/v1` with `huggingface.co/qwen/qwen2.5-7b-instruct-gguf:Q4_K_M` on RTX A4000, with Gemini available when needed for deep cross-module reasoning).
- Implement **every minute detail** cleanly—no placeholders, no mocked-away business logic, no skipped edge cases, and no half-finished stubs.
- Work **module by module** (vertical/modular slices): complete a module, write/run its targeted `pytest` suite (or frontend verification), update `PROGRESS.md`, and only then move to the next module. Never wait until the very end to run tests for the first time.

## 2. Repository Layout & Boundaries
- `backend/` — FastAPI application, modular domain packages (`auth`, `applications`, `companies`, `ai`, etc.), SQLAlchemy/DB layer, Alembic migrations (`alembic/`), and backend tests (`tests/`).
- `frontend/` — React application, design system tokens, calm-futuristic UI components, API client, and frontend/E2E checks.
- `AGENTS.md` — Master engineering rules and workflow contract.
- `.cline/skills/backend-invariants/SKILL.md` — Non-negotiable backend data, relationship, security, and business rule invariants.
- `PROGRESS.md` — Live handoff checklist tracking completed modules, files touched, partial/stopped state, and test outcomes.

## 3. Core Engineering Standards
- **Backend (FastAPI + SQLAlchemy + Alembic):**
  - Explicit Pydantic schemas for requests and responses; never leak raw ORM models or internal secrets.
  - Explicit foreign keys, indexes, constraints, and migration revisions via Alembic for every schema change.
  - Proper HTTP status codes (`400`, `401`, `403`, `404`, `409`, `422`, `500`), structured error responses, and explicit logging (never swallow exceptions silently).
  - Password hashing and token/session handling must follow current, secure library APIs without deprecated attribute assumptions.
- **Frontend (React — Non-Negotiable Aesthetic & UX):**
  - **Dashing, inspiring, modernistic, futuristic, yet calm and cool:** Deep obsidian/slate-navy atmospheric surfaces, subtle frosted glass panels (`backdrop-blur`), fine hairline borders, cool cyan/teal/ice-indigo accents used sparingly for focus and telemetry, generous spacing, crisp typography, and smooth low-friction transitions—never harsh neon strobe clutter, cramped tables, or noisy visual fatigue.
  - Full support for loading skeletons, empty states, optimistic/clear error feedback, keyboard accessibility, and responsive desktop/tablet/mobile layouts.

## 4. Per-Module Definition of Done (DoD)
A module is **NOT** done until all of the following are true:
1. All minute details for that module (models, schemas, routes/components, edge cases, error states) are implemented.
2. Targeted tests for that module pass (`pytest -v <test_path>` for backend; build/lint/component checks for frontend).
3. `PROGRESS.md` is updated with status, files touched, any remaining edge cases, and the exact test result.
