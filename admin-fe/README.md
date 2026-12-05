# admin-fe

Next.js admin console for the LMS monorepo.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS v4
- Shadcn UI
- ESLint

## Port

`http://localhost:3000`

## Scripts

```bash
pnpm --filter admin-fe dev
pnpm --filter admin-fe build
pnpm --filter admin-fe typecheck
pnpm --filter admin-fe lint
```

From repo root: `pnpm dev:admin`

## Auth (Phase 4F)

Same NestJS cookie session authority as `client-fe`. **No public admin registration.**

| Route group | Routes | Access |
|-------------|--------|--------|
| `(auth)` | `/login`, recovery, `/unauthorized`, `/auth/callback` | Public |
| `(console)` | Dashboard, users, courses, `/instructor-applications` (live API), `/profile*` | `ADMIN` only (UX guard) |

Non-admin authenticated users are redirected to `/unauthorized` after login/OAuth. NestJS still enforces RBAC on APIs.

Configure `NEXT_PUBLIC_API_BASE_URL`. Backend CORS must allow `http://localhost:3000`.

## Architecture

See [frontend-architecture.md](../docs/architecture/frontend-architecture.md) and [authentication-architecture.md](../docs/architecture/authentication-architecture.md).
