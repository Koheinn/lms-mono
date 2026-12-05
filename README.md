# lms-mono

Production-oriented Learning Management System monorepo.

## Applications

| Path | Purpose |
|------|---------|
| `admin-fe/` | Admin dashboard (Next.js) — not scaffolded yet |
| `client-fe/` | Learner application (Next.js) — not scaffolded yet |
| `backend/` | REST API (NestJS + Prisma + PostgreSQL) — not scaffolded yet |

## Stack

- **Frontends:** Next.js, TypeScript, Tailwind CSS, Shadcn UI
- **Backend:** NestJS, TypeScript, Prisma, PostgreSQL
- **Auth:** Email/password, Google OAuth 2.0, Facebook OAuth 2.0 (NestJS authority; HTTP-only cookies)
- **Workspace:** pnpm workspaces
- **Local infra:** Docker Compose (PostgreSQL)

## Current status

- Architecture documentation, Cursor rules/skills, and Docker Compose for PostgreSQL
- **Phase 1:** `backend/` NestJS foundation (config, Prisma connectivity, health, Swagger)
- **Phase 2–3:** `admin-fe` and `client-fe` Next.js apps with indigo LMS UI (mock data)
- **Phase 4A:** Prisma identity/auth schema migrated (users, OAuth, refresh sessions, instructor applications)
- Auth HTTP endpoints, OAuth callbacks, and course-domain models are **not** implemented yet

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
