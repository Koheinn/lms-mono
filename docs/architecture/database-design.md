# Database Design

## Engine

PostgreSQL via **Prisma** (approved). This document is the logical model only — **no Prisma schema or migrations in the foundation phase**.

## Design goals

- Clear relational integrity for LMS and auth domains
- UUID primary keys
- Explicit unique constraints for natural keys and join tables
- Indexes for foreign keys and common lookup paths
- Keep the initial schema small; avoid speculative tables

## Entity overview

| Entity | Purpose |
|--------|---------|
| `users` | Core identity (password optional for OAuth-only); single `role` enum in Phase 4A–5 |
| `oauth_accounts` | External IdP identities linked to users |
| `oauth_states` | One-time OAuth `state` hashes (replay protection) |
| `email_verification_tokens` | Hashed email verification tokens |
| `password_reset_tokens` | Hashed password reset tokens |
| `refresh_sessions` | Refresh-token sessions / device logins |
| `instructor_applications` | Student applications to become instructors (Phase 5A) |
| `course_categories` | Course taxonomy (Phase 5B) |
| `courses` | Course catalog entries with moderation status (Phase 5C) |
| `course_sections` | Ordered sections within a course (Phase 5D) |
| `course_lessons` | Ordered lessons within a section (Phase 5D) |
| `enrollments` | Student enrollment in a course (Phase 5E) |
| `lesson_progress` | Per-lesson progress for an enrollment (Phase 5F) |
| `audit_logs` | Admin-sensitive action audit trail (Phase 5G) |

Multi-role join tables (`roles` / `permissions` / `user_roles`) remain deferred — see ADR-011.

## Entity relationships

```text
users 1──* user_roles *──1 roles 1──* role_permissions *──1 permissions
users 1──* oauth_accounts
users 1──* sessions
users 1──* instructor_applications (as applicant)
users 1──* instructor_applications (as reviewer, optional)
users 1──* courses (as instructor)
categories 1──* courses
courses 1──* lessons
users 1──* enrollments *──1 courses
enrollments 1──* learning_progress *──1 lessons
```

### Users and roles

- A user may have one or more roles via `user_roles`.
- Prefer role assignment over hard-coding a single `role` column so instructors who are also students are supported.
- Seed roles: `admin`, `instructor`, `student`.

### Roles and permissions

- Permissions are stable string codes (e.g. `courses:create`, `users:manage`).
- `role_permissions` grants permissions to roles.
- Guards resolve effective permissions from the user’s roles.

### OAuth accounts

- Many OAuth identities can belong to one user (Google + Facebook).
- Unique on `(provider, provider_account_id)`.
- Optional unique on `(user_id, provider)` if one link per provider per user is required (recommended initially).

### Sessions

- Each refreshable login creates a `sessions` row.
- Stores **hashed** refresh token, expiry, optional client metadata, and revocation timestamp.
- Cascade delete or set-null policy: prefer cascade on user delete for sessions and oauth accounts.

### Courses and instructors

- `courses.instructor_id` → `users.id`.
- Instructors are users with the `instructor` role (enforced in application logic).

### Courses and categories

- `courses.category_id` → `categories.id`.
- Category required or nullable is a product choice; recommend required for catalog clarity once categories are seeded.

### Courses and lessons

- `lessons.course_id` → `courses.id`.
- Ordered by `position` (unique per course: `(course_id, position)`).

### Enrollments

- `enrollments.user_id` → `users.id`
- `enrollments.course_id` → `courses.id`
- Unique `(user_id, course_id)` prevents duplicate enrollments.

### Learning progress

- `learning_progress.enrollment_id` → `enrollments.id`
- `learning_progress.lesson_id` → `lessons.id`
- Unique `(enrollment_id, lesson_id)`
- Application logic must ensure the lesson belongs to the enrolled course.

## Logical table definitions

### users

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| email | CITEXT/TEXT | Unique when present; nullable only if OAuth-without-email policy requires |
| email_verified_at | TIMESTAMPTZ | Null until verified |
| password_hash | TEXT | Nullable for OAuth-only users |
| full_name | TEXT | |
| status | TEXT | e.g. `active`, `disabled`, `pending` |
| created_at / updated_at | TIMESTAMPTZ | |

**Indexes:** unique `email` (partial unique if nulls allowed); index `status`.

### roles

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| code | TEXT UK | `admin`, `instructor`, `student` |
| name | TEXT | |
| created_at | TIMESTAMPTZ | |

