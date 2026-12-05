# Frontend Architecture

## Stack

Both `admin-fe` and `client-fe` use:

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Shadcn UI

## Why App Router

App Router is the current Next.js default for layouts, nested routing, server/client component boundaries, and route-level organization. Feature folders keep domain logic discoverable as the apps grow.

## Application responsibilities

### admin-fe

- Admin dashboard
- User, instructor, course, lesson, and enrollment management
- Instructor application review (approve / reject)
- Reports and LMS configuration
- Admin-only routes protected by role checks (no public admin signup UI)

### client-fe

- Student registration and login (email/password + OAuth)
- Instructor application submission (authenticated students)
- Course browsing and details
- Enrollment and lesson learning UI
- Learning progress and student profile

## Phase 3–4F UI status

Both apps share indigo design tokens and Shadcn `base-nova` components.

| App | Dev port | Surfaces |
|-----|----------|----------|
| `admin-fe` | 3000 | Auth routes (`/login`, recovery, OAuth callback), admin-only console shell, profile/security |
| `client-fe` | 3001 | Marketing pages + student auth + `/instructor/apply` |

Design conventions: [frontend-design-conventions.md](../engineering/frontend-design-conventions.md).

## Recommended folder shape

```text
admin-fe/   (same pattern for client-fe/)
  app/                      # routes, layouts, loading/error boundaries
  features/                 # domain UI (add as features are implemented)
  components/               # shared UI primitives (incl. Shadcn)
  lib/                      # API client, auth helpers, utils
  hooks/
```

## Feature-based organization

Colocate UI, hooks, and API calls by domain under `features/<domain>/`. Routes in `app/` stay thin and compose feature components.

## Reuse strategy

- Reuse within an app via `components/` and `features/`.
- Do **not** create a shared UI package until both apps share non-trivial identical components.
- Shadcn components are generated per app initially.

## Auth on the frontend

- NestJS owns sessions and tokens. Both apps use mirrored `lib/api/*` + `features/auth/*` (no shared package).
- Browser `fetch` uses `credentials: 'include'`; expired access JWTs trigger one refresh retry.
- `AuthProvider` loads `GET /auth/me` on mount (loading / authenticated / unauthenticated).
- Client: `RequireAuth` for `/profile` and `/profile/security`.
- Admin: `(console)` layout wraps pages in `RequireAdmin` (must be `role === ADMIN`); public auth lives under `(auth)`.
- OAuth: top-level navigate to Nest `GET /auth/google|facebook?app=`; callbacks land on `/auth/callback` / `/auth/error`.
- Never store access or refresh tokens in `localStorage` / `sessionStorage`.

## Environment

Each frontend needs its own public API base URL and OAuth redirect origins (documented in `.env.example`). Secrets that belong on the server stay on the backend.

## Related documents

- [Authentication architecture](./authentication-architecture.md)
- [API architecture](./api-architecture.md)
- [Monorepo structure](./monorepo-structure.md)
