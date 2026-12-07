# Architecture Decisions

This log records significant decisions, alternatives considered, and why the chosen option won. Decisions below are **approved** unless marked otherwise.

## ADR-001: pnpm workspaces without Turborepo

**Status:** Accepted

**Context:** Three apps need coordinated development without premature build orchestration.

**Decision:** Use pnpm workspaces. Do not add Turborepo or Nx yet.

**Alternatives:** npm workspaces, Yarn Berry, Turborepo, Nx.

**Rationale:** pnpm gives strict dependency isolation and efficient installs with minimal tooling. Turborepo/Nx add value when many packages and CI caching matter; that is not true at foundation.

## ADR-002: Prisma as PostgreSQL ORM

**Status:** Accepted

**Context:** NestJS needs a typed, migration-friendly data layer.

**Decision:** Prisma.

**Alternatives:** TypeORM, MikroORM, raw `pg`.

**Rationale:** Strong TypeScript client, first-class migrations, clear schema-as-code. TypeORM’s Nest integration is mature but offers weaker end-to-end typing for this team’s priorities.

## ADR-003: NestJS as authentication authority

**Status:** Accepted

**Context:** Two Next.js apps must share login, OAuth, and roles.

**Decision:** All auth flows terminate on NestJS. Frontends consume session via HTTP-only cookies and `/auth/me`.

**Alternatives:** NextAuth in each frontend; Auth0/Clerk as IdP.

**Rationale:** Single policy point for RBAC, account linking, and token rotation. Avoids diverging session logic between admin and client apps. External IdPs remain optional later.

## ADR-004: HTTP-only cookies + rotating refresh tokens

**Status:** Accepted

**Context:** Need secure browser sessions without exposing tokens to XSS-prone storage.

**Decision:** Short-lived access JWT in HTTP-only cookie; opaque rotating refresh token (hashed in DB); reuse detection; logout-all support.

**Alternatives:** Bearer JWT in memory/localStorage; server-only opaque sessions without JWT access tokens.

**Rationale:** Mitigates XSS token theft vs localStorage. Rotation + reuse detection limits stolen refresh token impact. Access JWT keeps authorization checks efficient.

## ADR-005: Initial RBAC roles

**Status:** Accepted

**Decision:** Roles `admin`, `instructor`, `student` with a permissions table for finer grants.

**Rationale:** Covers LMS personas without inventing a complex ABAC system on day one.

## ADR-006: Defer shared packages directory

**Status:** Accepted

**Decision:** No `packages/` until real shared code exists.

**Rationale:** Independent maintainability and less premature abstraction. OpenAPI remains the cross-app contract initially.

## ADR-007: REST + OpenAPI versioning

**Status:** Accepted

**Decision:** NestJS REST under `/api/v1` with Swagger/OpenAPI, consistent response envelopes, DTO validation, and guard-based authz.

**Alternatives:** GraphQL, tRPC.

**Rationale:** Fits NestJS ecosystem, clear for multi-client consumption, excellent documentation via Swagger.

## ADR-008: Docker Compose for local development

**Status:** Accepted

**Decision:** Compose focuses on local Postgres (+ future app services). Production compose/orchestration is separate and deferred.

**Rationale:** Fast local onboarding without pretending Compose is the production platform.

## ADR-009: Student-only public registration

**Status:** Accepted

**Context:** Need clear boundaries so privileged roles are not self-assigned.

**Decision:** Public registration (email/password and OAuth) creates **student** accounts only. NestJS assigns the role; clients cannot submit roles. No public admin registration.

**Alternatives:** Multi-role signup forms; open instructor self-signup.

**Rationale:** Least privilege at account creation; reduces privilege-escalation bugs and abuse.

## ADR-010: Instructor applications with admin review

**Status:** Accepted

**Context:** Instructors need a controlled path from learner accounts without exposing admin tooling publicly.

**Decision:** Authenticated students submit an `instructor_applications` record (`pending` / `approved` / `rejected`). Only admins review; approval assigns `instructor`. Rejections keep `student`. Reviews are auditable (`reviewed_by`, `reviewed_at`, notes). Self-review is forbidden.

**Alternatives:** Instant instructor self-upgrade; manual DB role edits only.

**Rationale:** Auditable workflow, clear RBAC boundaries, and safe elevation without public admin signup.

## ADR-011: Single role enum for Phase 4A identity schema

**Status:** Accepted (Phase 4A)

**Context:** Auth tables needed before endpoints; earlier docs preferred `user_roles` join tables for multi-role users.

**Decision:** Ship `User.role` as a PostgreSQL/Prisma enum (`ADMIN`, `INSTRUCTOR`, `STUDENT`) for the initial identity schema. Defer `roles` / `permissions` / `user_roles` tables until finer-grained RBAC is required.

**Alternatives:** Full RBAC join tables from day one; PostgreSQL enum array on users.

**Rationale:** Matches Phase 4A scope, keeps migrations small, and is enough for student registration + instructor elevation. Revisit multi-role if product requires concurrent explicit student + instructor role rows.

## ADR-012: OAuth login vs link via state intent (shared callbacks)

**Status:** Accepted (Phase 4E)

**Context:** Authenticated account linking must not be reachable from a normal login callback, but Google/Facebook apps register fixed redirect URIs.

**Decision:** Reuse `/api/v1/auth/google/callback` and `/facebook/callback`. Signed OAuth state carries `intent: login | link`. For `link`, bind `linkUserId` only in the HTTP-only private state cookie (not the public `state` query param). Login intent never creates OAuthAccount rows for an already-authenticated user; link intent never issues a new login session.

**Alternatives:** Separate link callback URLs (extra provider redirect registration); email-only auto-link.

**Rationale:** Preserves existing redirect URIs, keeps CSRF/replay controls, and hard-separates login from linking.

## ADR-013: Published course edits require re-review

**Status:** Accepted (Phase 5)

**Context:** Instructors need to fix published content without silently bypassing admin moderation.

**Decision:** Instructors may edit metadata/curriculum only while a course is `DRAFT` or `REJECTED`. `PUBLISHED` courses must be unpublished to `DRAFT` (clears `publishedAt`) before edits; re-publication requires admin approval again. `PENDING_REVIEW` courses may be withdrawn to `DRAFT` but not edited while pending. Admins cannot approve/reject their own instructor courses.

**Alternatives:** Allow silent published edits; versioned published snapshots with pending draft side-cars.

**Rationale:** Keeps moderation honest with a simple state machine; versioning can be added later if needed.

## ADR-014: Free-only enrollments in Phase 5

**Status:** Accepted (Phase 5)

**Context:** Learning flows need enrollments and progress before payments.

**Decision:** Course `price` is forced to `0.00`. Only `STUDENT` accounts may enroll in `PUBLISHED` courses. Unique `(studentId, courseId)`. No checkout, coupons, or subscriptions.

**Alternatives:** Stub paid checkout; skip enrollments until payments.

**Rationale:** Unlocks curriculum access and progress without introducing payment risk or PCI scope.