### permissions

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| code | TEXT UK | e.g. `courses:publish` |
| description | TEXT | |

### user_roles

| Column | Type | Notes |
|--------|------|-------|
| user_id | UUID FK → users | |
| role_id | UUID FK → roles | |
| assigned_at | TIMESTAMPTZ | |

**PK/UK:** `(user_id, role_id)`  
**Indexes:** `role_id`

### role_permissions

| Column | Type | Notes |
|--------|------|-------|
| role_id | UUID FK → roles | |
| permission_id | UUID FK → permissions | |

**PK/UK:** `(role_id, permission_id)`  
**Indexes:** `permission_id`

### oauth_accounts

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID FK → users | ON DELETE CASCADE |
| provider | TEXT | `google`, `facebook` |
| provider_account_id | TEXT | Provider subject |
| access_token_encrypted | TEXT | Optional; prefer not storing long-lived tokens |
| refresh_token_encrypted | TEXT | Optional |
| linked_at | TIMESTAMPTZ | |

**Unique:** `(provider, provider_account_id)`  
**Unique (recommended):** `(user_id, provider)`  
**Indexes:** `user_id`

### oauth_states

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| state_hash | TEXT UK | SHA-256 of OAuth state id (`jti`) |
| expires_at | TIMESTAMPTZ | Short TTL (~10 minutes) |
| consumed_at | TIMESTAMPTZ | Nullable; set atomically on first successful callback |
| created_at | TIMESTAMPTZ | |

**Indexes:** `expires_at`, `consumed_at`  
**Notes:** Does **not** store PKCE verifiers or provider tokens. Verifier/nonce remain in the signed HTTP-only OAuth cookie.

### sessions

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID FK → users | ON DELETE CASCADE |
| refresh_token_hash | TEXT UK | |
| family_id | UUID | Groups rotated tokens for reuse detection |
| expires_at | TIMESTAMPTZ | |
| revoked_at | TIMESTAMPTZ | Nullable |
| user_agent | TEXT | Optional |
| ip_hash | TEXT | Optional |
| created_at | TIMESTAMPTZ | |

**Indexes:** `user_id`, `expires_at`, `family_id`

### categories

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| name | TEXT | |
| slug | TEXT UK | |
| created_at / updated_at | TIMESTAMPTZ | |

### courses

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| category_id | UUID FK → categories | |
| instructor_id | UUID FK → users | |
| title | TEXT | |
| slug | TEXT UK | |
| description | TEXT | |
| status | TEXT | `draft`, `published`, `archived` |
| created_at / updated_at | TIMESTAMPTZ | |

**Indexes:** `category_id`, `instructor_id`, `status`, unique `slug`

### lessons

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| course_id | UUID FK → courses | ON DELETE CASCADE |
| title | TEXT | |
| content | TEXT / JSON | Content model can evolve |
| position | INT | Ordering within course |
| created_at / updated_at | TIMESTAMPTZ | |

**Unique:** `(course_id, position)`  
**Indexes:** `course_id`

### enrollments

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID FK → users | |
| course_id | UUID FK → courses | |
| status | TEXT | `active`, `completed`, `cancelled` |
| enrolled_at | TIMESTAMPTZ | |
| completed_at | TIMESTAMPTZ | Nullable |

**Unique:** `(user_id, course_id)`  
**Indexes:** `course_id`, `status`

### learning_progress

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| enrollment_id | UUID FK → enrollments | ON DELETE CASCADE |
| lesson_id | UUID FK → lessons | |
| status | TEXT | `not_started`, `in_progress`, `completed` |
| progress_percent | INT | 0–100 |
| last_viewed_at | TIMESTAMPTZ | |
| completed_at | TIMESTAMPTZ | Nullable |

**Unique:** `(enrollment_id, lesson_id)`  
**Indexes:** `lesson_id`, `status`

### instructor_applications (Phase 5A — migrated)

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID FK → users | Applicant; ON DELETE RESTRICT |
| qualifications | TEXT | |
| experience | TEXT | |
| motivation | TEXT | |
| status | ENUM | `PENDING`, `APPROVED`, `REJECTED` |
| reviewed_by_id | UUID FK → users | Nullable until reviewed |
| reviewed_at | TIMESTAMPTZ | Nullable until reviewed |
| review_notes | TEXT | Nullable |
| created_at / updated_at | TIMESTAMPTZ | |

