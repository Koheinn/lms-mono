# System Overview

## Purpose

`lms-mono` is a production-oriented Learning Management System delivered as a monorepo with three independently runnable applications and a shared PostgreSQL database.

## Applications

| Application | Role |
|-------------|------|
| `admin-fe` | Administrative console for users, instructors, courses, lessons, enrollments, reports, and LMS configuration |
| `client-fe` | Learner-facing experience for registration, browsing, enrollment, lessons, and progress |
| `backend` | NestJS REST API: authentication, authorization, business logic, and data access |

## High-level architecture

```text
┌─────────────┐     ┌─────────────┐
│  admin-fe   │     │  client-fe  │
│  Next.js    │     │  Next.js    │
└──────┬──────┘     └──────┬──────┘
       │  HTTPS + cookies  │
       └─────────┬─────────┘
                 ▼
          ┌────────────┐
          │  backend   │
          │  NestJS    │
          │  REST API  │
          └─────┬──────┘
                │
                ▼
          ┌────────────┐
          │ PostgreSQL │
          └────────────┘
```

## Design principles

1. **Single API authority** — Both frontends call NestJS. Business rules and auth live in the backend, not duplicated across UIs.
2. **Independent deployability** — Each app has its own runtime, Dockerfile (future), and environment. Shared packages are introduced only when duplication is real.
3. **Security by default** — HTTP-only cookies, rotating refresh tokens, RBAC guards, validated DTOs, and no secrets in source control.
4. **TypeScript end-to-end** — Shared language and tooling reduce context switching and improve maintainability.
5. **Document before scaffolding** — Architecture and conventions are agreed in `docs/` before application code lands.

## Identity and onboarding (product rules)

| Concern | Rule |
|---------|------|
| Public registration | Students only (`client-fe`); email/password + Google/Facebook OAuth |
| Default role | Always `student`, assigned by NestJS — never from client input |
| Instructor access | Student applies → admin reviews → `instructor` role on approval only |
| Admin accounts | No public signup; trusted provisioning only |
| Authorization | Enforced exclusively in NestJS |
| Account linking | Authenticated OAuth link/unlink only — never email-only auto-link |
| Frontend auth | Both Next apps use Nest cookie sessions (`credentials: 'include'`); UX route guards only |
| Instructor onboarding | Student submits application → admin approves/rejects; approval sets `User.role` to `INSTRUCTOR` |

Details: [authentication-architecture.md](./authentication-architecture.md), [database-design.md](./database-design.md).

## Technology stack (approved)

- Frontend: Next.js (App Router), TypeScript, Tailwind CSS, Shadcn UI
- Backend: NestJS, TypeScript, Prisma, PostgreSQL
- Auth: Email/password, Google OAuth 2.0, Facebook OAuth 2.0
- Infra (local): Docker Compose
- Workspace: pnpm workspaces (Turborepo deferred)

## Related documents

- [Monorepo structure](./monorepo-structure.md)
- [Backend architecture](./backend-architecture.md)
- [Frontend architecture](./frontend-architecture.md)
- [API architecture](./api-architecture.md)
- [Database design](./database-design.md)
- [Authentication architecture](./authentication-architecture.md)
- [Docker strategy](./docker-strategy.md)
- [Architecture decisions](../decisions/architecture-decisions.md)
