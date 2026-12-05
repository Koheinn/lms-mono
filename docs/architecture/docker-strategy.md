# Docker Strategy

## Scope

Docker Compose is for **local development**. Production deployment topology (managed Postgres, reverse proxy, orchestrators) will be defined separately later.

## Services

| Service | Role now | Role later |
|---------|----------|------------|
| `postgres` | Active — local database | Still useful for local; prod uses managed DB |
| `backend` | Commented placeholder | NestJS with hot reload volume mounts |
| `admin-fe` | Commented placeholder | Next.js admin with hot reload |
| `client-fe` | Commented placeholder | Next.js client with hot reload |

## PostgreSQL

- Image: `postgres:16-alpine`
- Credentials and database name come from Compose environment defaults or a local `.env` (see `.env.example`). Compose does not require `.env` to start with defaults.
- **Persistent volume:** `postgres_data` → `/var/lib/postgresql/data`
- **Health check:** `pg_isready` against configured user/database
- Published port: host `${POSTGRES_PORT:-5432}` → container `5432`
- Apps (when running on host) connect via `localhost`; containers will use hostname `postgres` on the Compose network

## Networking

- Bridge network `lms_net` connects Compose services.
- Service DNS names (`postgres`, future `backend`, etc.) resolve inside the network.
- Browser traffic to frontends/API uses published localhost ports, not internal DNS.

## Environment variables

- Compose reads `.env` for interpolation and `postgres.env_file`.
- Never commit `.env`.
- Do not hard-code production passwords in `docker-compose.yml`.

## Development hot reloading (future app containers)

When Dockerfiles exist:

- Mount source directories into containers.
- Anonymous volumes for `node_modules` / `.next` avoid host/container binary clashes.
- Prefer running Node apps on the host with Compose-only Postgres during early development if that is faster for the team.

## Production configuration (future)

Expected separate artifacts (not created now):

- `Dockerfile` (production multi-stage builds) per app
- `docker-compose.prod.yml` or platform manifests (ECS/K8s/etc.)
- Managed PostgreSQL, secrets manager, TLS termination
- No bind-mount hot reload; no published DB port to the public internet

## Commands

```bash
cp .env.example .env
docker compose up -d postgres
docker compose ps
docker compose down
```

Data persists in the `postgres_data` volume across `down`/`up` unless you run `docker compose down -v`.
