# Internship Application Tracker

**Course:** SEN 311 — Software Construction (Fall 2026)  
**Institution:** Bahria University Karachi Campus (BSE - 5C)  
**Instructors:** Engr. Wajiha Arif (Course) & Engr. Muhammad Nauman Qureshi (Lab)

## Overview
A centralized web-based platform for **Internship Application Tracker** designed to connect **university students**, **employers**, and the **placement officer**. It streamlines internship postings, approval workflows, application submissions, status history, and interview scheduling while keeping records organized.

## Key Modules & Scope
- **User & Role Management:** Separate accounts and permissions for students, employers, and placement officers.
- **Internship & Company Management:** Company profiles and internship postings (role details, required skills, location, open positions, closing dates) submitted for placement-officer approval or rejection before going live.
- **Student Profiles & Applications:** Student academic details, skills, contact info, and CVs; browsing approved internships; submitting applications while preserving the submitted profile/CV version and preventing duplicate submissions.
- **Application Review, Status & Interview Tracking:** Employer review restricted to their own postings, defined application status updates with history/timestamps, interview scheduling (date, time, location or meeting link), and role-specific dashboards.

## Business Requirements (`BR01`–`BR05`)
- **BR01 (Application Management):** Support application submission and tracking while preventing duplicate applications.
- **BR02 (Posting Approval):** Require review and approval of internship postings before students can view them.
- **BR03 (Access Control):** Restrict employers to reviewing applications for their own postings.
- **BR04 (Status & Interview Tracking):** Track application status history and surface scheduled interview details to students.
- **BR05 (Data Integrity):** Preserve submitted profile/CV versions and prevent selections from exceeding available positions.

## Team & Role Distribution
| Member | Enrollment # | Assigned Focus |
| :--- | :--- | :--- |
| **Muhammad Bilal** | `02-131242-057` | User & system management; application tracking & notifications; integration, testing & documentation |
| **Areesha Ali** | `02-131242-097` | Student & application management; application tracking & notifications; integration, testing & documentation |
| **Awais Khan** | `02-131242-124` | Employer & internship management; application tracking & notifications; integration, testing & documentation |

## Limitations & Notes
- Scoped to a single university and its registered partner companies.
- External job-board integrations, automated candidate ranking, and built-in video interviews are out of scope.
- Relies on data entered by students and employers, with external company verification handled by the placement office.

## Docker Stack

The backend, frontend, and PostgreSQL 16 database can be started with one command.

```bash
cp .env.example .env
# Set unique SECRET_KEY and POSTGRES_PASSWORD values in .env.
docker compose up --build
```

Open `http://localhost` for the frontend. The API is available through `http://localhost/api/v1`, and direct backend health endpoints are `/health` and `/ready`.

Alembic migrations run when the backend container starts. To provision a private placement-officer account, set `SEED_OFFICER_EMAIL` and `SEED_OFFICER_PASSWORD` in `.env`, then run:

```bash
docker compose exec backend python -m backend.app.cli.seed_officer
```

The command is idempotent and refuses to elevate an existing non-officer account. AI settings are optional and disabled unless `AI_API_KEY` is configured.

Stop the stack with `docker compose down`. Add `-v` only when you explicitly want to delete the persistent PostgreSQL volume.

## Suggested Repository Layout
```text
├── backend/              # API, business logic, role/auth services, and notifications
├── frontend/             # Student, employer, and placement-officer views & dashboards
├── database/             # Schema, migrations, and seed/test scripts
├── docs/                 # Project proposal, architecture notes, and testing docs
├── .gitignore
└── README.md
