---
name: backend-development
description: Implements NestJS domain modules, REST endpoints, DTOs, guards, and Prisma access for the LMS API. Use when adding or changing backend modules, controllers, services, or OpenAPI.
---

# Backend development

## When to use

Work under `backend/` involving modules, endpoints, validation, or persistence.

## Workflow

1. Read [backend-architecture.md](../../../docs/architecture/backend-architecture.md) and [api-architecture.md](../../../docs/architecture/api-architecture.md).
2. Place code in the correct domain module; create a module only if the domain is new.
3. Add DTO + ValidationPipe coverage for inputs; document with Swagger decorators.
4. Keep controllers thin; put rules in services; use Prisma for queries only.
5. Apply auth/role/permission guards; mark public routes explicitly.
6. Return the standard success/error envelope; map domain errors to correct HTTP status.
7. Run unit/e2e tests that exist for the touched area.

## Conventions

- Prefix: `/api/v1`
- Pagination: `page`, `pageSize`, `sort`, `order`, `q`
- Roles: `admin`, `instructor`, `student`

## Report

List endpoints added/changed, modules touched, and migration needs (do not invent migrations unless asked).
