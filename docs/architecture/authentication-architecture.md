# Authentication Architecture

## Goals

NestJS is the **central authentication authority** for `admin-fe` and `client-fe`.

Supported capabilities:

1. Email/password registration
2. Email/password login
3. Google Sign-In (OAuth 2.0)
4. Facebook Sign-In (OAuth 2.0)
5. Logout
6. Session management
7. Role-based authorization
8. Protected routes (API + frontend)
9. Secure account linking

## Token and session strategy

### Access token

- Short-lived JWT (recommended expiry: **15 minutes**).
- Delivered in an **HTTP-only** cookie (`Secure` in production, `SameSite` configured below).
- Contains subject (`userId`), roles (or role claims lookup), and standard claims (`iat`, `exp`, `iss`, `aud`).
- Never stored in `localStorage` or exposed to JavaScript.

### Refresh token

- Opaque random token (not a JWT), recommended lifetime: **7–30 days**.
- Stored only as a **hash** in the `sessions` table.
- Delivered in a separate HTTP-only cookie.
- **Rotated on every successful refresh** (issue new refresh token, invalidate previous).

### Refresh token reuse detection

If a previously rotated (already invalidated) refresh token is presented:

1. Treat as possible token theft.
2. **Revoke the entire session family** for that user device/session lineage (or all sessions for that user if family tracking is used).
3. Force re-authentication.
4. Log a security event for audit.

### Session revocation

- Each login creates a `sessions` row (device metadata optional: user agent, IP hash, created/expires).
- Logout deletes/invalidates the current session and clears cookies.
- Admin or user-triggered **logout from all devices** invalidates all `sessions` for that `user_id`.
- Password change should revoke all sessions.

### Logout from all devices

`POST /api/v1/auth/logout-all` (authenticated):

- Invalidate every session row for the current user.
- Clear cookies on the calling client.
- Other clients fail on next refresh and must log in again.

## Cookie security

| Setting | Recommendation |
|---------|----------------|
| `HttpOnly` | Always |
| `Secure` | Required in production (HTTPS) |
| `SameSite` | `Lax` for same-site deployments; `None` + `Secure` only if true cross-site cookie needs exist |
| `Path` | Prefer `/` or auth-specific paths consistently |
| `Domain` | Omit for host-only cookies in local/dev; set explicitly only when sharing across approved subdomains |
| Cookie names | Distinct, e.g. `lms_access`, `lms_refresh` |

Frontends must call the API with `credentials: 'include'`. CORS on Nest must allow the exact frontend origins and `credentials: true` (no `*` origin with credentials).

## CSRF protection

Because cookie-based auth is used for mutating requests:

- Prefer `SameSite=Lax` or `Strict` when apps share a site relationship that makes CSRF unlikely.
- Additionally enforce one of:
  - Synchronizer / double-submit CSRF token for state-changing methods, or
  - Strict `Origin` / `Referer` checks against an allowlist of frontend origins.
- Safe methods (`GET`, `HEAD`, `OPTIONS`) remain read-only and must not mutate state.

## OAuth 2.0 authorization flow

```text
Browser → NestJS /auth/oauth/{provider}
       → Redirect to provider authorize URL (state [+ PKCE])
       → User consents
       → Provider redirects to NestJS callback
       → NestJS validates state, exchanges code
       → Upsert/link user + oauth_accounts
       → Issue access + refresh cookies
       → Redirect to frontend success URL
```

### Google

- Authorization Code flow with **PKCE**.
- Request scopes for profile and email (`openid`, `email`, `profile` as applicable).
- Validate `state`; verify ID token / userinfo according to Google guidance.
- Store `provider = google` and stable `provider_account_id` (subject).

### Facebook

- Authorization Code flow; apply Meta’s current best practices (including PKCE if supported/required by the app configuration).
- Request email permission; treat email as optional until verified.
- Store `provider = facebook` and stable app-scoped user id.

### Callback handling

- Callbacks hit **NestJS only** (not Next.js as token exchange authority).
- Validate `state` against server-side store or signed state (one-time use, short TTL).
- Reject missing/invalid `state`, failed token exchange, or provider errors.
- Never log raw authorization codes or tokens.

### State validation and PKCE

- Generate high-entropy `state`; bind to the initiating session/browser.
- Single-use: consume state on callback; reject reuse.
- For PKCE: generate `code_verifier`, send `code_challenge` (S256), redeem with verifier on token exchange.

## Account creation and linking

### New OAuth user

1. Resolve provider identity (`provider` + `provider_account_id`).
2. If no `oauth_accounts` row exists, create user + oauth account in one transaction when safe.
3. Assign default role `student` for all public OAuth sign-ups (same as email/password registration). Admin accounts are never created through public OAuth.

### Linking security (critical)

**Never automatically link accounts solely because emails match if the email is unverified.**

Safe linking rules:

