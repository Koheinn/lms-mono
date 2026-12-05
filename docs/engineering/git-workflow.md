# Git Workflow

## Branching

- `main` is protected production-ready history.
- Feature branches: `feat/<short-name>`, fixes: `fix/<short-name>`, chores: `chore/<short-name>`.
- Open PRs into `main`; prefer small, reviewable diffs.

## Commits

- Prefer conventional-style subjects: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`.
- Explain *why* in the body when the change is non-obvious.
- Never commit secrets, `.env`, or credential files.

## Pull requests

- Describe intent, scope, and test plan.
- Link related docs/ADR updates when architecture changes.
- Do not force-push to `main`.

## Foundation phase note

The initial foundation may land as documentation and config only. Do not push or commit unless a human explicitly requests it.
