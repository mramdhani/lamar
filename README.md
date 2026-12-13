# Lamar — Security-Focused Authentication & Job Application Tracker

**Lamar** is a full-stack security portfolio project built with **Nuxt 4**, **TypeScript**, **MariaDB**, and **Redis**. Rather than focusing on complex business features, it demonstrates practical, defense-in-depth web application security controls around a clean authentication flow and a user-scoped job application tracker.

---

## Security Architecture & Implemented Controls

### 1. Password Cryptography & Timing-Safe Login
- **Argon2id Hashing**: Passwords are hashed using `@node-rs/argon2` (`Algorithm.Argon2id`, `memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`).
- **Timing-Attack Mitigation**: During login, unknown email addresses are verified against a precomputed `DUMMY_PASSWORD_HASH` so response times remain consistent and do not leak account existence.

### 2. Two-Factor Authentication (TOTP / RFC 6238)
- **Zero-Dependency RFC 6238 TOTP**: Implemented directly with `node:crypto` (HMAC-SHA1, 6 digits, 30-second step, `timingSafeEqual`), compatible with Google Authenticator, 1Password, and Authy.
- **AES-256-GCM Encryption at Rest**: Shared TOTP secrets are encrypted with `aes-256-gcm` (`v1.<iv>.<tag>.<ciphertext>`) using per-account Additional Authenticated Data (`user:<id>:totp`) to prevent cross-account ciphertext substitution.
- **Replay Protection**: Stores the last accepted time step (`totp_last_used_step`) with a conditional atomic `UPDATE` so a valid 6-digit code cannot be replayed within the same 30-second window.
- **Mandatory Enrollment & Pending Challenge**: Password login for 2FA-enabled accounts issues an opaque `HttpOnly` (`SameSite=Strict`, path `/api/auth/2fa`) challenge token in Redis (5-minute TTL, max 5 attempts) — no session cookie is created until TOTP or a recovery code succeeds.
- **Single-Use Recovery Codes**: Generates 10 high-entropy backup codes (`xxxxx-xxxxx`), displays them once with copy/download actions, and stores only SHA-256 hashes in `user_recovery_codes`.

### 3. Token & Session Security
- **High-Entropy Tokens**: Session and email verification tokens are generated with 32 cryptographically random bytes (`crypto.randomBytes(32)`, 256-bit entropy).
- **Hashed Storage**: Plaintext tokens are never stored in the database; only their **SHA-256 digests** are persisted in `sessions` and `email_verification_tokens`.
- **Hardened Session Cookies**: Sessions use `HttpOnly`, `SameSite=Lax`, and `Secure` (in production) cookies (`lamar_session`, 7-day default lifetime) backed by server-side expiration, revocation (`revoked_at`), and email-verification checks.

### 4. Bot Protection (Cloudflare Turnstile)
- Integrated on registration, login, and verification-resend forms via `@nuxtjs/turnstile`.
- Server-side verification against Cloudflare's `siteverify` endpoint validates `success`, `hostname` (`expectedHostname`), and route-specific `action` (`register`, `login`, `resend_verification`).

### 5. Distributed Rate Limiting (Redis)
- Powered by `ioredis` (`enableOfflineQueue: false`) and `rate-limiter-flexible` (`RateLimiterRedis`).
- **Fail-Closed Behavior**: Auth endpoints return `503 Service temporarily unavailable` if Redis is unreachable rather than bypassing brute-force protection.
- **Per-IP & Per-Account Limits** (15-minute window / 15-minute block):
  - Registration: `5` attempts per IP
  - Login: `10` attempts per IP and `5` attempts per SHA-256-hashed email (email counter resets on successful login)
  - Two-Factor Verification & Settings: `10` attempts per IP and `10` attempts per user ID
  - Email Verification: `20` attempts per IP
  - Resend Verification: `3` attempts per IP and `3` attempts per SHA-256-hashed email
- Returns `Retry-After` headers and persists a client-side countdown state.

### 6. CSRF Protection
- Dedicated Nitro server middleware (`server/middleware/csrf.ts`) inspects all state-changing `/api/*` requests (`POST`, `PUT`, `DELETE`, etc.) and enforces an exact `Origin` match against the configured `appUrl`.