**DB constraints (init migration)**

- Partial unique index: at most one `PENDING` row per `user_id`
- Check: `reviewed_by_id IS NULL OR reviewed_by_id <> user_id`

**Lifecycle (NestJS `InstructorApplicationsModule`)**

- Students with verified email submit via `POST /instructor-applications`
- Admins list/filter/paginate and approve/reject under `/admin/instructor-applications`
- Approval uses a transaction: claim `PENDING` via `updateMany` + set `users.role = INSTRUCTOR`
- Rejection records reviewer/timestamp/notes and leaves role as `STUDENT`
- Concurrent reviews conflict when the pending claim updates zero rows

## Integrity rules (application + DB)

1. Password hashes never returned by API queries.
2. Refresh tokens stored hashed only.
3. Lesson progress must reference a lesson in the enrolled course (enforce in service; optional DB trigger later).
4. OAuth linking must follow verified-email rules in [authentication-architecture.md](./authentication-architecture.md).
5. Soft-delete is not required initially; use `status` fields where archival is needed.
6. Public registration assigns `student` only; never accept client-supplied roles.
7. Instructor elevation requires an approved `instructor_applications` row reviewed by a different admin user.

## Prisma notes (future)

- Single `schema.prisma` under `backend/prisma/`.
- Migrations owned by backend only.
- Use Prisma enums or Postgres enums for stable status/role codes when implemented.

## Phase 4A status (identity & auth)

Implemented in `backend/prisma/schema.prisma` and migration `20261205084452_init_identity_auth`:

| Model | Table |
|-------|-------|
| `User` | `users` |
| `OAuthAccount` | `oauth_accounts` |
| `OAuthState` | `oauth_states` (Phase 4C.1 migration `20261205101500_oauth_state_replay_protection`) |
| `EmailVerificationToken` | `email_verification_tokens` (Phase 4D) |
| `PasswordResetToken` | `password_reset_tokens` (Phase 4D) |
| `RefreshSession` | `refresh_sessions` |
| `InstructorApplication` | `instructor_applications` |

Phase 4D also adds `users.token_version` (integer, default 0) for access-JWT invalidation after password reset/change.

**Role modeling note:** Phase 4A uses a single `UserRole` enum on `users.role` (`ADMIN` \| `INSTRUCTOR` \| `STUDENT`) for a simpler auth foundation. The earlier multi-role `user_roles` / `permissions` design remains a documented future option if instructors must concurrently retain an explicit student role row. Until then, NestJS treats `INSTRUCTOR` as elevated and still eligible for learning flows as product requires.

**SQL-only constraints in the migration**

- Partial unique index: one `PENDING` application per `user_id`
- Check: `reviewed_by_id IS NULL OR reviewed_by_id <> user_id` (no self-review)

## Phase 5 status (course domain)

Implemented in migration `20261207140000_course_domain_phase5`:

| Model | Table |
|-------|-------|
| `CourseCategory` | `course_categories` |
| `Course` | `courses` |
| `CourseSection` | `course_sections` |
| `CourseLesson` | `course_lessons` |
| `Enrollment` | `enrollments` |
| `LessonProgress` | `lesson_progress` |
| `AuditLog` | `audit_logs` |

**Key constraints**

- Unique course slug; unique category name/slug
- Unique `(course_id, position)` for sections; unique `(section_id, position)` for lessons
- Unique `(student_id, course_id)` enrollments
- Unique `(enrollment_id, lesson_id)` progress
- Check: course `reviewed_by_id` cannot equal `instructor_id`
- Category delete is restricted while courses reference it (app soft-deactivates)

**Moderation policy:** editable in `DRAFT`/`REJECTED` only; `PUBLISHED` edits require unpublish → re-submit → admin approve (ADR-013).

## Payments, exams, featured instructors

Migration `20261217120000_payments_exams_featured`:

| Model | Notes |
|-------|-------|
| `PaymentRequest` | KPay screenshot proof; admin approve creates `Enrollment` with `assignedById` |
| `Exam` / `ExamQuestion` / `ExamAttempt` / `ExamAnswer` / `ExamProctorEvent` | Timed exams with meeting URL proctoring and focus/tab/fullscreen telemetry |
| `User` profile | `headline`, `bio`, `avatarUrl`, `isFeatured`, `featuredOrder` for homepage featuring |

Paid courses (`price > 0`) block self-enroll (`PAYMENT_REQUIRED`). Free courses still self-enroll.