| Situation | Action |
|-----------|--------|
| OAuth identity already linked | Sign in as that user |
| User is already authenticated and starts “link provider” | Link after successful OAuth for that session |
| Email from provider is **verified** and matches exactly one local user with verified email | Allow auto-link **only** if product policy enables it; prefer explicit confirmation |
| Email unverified, missing, or ambiguous | Do **not** auto-link; create separate identity or require explicit verified-email linking flow |
| Email matches multiple users | Do not auto-link; require support/manual resolution |

Password accounts and OAuth accounts for the same person must be linked through a verified channel (logged-in link flow or verified email proof).

### Providers that do not return email

1. Create/login via `oauth_accounts` identity alone if policy allows incomplete profiles.
2. Mark profile as `email_required` / incomplete.
3. Prompt the user to add and **verify** an email before privileged actions (enrollment purchase, password set, account recovery).
4. Do not invent placeholder emails that could collide.

## Role-based access control

Initial roles:

- `admin` — full administrative access
- `instructor` — manage owned courses/lessons and related enrollments/progress views
- `student` — learn enrolled content

Permissions attach to roles (and optionally direct user grants later). Nest guards enforce roles/permissions on API routes; frontends hide UI but never replace server checks.

**Never trust role values supplied by clients.** Role assignment and elevation happen only in NestJS.

## Public registration (students only)

- Public registration exists **only** for students (`client-fe`).
- Supported methods: email/password, Google OAuth, Facebook OAuth.
- Every newly created public account receives the `student` role by default (server-assigned).
- Registration/login payloads must **not** accept a client-supplied role; NestJS ignores or rejects any such field.
- Users cannot self-select `instructor` or `admin` during registration.

## Instructor onboarding

1. Applicant must already be an authenticated user with the `student` role.
2. Student submits an instructor application (qualifications, experience, motivation).
3. Application status lifecycle: `pending` → `approved` | `rejected`.
4. Only authorized **administrators** may approve or reject applications.
5. On approval, NestJS assigns the `instructor` role (student role is retained unless product policy later changes).
6. On rejection, the user **retains** `student` only — no instructor permissions.
7. Reviewers cannot approve or reject **their own** applications.
8. Every decision records `reviewedBy`, `reviewedAt`, and optional `reviewNotes` for auditability.

See `instructor_applications` in [database-design.md](./database-design.md).

## Administrator accounts

- **No public admin registration.**
- Admin accounts are provisioned through a trusted administrative process (seed/ops tooling), never via public signup.
- All administrative operations are protected by NestJS authorization guards.

## Protected routes

- **API:** default-deny with auth guard; mark public auth endpoints explicitly.
- **Frontends:** middleware/layouts call `/api/v1/auth/me`; redirect unauthenticated users; enforce admin-only areas in `admin-fe`.

## Credentials we will need later (placeholders only)

Documented in `.env.example` — do not create real apps or commit secrets:

- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`
- `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `FACEBOOK_CALLBACK_URL`
- `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN`
- `REFRESH_TOKEN_EXPIRES_IN`
- Cookie/CORS origin settings for admin and client apps

## Implementation status

- **Phase 4A:** Prisma identity schema migrated (`User`, `OAuthAccount`, `RefreshSession`, `InstructorApplication`).
- **Phase 4B:** Email/password auth, Argon2id, JWT + opaque refresh cookies, rotation/reuse detection, CSRF Origin guard, throttling, RBAC guards.
- **Phase 4C:** Google and Facebook OAuth authorization-code flows on NestJS:
  - Routes: `GET /api/v1/auth/google`, `/google/callback`, `/facebook`, `/facebook/callback`
  - PKCE + signed one-time public `state` (no secrets in the authorize URL) bound to an HTTP-only `lms_oauth_state` cookie that holds the code verifier + nonce; Google ID token JWKS + nonce verification; Facebook `debug_token` app binding
  - Public OAuth creates **STUDENT** only; existing `(provider, providerAccountId)` signs in without changing role
  - **No email-only auto-link** — colliding emails fail with a generic error until an authenticated linking flow exists (follow-up)
  - Success/failure redirects are allowlisted (`OAUTH_*_REDIRECT_*` + optional `OAUTH_REDIRECT_ALLOWLIST`); cookies reuse Phase 4B session issuance
- **Phase 4C.1:** OAuth hardening — Facebook emails are never LMS-verified from Graph alone; OAuth `state` one-time use is persisted in PostgreSQL (`oauth_states`) via hashed state ids
- **Phase 4D:** Email verification + password recovery/change
  - Hashed `email_verification_tokens` / `password_reset_tokens`
  - Transactional email via `EmailService` (`console` in development, `resend` when configured)
  - Password reset/change bumps `users.token_version` and revokes refresh sessions (access JWT carries `tv`)
  - `@RequireVerifiedEmail()` + `EmailVerifiedGuard` for future sensitive routes (not applied globally)
