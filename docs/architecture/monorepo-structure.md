# Monorepo Structure

## Why a monorepo

Admin UI, client UI, and API evolve together (shared domain language, coordinated releases, single PR for cross-cutting changes). A monorepo keeps those boundaries visible while allowing independent run commands.

## Workspace tooling: pnpm workspaces

**Chosen:** pnpm workspaces without Turborepo.

**Why pnpm**

- Strict `node_modules` isolation reduces phantom dependency bugs.
- Efficient disk usage via content-addressable store.
- Native `workspace:` protocol when shared packages appear later.
- Low ceremony for three apps.

**Why not Turborepo / Nx yet**

There is no multi-package build graph, shared library pipeline, or CI caching need. Adding them now would be speculative complexity. Revisit when shared packages or slow CI justify task orchestration.

## Root layout

```text
lms-mono/
  admin-fe/                 # Admin Next.js app (placeholder until scaffolded)
  client-fe/                # Client Next.js app (placeholder until scaffolded)
  backend/                  # NestJS API (placeholder until scaffolded)
  docs/                     # Architecture and engineering docs
  .cursor/                  # Rules and agent skills
  package.json              # Private workspace root
  pnpm-workspace.yaml       # Workspace membership
  docker-compose.yml        # Local development services
  .env.example              # Documented env vars (no secrets)
  .gitignore
  README.md
  AGENTS.md
```

## Workspace membership

```yaml
# pnpm-workspace.yaml
packages:
  - "admin-fe"
  - "client-fe"
  - "backend"
```

## Shared packages policy

No `packages/` directory until there is genuine shared code (for example duplicated DTO types or a design-system package). Prefer copying lightly or documenting contracts in the API OpenAPI until duplication is painful.

## Independence rules

- Each app owns its dependencies and scripts.
- Frontends must not import backend source directly.
- Backend must not import frontend source.
- Cross-app contracts are HTTP/OpenAPI (and later optional shared types packages).

## Local development ports (convention)

| Service | Port |
|---------|------|
| admin-fe | 3000 |
| client-fe | 3001 |
| backend | 4000 |
| PostgreSQL | 5432 |
