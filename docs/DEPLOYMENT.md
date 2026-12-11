# Deployment and provider setup

Node 24 LTS on a single Linux VM or container host with durable local storage. SQLite and the scheduler must share that disk and one application deployment. A stateless function host or static hosting alone cannot provide this application's real persistence and jobs. The `out/` folder is an isolated synthetic browser demo produced alongside the server build. It deliberately makes no server-auth or durable-storage claim.

1. Install locked dependencies with npm ci. Run checks. Copy `.env.example` to private deployment configuration. Generate independent random BETTER_AUTH_SECRET (32+ characters) and DEPLOYMENT_KEY (32 random bytes encoded as 64 hex characters). Never commit those values.
2. Set DATABASE_PATH to `/data/expense.sqlite` on a durable volume. Run `npm run db:migrate`. Start the production Next server via `npm start` behind Caddy/nginx HTTPS. Set BETTER_AUTH_URL to the exact HTTPS origin. Secure cookies are enabled for HTTPS. Configure trusted proxy behavior and endpoint rate limiting in the reverse proxy. API responses are private/no-store.
3. Run the one-shot `npm run worker` every minute using systemd timer or cron on the same host with the same secrets/volume. Do not run a browser-dependent timer. This worker implements recurring transaction posting; Drive upload scheduling is still a separate open implementation task.
4. Configure SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_FROM and SMTP credentials for a real provider. Development can use Mailpit (`docker compose -f compose.local.yml up -d`) at localhost:1025 and view localhost:8025; without SMTP on a loopback local origin or in nonproduction, messages are captured in ignored `data/mail` files. Production deliberately refuses delivery without configuration. Verify sender/domain SPF/DKIM with the provider. Test actual verification and expiring reset links.
   See **Email delivery with Resend** below for the current provider and the distinction between local delivery and public deployment verification.
5. Create a Google OAuth web client, configure consent and test users, and set GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET. Register `https://YOUR-HOST/api/auth/callback/google` and the corresponding localhost callback for local tests. Request identity scopes only for sign-in. Test declined consent, stale state and duplicate-email linking. Better Auth provides protected sessions and password reset token behavior; local provider tests still need installation.

## Email delivery with Resend (verification, resend and password reset)

The app keeps its provider-agnostic Nodemailer SMTP adapter (`src/lib/auth.ts`); Resend replaces Brevo through private configuration only. No Resend SDK or provider-specific application code is required. Another SMTP provider can still be configured with the same environment variables.

Put real settings only in ignored `app/.env.local` locally or a deployment secret store. The values below are examples and placeholders, never credentials. Do not copy private configuration, database contents, email links or local test data into commits, logs, screenshots or release notes.

```dotenv
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=resend
SMTP_PASSWORD=<your-resend-api-key>
# Owner-only local delivery test:
SMTP_FROM=Personal Expense Manager <onboarding@resend.dev>
BETTER_AUTH_URL=http://localhost:3000
```

Port 465 uses implicit TLS, so `SMTP_SECURE=true` is required. The username is the literal `resend`; the password is a Resend API key with sending permission, stored privately. See [Resend SMTP settings](https://resend.com/docs/send-with-smtp).

### Test sender restriction and public signup

`onboarding@resend.dev` is a test sender and can deliver only to the email address associated with the Resend account. It is suitable for the owner's local inbox check, but cannot support public signup to arbitrary addresses. See [Resend's test-domain restriction](https://resend.com/docs/api-reference/errors).

Before enabling public signup:

1. Add and verify a sending domain in Resend, publishing the provider's DNS records for SPF and DKIM (and configure DMARC as appropriate).
2. Replace the test sender with an address on that verified domain, for example `SMTP_FROM=Personal Expense Manager <no-reply@your-verified-domain.example>`.
3. Set `BETTER_AUTH_URL` to the exact deployed HTTPS origin users open, for example `https://money.example.com`, without a trailing path. Verification and password-reset links, secure cookies and origin checks must match this address.
4. Restart the server after configuration changes and run signup verification, verification resend and password reset from the deployed HTTPS app with controlled accounts, including a recipient other than the Resend account owner. Check inbox arrival and complete the links and subsequent sign-in.

Keep a dedicated sending key for this app, rotate it if exposed, and monitor provider limits and delivery failures. With a public production origin, the server refuses email delivery when `SMTP_HOST` is empty. On a loopback local origin or in nonproduction, an empty host captures messages in ignored `data/mail/` files.

### Verification status

- **Local inbox delivery - owner-reported, December 2026:** signup verification, verification resend and password-reset emails were tested through the app with an isolated SQLite database and Resend SMTP. All three reached the owner's Gmail inbox using the test sender. This task does not repeat real-provider sends or inspect private mail.
- **Public deployment - not verified:** no public HTTPS deployment, verified-domain delivery to other recipients, or deployed verification/reset link flow is established by that local result. Complete the public checks above before claiming public signup is verified.

### Tests never use the real provider

Automated checks, locally and in GitHub Actions, use synthetic accounts (`@example.test`) and local capture only. `scripts/server-browser-check.mjs` sets `process.env.SMTP_HOST = ""` before starting Next.js. Next's env loader (`@next/env`) only fills variables that are completely undefined, and an empty string counts as defined, so the real `SMTP_HOST` in `.env.local` is never applied and the adapter falls back to local capture; no real email is sent. (Deleting the variable instead would let `.env.local` supply the real host.) Other `SMTP_*` values may still load but are unused while `SMTP_HOST` is empty. Keep that explicit empty override. GitHub Actions has no `.env.local` and must not be given SMTP secrets for these tests. A real-provider smoke test is a separate, manual step with a controlled test account.

## Google Drive work still open

Drive must use a separate explicit consent flow after authentication, optional different Google identity, `drive.file`, offline authorization, server-side code exchange, CSRF state and encrypted refresh credentials. Register a separate Drive callback. Integration, backup_schedule and backup_job tables reserve durable storage but **the Drive connection/upload/retention service is not implemented**. The UI discloses that state. Do not interpret the presence of those tables as a running cloud integration.

Complete DRV-01/02: app-managed visible folder, refresh/revocation handling, stable slot jobs and leases, reconcile interrupted file IDs, verify remote bytes before success/pruning, preserve last known-good archive, explicit retention and disconnect behavior. Scheduled jobs need derived backup key material wrapped with DEPLOYMENT_KEY and explicit user consent. Define gap/overlap DST policy and verify it. Owner authorization is required for external account setup/publication.

Public launch remains blocked on the complete P0 backlog, reviewed production configuration, real-provider smoke tests, backup recovery, browser checks and real-device Safari/Chrome flows.
