# AGENTS.md — AI Engineering Guide

This repository is developed with AI assistance (Cursor). Agents must follow this file and the linked docs.

## Before changing code

1. Read the relevant docs under `docs/architecture/` and `docs/decisions/architecture-decisions.md`.
2. Inspect existing files; do not invent parallel structures.
3. Prefer a short plan for multi-file or architectural work.
4. Stay within the approved stack (Next.js, NestJS, Prisma, PostgreSQL, pnpm, Docker Compose).

## Hard constraints

- Do **not** replace approved technologies without human approval.
- Do **not** invent OAuth credentials or commit secrets / `.env`.
- Do **not** scaffold or implement features beyond the requested scope.
- Do **not** add Turborepo, shared packages, or extra infra without documenting need and getting approval.
- Do **not** auto-link accounts based solely on unverified emails.
- Do **not** claim tests passed unless they were actually run.

## Source of truth

| Topic | Document |
|-------|----------|
| System map | `docs/architecture/system-overview.md` |
| Monorepo | `docs/architecture/monorepo-structure.md` |
| Backend | `docs/architecture/backend-architecture.md` |
| Frontend | `docs/architecture/frontend-architecture.md` |
| API | `docs/architecture/api-architecture.md` |
| Database | `docs/architecture/database-design.md` |
| Auth | `docs/architecture/authentication-architecture.md` |
| Docker | `docs/architecture/docker-strategy.md` |
| ADRs | `docs/decisions/architecture-decisions.md` |
| Coding | `docs/engineering/coding-standards.md` |
| Workflow | `docs/engineering/development-workflow.md` |

## Cursor configuration

- Rules: `.cursor/rules/*.mdc` (persistent conventions)
- Skills: `.cursor/skills/*/SKILL.md` (task workflows)

Rules stay short; detailed rationale lives in `docs/`. Skills should link to docs rather than duplicate them.

## Expected agent behavior

- Understand before editing
- Plan before large implementations
- Follow modular / feature-based layouts
- Minimize dependencies
- Review auth, cookies, and env handling for security
- Run appropriate tests when implementation exists
- Report modified files and key decisions in the final response

## Current phase

Phases 1–5 (identity/auth, instructor applications, categories, courses, curriculum, free enrollment, learning progress, and admin platform management) are in place.

Do **not** implement payments, coupons, subscriptions, paid checkout, or multi-role RBAC tables unless explicitly asked.
