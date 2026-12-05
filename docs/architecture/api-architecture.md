# API Architecture

## Style

NestJS **REST** APIs with **Swagger/OpenAPI** documentation generated from decorators.

Base URL (local convention): `http://localhost:4000`

## Versioning

- URI versioning: `/api/v1/...`
- Breaking changes require a new major version (`v2`) or carefully versioned additive changes within `v1`.
- Controllers register under a global prefix `api` and version `1`.

Example paths:

- `POST /api/v1/auth/login`
- `GET /api/v1/courses`
- `GET /api/v1/courses/:courseId/lessons`

## Consistent response structure

Successful resource responses wrap payloads predictably:

```json
{
  "data": {},
  "meta": null
}
```

List responses include pagination meta:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 135,
    "totalPages": 7
  }
}
```

Error responses:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable summary",
    "details": [
      { "field": "email", "message": "must be a valid email" }
    ]
  }
}
```

Rules:

- Do not return inconsistent shapes per controller.
- Use stable machine-readable `error.code` values.
- Never include stack traces or internal secrets in production responses.

## DTO validation

- All write endpoints accept DTOs validated with `class-validator` + `ValidationPipe` (whitelist, forbid non-whitelisted, transform).
- Controllers accept DTOs only; services receive typed objects.
- Response DTOs / serializers keep entities from leaking password hashes or internal fields.

## Error handling

- Global exception filter maps known exceptions to HTTP status + error envelope.
- Domain errors become typed exceptions (`NotFoundException`, `ForbiddenException`, custom conflict/business errors).
- Unexpected errors log server-side and return a generic `INTERNAL_ERROR` to clients.

Suggested status usage:

| Situation | Status |
|-----------|--------|
| Validation failure | 400 |
| Unauthenticated | 401 |
| Forbidden (RBAC) | 403 |
| Missing resource | 404 |
| Conflict (unique, state) | 409 |
| Success create | 201 |
| Success read/update | 200 |
| Success delete (no body) | 204 |

## Authentication guards

- `JwtAuthGuard` (or cookie-session guard) validates the access cookie on protected routes.
- Public routes explicitly marked (`@Public()`).
- Refresh endpoint validates the refresh cookie and rotation rules separately.

## Authorization guards

- Role-based: `@Roles('admin', 'instructor')` + `RolesGuard`.
- Permission-based where needed: `@Permissions('courses:publish')` + `PermissionsGuard`.
- Resource ownership checks (for example instructor owns course) live in services after role gate.

Initial roles: `admin`, `instructor`, `student`.

## Pagination and filtering

Query conventions:

| Param | Meaning | Default |
|-------|---------|---------|
| `page` | 1-based page index | `1` |
| `pageSize` | Items per page (capped, e.g. max 100) | `20` |
| `sort` | Field name | resource default |
| `order` | `asc` \| `desc` | `desc` for timestamps |
| `q` | Free-text search when supported | — |

Filtering uses explicit query params (`status`, `categoryId`, etc.), not opaque encoded blobs.

## OpenAPI / Swagger

- Enable Swagger UI in non-production (and optionally gated in production).
- Document auth cookie schemes, DTOs, and error models.
- Keep OpenAPI as the contract consumed by frontend engineers and AI agents.

## Phase 1 status

Backend scaffold includes Swagger at `/api/v1/docs` (non-production) and `GET /api/v1/health`. Auth guards, LMS resource endpoints, and DTO-heavy modules remain for later phases.
