# Coding Standards

## General

- TypeScript strict mode in all apps once scaffolded.
- Prefer clear names over abbreviations.
- Keep functions and modules focused; avoid god services.
- Do not add dependencies without a clear need.
- Understand existing code and docs before changing behavior.

## Style

- Follow each app’s formatter/linter once configured (Prettier + ESLint expected).
- No unused exports or dead code in PRs.
- Comments explain *why*, not what the syntax already says.

## Backend (NestJS)

- Feature/domain modules under `modules/`.
- Controllers stay thin; business logic in services.
- Validate all inputs with DTOs + ValidationPipe.
- Never return password hashes, refresh tokens, or secrets.
- Use the API envelope and error codes from [api-architecture.md](../architecture/api-architecture.md).

## Frontend (Next.js)

- App Router; feature folders for domain UI.
- Server/client component boundaries intentional.
- No tokens in `localStorage`.
- Prefer accessible Shadcn/Radix patterns over custom inaccessible widgets.

## Security

- Secrets only in environment variables / secret managers.
- Never commit `.env` or credentials.
- Treat OAuth and session changes as security-sensitive reviews.

## Testing

- Prefer tests close to the changed behavior (unit for services, e2e for critical auth flows when implemented).
- Do not claim tests passed unless they were run.
