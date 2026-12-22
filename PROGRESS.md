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

## Employer Applications Fix Handoff
- Files Touched: `frontend/src/App.tsx`, `frontend/src/data/WorkspaceContext.tsx`, `frontend/src/api/types.ts`, `frontend/src/views/ApplicationsView.tsx`, `frontend/src/components/ApplicationModal.tsx`.
- Summary: Added an employer `Applications` navigation entry and role-aware application review mode. Employers now see application IDs, frozen candidate snapshot fields when present, posting/role/location/applied-date/status details, allowed status transitions with optional feedback/rejection reason, and an interview navigation shortcut. Student add/edit/delete behavior remains intact. Fixed status/sort `<select>` surfaces and the application drawer to use the light warm-cream/white theme with high-contrast text and borders.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Employer Company & Closed-State Handoff
- Files Touched: `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Employer application cards now lock status, feedback, and interview actions for terminal `offer`, `rejected`, and `withdrawn` applications, replacing them with a finalized footer and updated timestamp. Added an employer company filter with applicant counts, plus company-grouped headers when showing all companies or when the employer has multiple applicant companies.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Aurora Theme Lock Handoff
- Files Touched: `frontend/src/index.css`, `frontend/src/components/AppShell.tsx`, `PROGRESS.md`.
- Summary: Finalized Aurora Frosted Glass as the sole production theme by moving its palette and ambient backdrop into `:root`/`body`, removing all theme-specific CSS blocks, and deleting the header theme selector and its localStorage switching logic. Shared glass surfaces, typography, and motion utilities remain.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Structural Theme Palette Handoff
- Files Touched: `frontend/src/index.css`, `frontend/src/components/AppShell.tsx`, `PROGRESS.md`.
- Summary: Added four structural palettes—Brutalist, Clay, Telemetry, and Botanical—with their requested physical surface treatments, distinct ambient backgrounds, and theme-aware input borders, radii, and shadows. The persisted theme selector now groups all 12 themes under Light / Frosted, Tactile / Special, and Dark / Console; dark telemetry surfaces and controls use high-contrast palette tokens.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Theme Switcher Handoff
- Files Touched: `frontend/src/index.css`, `frontend/src/components/AppShell.tsx`, `PROGRESS.md`.
- Summary: Added four live theme palettes (`editorial`, `midnight`, `obsidian`, `alabaster`) with shared text, glass, border, and input variables, plus dark-theme surface overrides for readable cards and controls. Added a persisted top-header theme swatch pill using `localStorage` key `atlas_theme`, with the document theme applied on mount and change across Student, Employer, and Placement Officer roles.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite/CSS errors or warnings; 2229 modules transformed.

## Expanded Theme Palette Handoff
- Files Touched: `frontend/src/index.css`, `frontend/src/components/AppShell.tsx`, `PROGRESS.md`.
- Summary: Expanded the persisted Atlas theme selector from four to eight palettes: light/frosted Editorial, Alabaster, Nordic, Swiss, and Aurora; dark/tactile Midnight, Obsidian, and Velvet. Added distinct palette variables and ambient backdrops, plus readable dark surface and form-control overrides so shared cards, inputs, selects, text, and badges adapt across roles.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Frosted Glass Upgrade Handoff
- Files Touched: `frontend/src/index.css`, `frontend/src/components/primitives.tsx`, `frontend/src/components/AppShell.tsx`, `frontend/src/views/PipelineOverview.tsx`, `PROGRESS.md`.
- Summary: Added layered amber/sage/ivory ambient backdrop orbs, true 66%-opacity frosted glass panels, warm-bronze accent glass cards, frosted grouped sidebar and active navigation pills, and high-contrast count badges. Metric tiles now support optional SVG trend sparklines and labels, while all overview roles feature a welcome workspace hero paired with a conversion/readiness accent card.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors or warnings; 2229 modules transformed.

## SaaS Dashboard Polish Handoff
- Files Touched: `frontend/src/components/primitives.tsx`, `frontend/src/components/AppShell.tsx`, `frontend/src/App.tsx`, `frontend/src/views/PipelineOverview.tsx`, `PROGRESS.md`.
- Summary: Added pure-SVG `RingGauge`, `ActivityBarChart`, and `TrendSparkline` primitives; grouped the AppShell navigation into Workspace, Management, and System sections with identity and live count pills; enabled Overview for Student, Employer, and Placement Officer; and added role-aware bento dashboards for applicant funnels, employer incoming candidates, and officer approval queues.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors or warnings; 2229 modules transformed.

## Employer Pipeline Status Fix Handoff
- Files Touched: `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Added a compact 4-stage employer pipeline stepper for Applied, Assessment, Interview, and Offer, with completed/active/upcoming stage styling and Rejected/Withdrawn terminal pills. Employer status selections now exclude the student-only `withdrawn` transition, retain canonical labels, and use explicit local selection plus the `Update status` action with feedback/rejection fields and inline confirmation.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## UI Craft Upgrade Handoff
- Files Touched: `frontend/index.html`, `frontend/src/index.css`, `frontend/src/components/primitives.tsx`, `frontend/src/components/AppShell.tsx`, `frontend/src/views/PipelineOverview.tsx`, `PROGRESS.md`.
- Summary: Added Plus Jakarta Sans and JetBrains Mono typography pairing, warm tactile glass surfaces, staggered card reveals, drawer-slide and button-press motion utilities, high-contrast status badges including a pulsing interview dot, upgraded MetricTile hover/metric/icon polish, and AppShell keyboard search focus (`Ctrl+K` / `Cmd+K`). Pipeline KPI tiles now use staggered entrances, and application IDs/dates use precision monospace formatting.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript or CSS errors/warnings; 2229 modules transformed.