### 7. Transactional Email Verification & Password Reset
- Verification and password reset execute inside database transactions with `SELECT ... FOR UPDATE` row locking to prevent race conditions.
- Email verification tokens expire after 30 minutes; password reset tokens expire after 15 minutes. Requesting a new link revokes all prior unused tokens.
- Both `resend-verification` and `forgot-password` return generic anti-enumeration responses.
- Completing a password reset automatically revokes **all active sessions** for the user while keeping TOTP 2FA intact.

### 8. Input Validation & Authorization
- Shared **Zod** schemas (`shared/schemas/`) validate payloads on both client and server.
- Protected endpoints enforce `requireAuth(event)` and scope all CRUD queries with `WHERE id = ? AND user_id = ?` to prevent IDOR.

---

## Tech Stack

- **Framework**: Nuxt 4, Vue 3, TypeScript
- **UI**: Nuxt UI 4, Tailwind CSS 4
- **Validation**: Zod
- **Database**: MariaDB / MySQL (`mysql2`)
- **Cache & Rate Limiting**: Redis (`ioredis`, `rate-limiter-flexible`)
- **Security**: `@node-rs/argon2`, `@nuxtjs/turnstile`, Node.js `node:crypto`
- **Email**: Nodemailer

---

## Completed Security Milestones

- [x] **TOTP Two-Factor Authentication (2FA)**: RFC 6238 authenticator setup with QR code, **AES-256-GCM** encrypted TOTP secrets at rest, Redis-backed pending MFA login challenge, and hashed backup recovery codes.
- [x] **Password Reset Flow**: Tokenized forgot/reset password flow (15-minute TTL, `FOR UPDATE` locking, Turnstile `forgot_password`, Redis rate limiting, and full session revocation on reset).
- [x] **Production Hardening**: Removed development test routes and added `NUXT_TRUST_PROXY` support for reverse-proxy deployments (Nginx / Cloudflare).

---

## Getting Started

### Prerequisites
- Node.js (LTS recommended)
- MariaDB (or MySQL)
- Redis
- Local SMTP server for development (e.g., Mailpit on port `1025`)
- Cloudflare Turnstile site key & secret key

### Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Generate a 32-byte base64 key for `NUXT_TOTP_ENCRYPTION_KEY` (`openssl rand -base64 32`) and fill in your local database, Redis, SMTP, app URL, and Turnstile credentials in `.env`.
   > `.env` is ignored by Git—never commit real secrets or API keys.

3. **Initialize the database:**
   Run `database/schema.sql` for a fresh database (or `database/migrations/001_add_totp.sql` on an existing database).

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   The app will be available at `http://localhost:3000`.

### Production Deployment (Docker Compose + Nginx)

The repository includes a multi-stage `Dockerfile`, a hardened `docker-compose.yml` (app bound to `127.0.0.1:3000`, MariaDB and Redis on an internal Docker network only, auto-seeded from `database/schema.sql`), and a sample Nginx config in `deploy/nginx-lamar.conf`.

```bash
cp .env.example .env
# Fill in production secrets, NUXT_APP_URL=https://your-domain, NUXT_TRUST_PROXY=true,
# NUXT_TURNSTILE_EXPECTED_HOSTNAME=your-domain, and NUXT_TOTP_ENCRYPTION_KEY
docker compose up -d --build
```

---

## Project Structure

```text
├── app/
│   ├── components/       # UI components (ApplicationForm, UserMenu)
│   ├── composables/      # Auth state & rate-limit countdown composables
│   ├── layouts/          # Default and auth layouts
│   ├── middleware/       # Route guards (auth, guest)
│   └── pages/            # Login, register, email verification, dashboard
├── server/
│   ├── api/              # Auth & job application API endpoints
│   ├── middleware/       # Origin-based CSRF protection
│   └── utils/            # Argon2id, tokens, sessions, Redis, rate-limit, Turnstile, DB, mail
└── shared/
    ├── schemas/          # Shared Zod validation schemas
    └── types/            # Shared TypeScript interfaces
```
