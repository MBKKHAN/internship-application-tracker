# Backend Invariants Skill — Internship Application Tracker (v2.1)

Every backend change in `backend/` must preserve these invariants without exception:

## 1. Module & Symbol Exports
- Every domain package (such as `backend/app/modules/auth/models.py` and `backend/app/modules/applications/models.py`) must explicitly export all models and symbols expected by sibling modules, routers, `app.seed`, and Alembic's `target_metadata`.
- Avoid circular imports: define shared base classes (`Base`, timestamp mixins, enums) in a foundational DB/core module so `auth`, `applications`, and other modules import cleanly in any order.

## 2. Foreign Keys & Relational Integrity
- Every foreign key (`ForeignKey(...)`) must reference an exact, existing table and primary/unique column name.
- Clarify ownership and profile relationships explicitly (e.g., `User` owns their `Application` records; any company profile link on `User` or `Application` must point to a real table/column with explicit `ondelete` behavior and clean query joins).
- Enforce uniqueness constraints where duplicates should not exist (such as unique user email/username or duplicate active application keys where specified).

## 3. Authentication & Password Security
- Hash passwords using a well-maintained hashing library (`pwdlib` / `passlib` properly configured for the installed `bcrypt` version—verify against installed `bcrypt` APIs so there are zero `bcrypt.__about__` or backend initialization failures).
- Never log plaintext passwords, tokens, or secrets; always return `401` on invalid credentials and `403` when an authenticated user attempts to access or modify another user's resource.

## 4. Application Lifecycle & State Transitions
- Validate application status transitions explicitly rather than allowing arbitrary invalid jumps.
- Scope all reads, updates, deletes, and AI helpers by the authenticated owner (`user_id`) unless an explicit shared/admin rule applies.
- Keep health (`/health`), readiness (`/ready`), and config endpoints accurate and safe: `/ready` should verify actual database connectivity rather than blindly returning `ok`.

## 5. Migrations & Seed Idempotency
- Every schema change must have a corresponding Alembic migration in `alembic/versions/` and apply cleanly with `alembic upgrade head` on a fresh database.
- `app.seed` (or seed scripts) must be **idempotent**: running it multiple times must not duplicate records or fail on existing rows.

## 6. Testing After Every Module
- Run targeted `pytest` after each backend module is written or modified (`pytest -v tests/<module_test>.py`), fixing regressions immediately before starting the next module.
