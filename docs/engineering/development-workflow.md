# Development Workflow

## Prerequisites (planned)

- Node.js 22 LTS (see root `package.json` `engines`)
- pnpm (via Corepack: `corepack enable`)
- Docker Desktop (for PostgreSQL)
- Git

## First-time setup (after apps are scaffolded)

1. Clone the repository.
2. Copy `.env.example` to `.env` and fill local values (never commit `.env`).
3. Start Postgres: `docker compose up -d postgres`.
4. Install dependencies: `pnpm install` from repo root.
5. Run migrations / generate Prisma client (backend — when available).
6. Start apps in separate terminals:
   - `pnpm --filter backend dev`
   - `pnpm --filter admin-fe dev`
   - `pnpm --filter client-fe dev`

Foundation phase: app scripts do not exist yet; use Compose for Postgres only.

## Environment variables

- Contract lives in `.env.example`.
- Local overrides in `.env` (gitignored).
- Docker Compose reads env for Postgres credentials; use non-production local values only.

See also [docker-strategy.md](../architecture/docker-strategy.md).

## AI-assisted workflow (Cursor)

1. Read `AGENTS.md` and relevant `docs/architecture/*`.
2. Apply `.cursor/rules` and invoke skills under `.cursor/skills` when specialized.
3. Plan before implementing; respect approved stack and ADRs.
4. Prefer minimal diffs; report files changed and decisions made.

## Definition of done (implementation phases)

- Types check / lint pass for touched apps.
- Security-sensitive paths reviewed (auth, cookies, env).
- Docs updated when architecture or conventions change.
- No secrets committed.