## CV Snapshot Fix Handoff
- Files Touched: `backend/app/modules/applications/schemas.py`, `frontend/src/api/types.ts`, `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Exposed `cv_snapshot_json` in `ApplicationResponse` and updated the frontend `Application` type to accept string or object snapshots. The employer candidate card now safely parses SQLite-backed JSON strings and renders full name, email, university ID, department/major, graduation year, skills, CV summary, and portfolio URL without crashing on malformed snapshots.
- Verification: `pytest -v backend/tests` — 33 passed in 11.45s; `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Bento Overview Upgrade Handoff
- Files Touched: `frontend/src/views/PipelineOverview.tsx`, `frontend/src/components/primitives.tsx`, `PROGRESS.md`.
- Summary: Reworked the pipeline overview into a responsive 12-column bento layout with four KPI tiles, a stage funnel with reusable segmented meters, a compact upcoming-interview/deadline focus card, and a recent application snapshot table with status badges and stage progress. Preserved the warm editorial palette and staggered glass-panel entrances.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors or warnings; 2229 modules transformed.

## Employer Status UX Fix Handoff
- Files Touched: `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Aligned employer status dropdown labels with canonical application statuses and replaced immediate `<select>` updates with explicit local selection state. Employers can now enter feedback and a rejection reason before using the `Update status` action, with a brief inline `Status updated` confirmation. The save button is disabled while updating or when no status/content change is pending.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Unread Applications Badge Handoff
- Files Touched: `frontend/src/components/AppShell.tsx`, `PROGRESS.md`.
- Summary: The Applications sidebar badge now counts only unseen, non-terminal applications using per-user `id:updated_at` fingerprints persisted in localStorage. Opening the Applications view marks current open applications as seen and clears the badge; new or updated open applications show again when the user is elsewhere.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Compact Employer Applications Card Handoff
- Files Touched: `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Employer application cards now default to a compact three-row layout with a candidate name/contact, role-company/date and status header; pipeline stepper; up to three skill chips, overflow count, and a details toggle. The expanded frosted panel contains university ID, department, graduation year, full skills, CV summary, portfolio link, and location. Existing open-state controls and single-line terminal footer remain.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Student CV Review & Apply Handoff
- Files Touched: `frontend/src/views/PostingsView.tsx`, `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Student Apply now opens a frosted CV review modal with editable profile fields, resume URL/file selection, and optional cover note. The modal saves supported student profile fields before creating the application so its CV snapshot reflects the latest profile; selected file names and cover notes are saved in application notes. Recruiter cards show a prominent resume/CV link and submitted notes in the expanded candidate details. Full name is shown read-only from the account because the existing student profile endpoint does not support editing it.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## PDF Resume Viewer Handoff
- Files Touched: `frontend/src/views/PostingsView.tsx`, `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Separated LinkedIn/Portfolio URL from the resume attachment. Apply now accepts PDF files up to 1.5 MB, reads valid files as `data:application/pdf;base64,...`, stores the PDF in the application link, and includes its filename with the application notes. Employer cards open an in-app viewer with PDF iframe/download and a formatted frozen CV sheet, plus a separate LinkedIn / Portfolio link in candidate details.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Resume Viewer Header & Overflow Handoff
- Files Touched: `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Constrained the Candidate Resume modal to 88vh with a non-shrinking header and independently scrollable document body. The header keeps Download PDF and Close controls visible; backdrop clicks and Escape dismiss the modal. Without an attached PDF, Download PDF invokes the print/save fallback.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Resume Viewer Portal Handoff
- Files Touched: `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Rendered the Candidate Resume modal through `createPortal(..., document.body)` so its fixed overlay escapes the glass panel backdrop-filter containing block. Kept the viewport-bounded card, sticky header with Download/Print and Close actions, and independently scrollable body.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Employer Open / Closed Queue Handoff
- Files Touched: `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Added employer Open, Closed, and All segmented queue tabs with live counts. All is the default and shows distinct Open applications and Closed applications sections; each section retains per-company grouping. Open and Closed queues show their own filtered results and designed empty states.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Application Filter Alignment Handoff
- Files Touched: `frontend/src/views/ApplicationsView.tsx`, `PROGRESS.md`.
- Summary: Moved the employer Open / Closed / All segmented queue into the top Applications header beside the view controls. The filter row now uses a responsive four-column grid with aligned Search, Company, Status, and Sort controls, all with full-width 10-height inputs.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors; 2229 modules transformed.

## Exact Image State Restoration Handoff
- Files Touched: `backend/app/main.py`, `backend/app/modules/applications/models.py`, `backend/app/modules/applications/schemas.py`, `backend/app/modules/profiles/schemas/profiles.py`, `frontend/src/api/workflows.ts`, `frontend/src/components/AppShell.tsx`, `frontend/src/components/AiAssistantDrawer.tsx`, `frontend/src/components/ApplicationModal.tsx`, `frontend/src/views/InterviewsView.tsx`, `frontend/src/views/PipelineOverview.tsx`, `frontend/src/views/PostingsView.tsx`, `PROGRESS.md`.
- Summary: Re-registered the AI router, expanded application links to text/3,000,000 characters, and made optional company profile fields blank-safe. Restored the student sidebar identity card and bottom-right floating Atlas AI popup with workspace context and document upload. Reinstated the Aurora 12-column student overview while retaining live posting/interview summaries, required CV/application checks, employer interview selection, and the custom Role autocomplete. `index.css` and `primitives.tsx` already matched `origin/main`.
- Verification: `AI_API_KEY= uv run pytest -v backend/tests` — 41 passed (blanked the inherited key for the unconfigured-default test); `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors, 2230 modules transformed.

