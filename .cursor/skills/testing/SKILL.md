---
name: testing
description: Plans and runs tests for LMS frontend and NestJS backend changes, including auth and API contracts. Use when adding tests, verifying changes, or defining a test plan.
---

# Testing

## When to use

Adding automated tests, verifying a change, or writing a PR test plan.

## Workflow

1. Identify layer: unit (services/utils), integration (Prisma/API), e2e (critical user journeys).
2. Prefer testing behavior at the service/API boundary for Nest; component/hooks tests for complex UI.
3. Auth-critical paths (login, refresh reuse, logout-all, linking) need explicit cases when implemented.
4. Run the relevant test command for the touched workspace package; fix failures before claiming success.
5. If apps are not scaffolded yet, document a manual/automated test plan instead of inventing a framework.

## Do not

- Claim “tests passed” without running them
- Skip security-sensitive auth cases because “happy path works”
- Add heavy test frameworks without aligning to the app’s chosen stack

## Report

Commands run, results, and gaps remaining.
