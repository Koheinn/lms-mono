---
name: frontend-development
description: Implements Next.js App Router features for admin-fe and client-fe using Shadcn, Tailwind, and NestJS cookie auth. Use when building or changing frontend UI, routes, feature folders, or client API integration.
---

# Frontend development

## When to use

Building pages, layouts, feature modules, or API clients in `admin-fe` or `client-fe`.

## Workflow

1. Confirm which app (`admin-fe` vs `client-fe`) and read [frontend-architecture.md](../../../docs/architecture/frontend-architecture.md).
2. Inspect existing `app/` routes and `features/` before adding folders.
3. Prefer feature colocation: `features/<domain>/{components,hooks,api}`.
4. Wire data through NestJS (`credentials: 'include'`); match [api-architecture.md](../../../docs/architecture/api-architecture.md).
5. Use Shadcn components already in the app; do not add a shared package unless approved.
6. Add route protection for authenticated/admin areas via session from `/auth/me`.
7. Verify responsive layout basics; run the app’s lint/typecheck when available.

## Do not

- Store tokens in `localStorage`
- Call the database from the frontend
- Duplicate backend authorization logic as the only control

## Report

List files changed, routes touched, and any API contract assumptions.