## Closed Student Posting Handoff
- Files Touched: `frontend/src/views/PostingsView.tsx`, `PROGRESS.md`.
- Summary: Student browse results now exclude postings unless they are approved and currently open. Closed postings remain available to employers in their own postings list and to students in the Saved view.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors, 2230 modules transformed.

## Company Open Postings Badge Handoff
- Files Touched: `frontend/src/views/CompaniesView.tsx`, `PROGRESS.md`.
- Summary: Added live approved/open posting counts to each company card. Cards show an emerald count pill with a green dot when openings exist, or a neutral `No open postings` pill otherwise, while preserving tracked and active application counts.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors, 2230 modules transformed.

## GitHub Actions CI Handoff
- Files Touched: `.github/workflows/ci.yml`, `PROGRESS.md`.
- Summary: Added parallel backend and frontend CI jobs. Backend CI verifies Alembic migrations against a fresh SQLite database and runs the full pytest suite on Python 3.12; frontend CI installs from `frontend/package-lock.json` and builds with Node 22.
- Verification: Fresh SQLite Alembic migration passed; `AI_API_KEY= uv run pytest -v backend/tests` passed 41 tests; `cd frontend && npm run build` passed with 0 TypeScript/Vite errors, 2230 modules transformed.

## Structured Skill Tag Picker Handoff
- Files Touched: `frontend/src/views/ProfilesView.tsx`, `frontend/src/views/PostingsView.tsx`, `PROGRESS.md`.
- Summary: Replaced raw comma-separated skill fields with validated Skill Tag Pickers on student profile editing and CV review apply. Each picker provides removable chips, bounded searchable curated suggestions, quick-add chips, 15-skill limit, case-insensitive deduplication, normalized casing, and inline custom-skill rejection. Legacy invalid skills are filtered before save while the API continues sending `skills_json: string[]`.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors, 2230 modules transformed.

