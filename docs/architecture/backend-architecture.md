# Backend Architecture

## Stack

NestJS + TypeScript + Prisma + PostgreSQL.

## Goals

- Modular by business domain
- Clear controller → service → data access boundaries
- Centralized configuration and environment handling
- Security-conscious defaults (guards, validation, no leaked secrets)

## Domain modules (planned)

| Module | Responsibility |
|--------|----------------|
| `AuthModule` | Registration, login, logout, OAuth, sessions, token refresh |
| `UsersModule` | User profiles and admin user management |
| `InstructorApplicationsModule` | Student apply + admin review / role elevation |
| `RolesModule` | Roles, permissions, assignments (deferred; single `User.role` enum in use) |
| `CategoriesModule` | Course categories |
| `CoursesModule` | Course CRUD and publishing |
| `LessonsModule` | Lessons within courses |
| `EnrollmentsModule` | Enrollment lifecycle |
| `ProgressModule` | Lesson/course learning progress |

Cross-cutting modules (planned): `PrismaModule`, `ConfigModule`, shared filters/interceptors.

## Recommended folder shape (future scaffold)

```text
backend/
  src/
    main.ts
    app.module.ts
    config/
    common/                 # filters, interceptors, decorators, utils
    modules/
      auth/
      users/
      roles/
      categories/
      courses/
      lessons/
      enrollments/
      progress/
    prisma/
  prisma/
    schema.prisma           # added when DB work begins
  test/
```

## Separation of concerns

- **Controllers** — HTTP mapping, Swagger decorators, thin.
- **Services** — Business rules and orchestration.
- **Prisma** — Persistence only; no business rules in generated client usage beyond queries.
- **DTOs** — Input/output contracts with `class-validator` (or equivalent) validation.
- **Guards** — Authentication and authorization at the route boundary.

## Configuration

- Nest `ConfigModule` loads environment variables.
- Validate required env at boot (fail fast).
- Never commit `.env`; use `.env.example` as the contract.

## Persistence

Prisma is the approved ORM. Phase 1 configures Prisma Client and PostgreSQL connectivity with an empty domain schema (datasource + generator only). LMS tables and migrations remain deferred until a later phase. See [database-design.md](./database-design.md).

## Implementation notes

Implemented under `backend/`:

- NestJS bootstrap with centralized `ConfigModule` + env validation
- Global prefix `api/v1`, validation pipe, response envelope interceptor, HTTP exception filter
- Global `PrismaModule` / `PrismaService`
- Health module: `GET /api/v1/health`
- Swagger UI at `/api/v1/docs` when `NODE_ENV !== production`
- **Phase 4A:** Prisma identity models + migration `init_identity_auth` (users, OAuth accounts, refresh sessions, instructor applications)

Not implemented yet: Auth/OAuth HTTP endpoints, RBAC guards, LMS course domain modules.

## API surface

REST + OpenAPI/Swagger. See [api-architecture.md](./api-architecture.md).

## Auth integration

NestJS is the authentication authority for both frontends. See [authentication-architecture.md](./authentication-architecture.md).
