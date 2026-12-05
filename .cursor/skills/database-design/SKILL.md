---
name: database-design
description: Designs or evolves the PostgreSQL/Prisma schema for LMS domains (users, auth, courses, enrollments, progress). Use when changing schema, constraints, indexes, or planning migrations.
---

# Database design

## When to use

Schema changes, new entities, constraint/index design, or Prisma model planning.

## Workflow

1. Read [database-design.md](../../../docs/architecture/database-design.md) and related ADRs.
2. Prefer the smallest additive change that preserves integrity.
3. Define PK (UUID), FKs, unique constraints, and indexes for lookup paths.
4. Ensure auth tables keep refresh tokens hashed; never design plaintext secret columns for tokens.
5. Update documentation when the logical model changes; add Prisma migration only when implementation is in scope.
6. Call out data backfill or downtime risks.

## Integrity checklist

- [ ] Uniques for natural keys and join tables
- [ ] FK indexes
- [ ] Cascade behavior intentional
- [ ] No duplicate enrollment / progress rows possible
- [ ] OAuth unique `(provider, provider_account_id)`

## Do not

- Create migrations during foundation-only tasks
- Over-normalize speculative future features
