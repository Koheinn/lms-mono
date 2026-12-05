# client-fe

Next.js learner-facing application for the LMS monorepo.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS v4
- Shadcn UI
- ESLint

## Port

`http://localhost:3001`

## Scripts

```bash
pnpm --filter client-fe dev
pnpm --filter client-fe build
pnpm --filter client-fe typecheck
pnpm --filter client-fe lint
```

From repo root: `pnpm dev:client`

## Auth (Phase 4F)

Uses the NestJS API with HTTP-only cookies (`credentials: 'include'`). No tokens in `localStorage`.

| Route | Access |
|-------|--------|
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Public |
| `/auth/callback`, `/auth/error` | OAuth return URLs |
| `/profile`, `/profile/security` | Authenticated (UX guard) |
| `/instructor/apply` | Authenticated students apply for instructor access |

Configure `NEXT_PUBLIC_API_BASE_URL` (see `.env.example`). CORS origins on the backend must include `http://localhost:3001`.

## Architecture

See [frontend-architecture.md](../docs/architecture/frontend-architecture.md) and [authentication-architecture.md](../docs/architecture/authentication-architecture.md).