## Skill Dropdown Dismissal Handoff
- Files Touched: `frontend/src/views/ProfilesView.tsx`, `frontend/src/views/PostingsView.tsx`, `PROGRESS.md`.
- Summary: Skill suggestion menus now close on outside mousedown, Escape, successful skill selection, and the compact close button in the dropdown header. Selecting a skill also blurs the search input so the menu cannot remain visually stuck open.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors, 2230 modules transformed.

## Public Landing Page Handoff
- Files Touched: `frontend/src/views/LandingView.tsx`, `frontend/src/views/AuthView.tsx`, `frontend/src/App.tsx`, `PROGRESS.md`.
- Summary: Added the Aurora Frosted Glass public Internship Atlas overview for signed-out visitors, with role-specific features and distinct sign-in/register entry actions. AuthView now opens in the requested mode and provides a return link to the overview; authenticated workspace navigation is unchanged.
- Verification: `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors, 2231 modules transformed.

## Placement Officer Approval Handoff
- Files Touched: `backend/app/modules/users/models.py`, `backend/alembic/versions/d3e2c73f8a14_add_officer_approval_status.py`, `backend/app/modules/auth/schemas.py`, `backend/app/modules/auth/router.py`, `backend/app/modules/auth/dependencies.py`, `backend/app/modules/approvals/schemas/approvals.py`, `backend/app/modules/approvals/routers/approvals.py`, `backend/app/modules/approvals/routers/dependencies.py`, `backend/tests/test_officer_approvals.py`, `frontend/src/api/types.ts`, `frontend/src/api/workflows.ts`, `frontend/src/views/AuthView.tsx`, `frontend/src/views/ApprovalsView.tsx`, `frontend/src/App.tsx`, `PROGRESS.md`.
- Summary: Public Placement Officer registrations start pending and notify active approved officers. Protected authenticated API requests now require officer approval while `/auth/me` still exposes the status for the pending/rejected screen. Added officer request list/review endpoints, notifications, approval cards, and tests for registration, access denial, approval, rejection, self-review prevention, and subsequent company/posting reviews. The migration follows the current Alembic head.
- Verification: `AI_API_KEY= uv run pytest -v backend/tests` — 46 passed; `cd frontend && npm run build` — passed with 0 TypeScript/Vite errors, 2231 modules transformed; isolated SQLite `alembic upgrade head` — passed. The unprefixed pytest command initially hit the environment-provided AI key in the existing AI-default test; blanking that variable restored the expected test environment.
