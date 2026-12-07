# lms-mono

Production-oriented Learning Management System monorepo.

## Applications

| Path | Purpose |
|------|---------|
| `admin-fe/` | Admin dashboard (Next.js) |
| `client-fe/` | Learner + instructor application (Next.js) |
| `backend/` | REST API (NestJS + Prisma + PostgreSQL) |

## Stack

- **Frontends:** Next.js, TypeScript, Tailwind CSS, Shadcn UI
- **Backend:** NestJS, TypeScript, Prisma, PostgreSQL
- **Auth:** Email/password, Google OAuth 2.0, Facebook OAuth 2.0 (NestJS authority; HTTP-only cookies)
- **Workspace:** pnpm workspaces
- **Local infra:** Docker Compose (PostgreSQL)

## Current status

- **Phases 1–4:** Auth, sessions, OAuth, profile/security
- **Phase 5A:** Instructor applications (student submit + admin review)
- **Phase 5B–G:** Categories, course moderation, curriculum, free enrollment, learning progress, admin platform management
- Payments, coupons, and subscriptions are **not** implemented

## Documentation

Start here:

- [System overview](docs/architecture/system-overview.md)
- [API architecture](docs/architecture/api-architecture.md)
- [Authentication architecture](docs/architecture/authentication-architecture.md)
- [Database design](docs/architecture/database-design.md)
- [Docker strategy](docs/architecture/docker-strategy.md)
- [Architecture decisions](docs/decisions/architecture-decisions.md)
- [Development workflow](docs/engineering/development-workflow.md)
- [AGENTS.md](AGENTS.md) — guidance for AI-assisted development

## Quick start

```bash
cp .env.example .env
# Edit .env with local-only values — never commit it

pnpm install
pnpm docker:postgres
pnpm prisma:generate
pnpm prisma:migrate:deploy
pnpm dev:backend
pnpm dev:admin
pnpm dev:client
```

| App | URL |
|-----|-----|
| Admin | http://localhost:3000 |
| Client | http://localhost:3001 |
| API health | http://localhost:4000/api/v1/health |
| Swagger | http://localhost:4000/api/v1/docs |

## Security

- Never commit `.env` or real OAuth/client secrets.
- Use placeholders from `.env.example` until developer consoles are configured.
- Auth design: [authentication-architecture.md](docs/architecture/authentication-architecture.md)

## License

Proprietary / TBD.
