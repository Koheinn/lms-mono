# backend

NestJS REST API for the LMS monorepo (Prisma + PostgreSQL).

## Stack

- NestJS + TypeScript
- Prisma ORM
- PostgreSQL (Docker Compose)
- Swagger / OpenAPI at `/api/v1/docs` (non-production)

## Status

- NestJS bootstrap, config validation, `/api/v1`, Swagger, health check
- **Phase 4A–4D:** Identity schema, password auth, OAuth login, email verification / password recovery
- **Phase 4E:** Authenticated OAuth link/unlink, profile (`/users/me`), session list/revoke, reauth cookie
- **Phase 5A:** Instructor applications (student submit + admin approve/reject with atomic role elevation)

## Prerequisites

1. Node.js 22+
2. pnpm (see root `packageManager`)
3. Docker Compose PostgreSQL running: `pnpm docker:postgres` from repo root
4. Root `.env` copied from `.env.example`
5. For real OAuth login: create Google/Meta apps and replace placeholder client IDs/secrets (never commit real secrets)

## Scripts

From repo root:

```bash
pnpm --filter backend dev
pnpm --filter backend build
pnpm --filter backend test
pnpm --filter backend prisma:validate
pnpm --filter backend prisma:generate
```

## Auth endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/auth/register` | Student registration |
| POST | `/api/v1/auth/login` | Email/password login (sets cookies + `lms_reauth`) |
| POST | `/api/v1/auth/refresh` | Rotate refresh + access cookies |
| POST | `/api/v1/auth/logout` | Revoke current refresh session |
| POST | `/api/v1/auth/logout-all` | Revoke all sessions (authenticated) |
| POST | `/api/v1/auth/reauth` | Step-up password check → refresh `lms_reauth` |
| GET | `/api/v1/auth/me` | Current user (auth DTO) |
| GET | `/api/v1/users/me` | Profile + linked providers + `hasPassword` |
| PATCH | `/api/v1/users/me` | Update display name only |
| GET | `/api/v1/auth/sessions` | List active sessions (safe metadata) |
| DELETE | `/api/v1/auth/sessions/:sessionId` | Revoke one owned session |
| DELETE | `/api/v1/auth/sessions` | Revoke other sessions (keep current) |
| GET | `/api/v1/auth/google?app=client\|admin` | Start Google OAuth login |
| GET | `/api/v1/auth/google/callback` | Google callback (login **or** link via state intent) |
| GET | `/api/v1/auth/facebook?app=client\|admin` | Start Facebook OAuth login |
| GET | `/api/v1/auth/facebook/callback` | Facebook callback (login **or** link) |
| POST | `/api/v1/auth/oauth/:provider/link` | Start authenticated link (requires `lms_reauth`) |
| GET | `/api/v1/auth/oauth/accounts` | List linked providers |
| DELETE | `/api/v1/auth/oauth/accounts/:provider` | Unlink provider |
| POST | `/api/v1/auth/email/verify/request` | Request verification email |
| POST | `/api/v1/auth/email/verify/confirm` | Confirm verification token |
| POST | `/api/v1/auth/email/verify/resend` | Resend verification (authenticated) |
| POST | `/api/v1/auth/password/forgot` | Password reset request |
| POST | `/api/v1/auth/password/reset` | Reset password with token |
| POST | `/api/v1/auth/password/change` | Authenticated password change |
| POST | `/api/v1/instructor-applications` | Student submit (verified email) |
| GET | `/api/v1/instructor-applications/me` | Latest application for current user |
| GET | `/api/v1/admin/instructor-applications` | Admin list (status + pagination) |
| GET | `/api/v1/admin/instructor-applications/:id` | Admin detail |
| POST | `/api/v1/admin/instructor-applications/:id/approve` | Approve + elevate to INSTRUCTOR |
| POST | `/api/v1/admin/instructor-applications/:id/reject` | Reject (role unchanged) |
| GET | `/api/v1/health` | App + database health |
| GET | `/api/v1/docs` | Swagger UI (non-production) |

OAuth success redirects never include access or refresh tokens in the URL. Sessions use HTTP-only cookies (`lms_access`, `lms_refresh`, `lms_reauth`, `lms_oauth_state`).

## Environment

See repository root [`.env.example`](../.env.example) for JWT, cookie, CORS, OAuth, and email placeholders.

## Architecture references

- [Backend architecture](../docs/architecture/backend-architecture.md)
- [Authentication architecture](../docs/architecture/authentication-architecture.md)
- [API architecture](../docs/architecture/api-architecture.md)
- [Database design](../docs/architecture/database-design.md)