- **Phase 4E:** Authenticated OAuth linking + profile/session management
  - Distinct OAuth `intent` (`login` | `link`); `linkUserId` bound only in the HTTP-only private state cookie
  - Login and link share the same provider callback URLs (fixed redirect URIs); login callbacks never link
  - Recent-auth cookie `lms_reauth` (issued on login/session establish; step-up via `POST /auth/reauth`)
  - Unlink refuses removing the last usable auth method
  - `GET/PATCH /users/me` (name only); session list/revoke APIs
- **Phase 4F:** `admin-fe` + `client-fe` cookie auth integration (shared NestJS authority; no tokens in JS storage)
- No real OAuth/email provider secrets in the repo (placeholders in `.env.example` only).

### Email verification & password recovery

| Flow | Endpoint | Notes |
|------|----------|-------|
| Request verify | `POST /auth/email/verify/request` | Enumeration-safe; emails only active unverified users |
| Confirm verify | `POST /auth/email/verify/confirm` | Atomic consume; sets `emailVerifiedAt` |
| Resend verify | `POST /auth/email/verify/resend` | Authenticated; supersedes outstanding tokens |
| Forgot password | `POST /auth/password/forgot` | Enumeration-safe; OAuth-only looks identical |
| Reset password | `POST /auth/password/reset` | Revokes all refresh sessions + bumps `tokenVersion` |
| Change password | `POST /auth/password/change` | Authenticated; revokes all sessions then re-issues cookies for the current browser |

**Verified-email policy:** basic login/`/me` remain available without verification. Require verified email for future privileged actions (purchases, instructor applications, account linking, email change) via `@RequireVerifiedEmail()`.

**Dev email:** `EMAIL_PROVIDER=console` logs recipient + subject only (never tokens or full URLs).

### Provider email trust

| Provider | Evidence of email ownership | LMS `emailVerifiedAt` |
|----------|-----------------------------|------------------------|
| Google | ID token `email_verified === true` after JWKS signature, `iss`, `aud`, `exp`, and `nonce` checks | Set on new account creation when claim is true |
| Facebook | Graph `User.email` may be returned; Meta exposes **no** `email_verified` claim. Deprecated `verified` is account verification (SMS/card), not mailbox ownership | **Never** set from Facebook alone; require a future LMS email-verification flow |

Identity for sign-in remains `(provider, providerAccountId)`. Email is used only for new-user uniqueness and profile data — never for silent account linking.

### Authenticated account linking (Phase 4E)

| Step | Behavior |
|------|----------|
| Start | `POST /auth/oauth/:provider/link?app=` — requires access JWT + recent `lms_reauth` |
| State | Public state carries `intent=link` only; private cookie also carries `linkUserId` |
| Callback | Existing `/auth/google/callback` or `/auth/facebook/callback` branches on `intent` |
| Reject | Identity already linked to another user; duplicate provider on same user; login intent never links |
| Unlink | `DELETE /auth/oauth/accounts/:provider` — requires reauth; blocks last auth method |
| Role | Never changed by linking/unlinking |

OAuth login with an email that already belongs to a password account still fails with a generic error (`OAUTH_ACCOUNT_LINK_REQUIRED`) until the user signs in and completes the authenticated link flow.

### Profile and sessions

| Endpoint | Behavior |
|----------|----------|
| `GET /users/me` | Profile + `hasPassword` + linked providers (no secrets) |
| `PATCH /users/me` | Display name only — role/status/email/verification rejected by DTO whitelist |
| `GET /auth/sessions` | Active refresh sessions; `current` flag from refresh cookie hash |
| `DELETE /auth/sessions/:id` | Revoke owned session only (other users → not found) |
| `DELETE /auth/sessions` | Revoke **other** sessions; keep current browser session |
| `POST /auth/logout-all` | Revoke **all** sessions including current; clear cookies |

Email address changes are **not** supported yet (would require a pending-email verification flow).

### Frontend cookie integration (Phase 4F)

- Browser calls use `credentials: 'include'` against `NEXT_PUBLIC_API_BASE_URL`.
- Access/refresh/`lms_reauth` cookies stay HTTP-only; frontends never read token values.
- On `401`, the API client attempts one `POST /auth/refresh` then retries.
- Client UX guards: `RequireAuth` for `/profile*`. Admin UX guards: `RequireAdmin` (role `ADMIN`) for console routes.
- NestJS remains the authorization authority for every mutating API.

### OAuth cookies and SameSite

OAuth start and callback are top-level navigations on the API host, so existing `SameSite=Lax` auth cookies and the short-lived `lms_oauth_state` cookie work without switching to `SameSite=None`. Global CSRF Origin checks for credentialed `POST`s are unchanged; OAuth login uses GET + state/PKCE; link **start** is a credentialed `POST` protected by Origin CSRF.
