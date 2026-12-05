---
name: authentication
description: Designs and implements NestJS auth flows including email/password, Google/Facebook OAuth, cookie sessions, refresh rotation, RBAC, and account linking. Use when working on login, OAuth, sessions, CSRF, or authorization guards.
---

# Authentication

## When to use

Any change to login, OAuth, sessions, cookies, logout, RBAC, or account linking.

## Mandatory references

- [authentication-architecture.md](../../../docs/architecture/authentication-architecture.md)
- `.cursor/rules/security.mdc`

## Workflow

1. Confirm NestJS remains the auth authority for both frontends.
2. For cookies: HTTP-only access + refresh; Secure in prod; SameSite + CSRF strategy.
3. Access JWT short-lived (~15m); refresh opaque, rotated, hashed; implement reuse detection (revoke family).
4. Support logout current session and logout-all (invalidate all user sessions).
5. OAuth: one-time `state`, PKCE where supported, callbacks on Nest only.
6. Account linking: **never** auto-link on unverified email match; require verified email or authenticated link flow.
7. Missing provider email → incomplete profile + verified email capture before privileged actions.
8. Cover happy path and abuse cases in tests when auth code exists.

## Env

Use placeholders from `.env.example`. Never invent real client secrets.

## Report

Summarize flow changes, cookie/CORS implications, and residual security risks.
