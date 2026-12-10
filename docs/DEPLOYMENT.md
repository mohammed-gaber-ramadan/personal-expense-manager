# Deployment and provider setup

Node 24 LTS on a single Linux VM or container host with durable local storage. SQLite and the scheduler must share that disk and one application deployment. A stateless function host or static hosting alone cannot provide this application's real persistence and jobs. The `out/` folder is an isolated synthetic browser demo produced alongside the server build. It deliberately makes no server-auth or durable-storage claim.

1. Install locked dependencies with npm ci. Run checks. Copy `.env.example` to private deployment configuration. Generate independent random BETTER_AUTH_SECRET (32+ characters) and DEPLOYMENT_KEY (32 random bytes encoded as 64 hex characters). Never commit those values.
2. Set DATABASE_PATH to `/data/expense.sqlite` on a durable volume. Run `npm run db:migrate`. Start the production Next server via `npm start` behind Caddy/nginx HTTPS. Set BETTER_AUTH_URL to the exact HTTPS origin. Secure cookies are enabled for HTTPS. Configure trusted proxy behavior and endpoint rate limiting in the reverse proxy. API responses are private/no-store.
3. Run the one-shot `npm run worker` every minute using systemd timer or cron on the same host with the same secrets/volume. Do not run a browser-dependent timer. This worker implements recurring transaction posting; Drive upload scheduling is still a separate open implementation task.
4. Configure SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_FROM and SMTP credentials for a real provider. Development can use Mailpit (`docker compose -f compose.local.yml up -d`) at localhost:1025 and view localhost:8025; without SMTP on a loopback local origin or in nonproduction, messages are captured in ignored `data/mail` files. Production deliberately refuses delivery without configuration. Verify sender/domain SPF/DKIM with the provider. Test actual verification and expiring reset links.
   See **Email delivery with Brevo** below for the provider used in the owner's local verification.
5. Create a Google OAuth web client, configure consent and test users, and set GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET. Register `https://YOUR-HOST/api/auth/callback/google` and the corresponding localhost callback for local tests. Request identity scopes only for sign-in. Test declined consent, stale state and duplicate-email linking. Better Auth provides protected sessions and password reset token behavior; local provider tests still need installation.

## Email delivery with Brevo (verification, resend and password reset)

The app sends account email through its existing Nodemailer adapter (`src/lib/auth.ts`). Any SMTP provider works; Brevo's SMTP relay is the one verified so far. No code change is needed to use it, only private configuration.

Put these in the private environment file (`app/.env.local` locally, the host's secret store or an untracked env file in production). Never commit them; `.env*` except `.env.example` is ignored by Git.

```dotenv
# Brevo SMTP relay — values in angle brackets are account-specific placeholders
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_SECURE=false            # 587 upgrades to TLS with STARTTLS; use 465 with SMTP_SECURE=true for implicit TLS
SMTP_USER=<brevo-smtp-login> # the SMTP login shown on Brevo's "SMTP & API" page, not your account email
SMTP_PASSWORD=<brevo-smtp-key>  # a dedicated SMTP key created for this app, not a Brevo API key
SMTP_FROM=Personal Expense Manager <no-reply@your-verified-domain.example>
BETTER_AUTH_URL=https://<your-public-host>   # see below
```

Setup notes:

- **Dedicated key.** Create a separate SMTP key for this app in Brevo so it can be revoked without affecting anything else. Rotate it if it is ever exposed, then update the private configuration and restart the server.
- **Sender.** `SMTP_FROM` must use a sender or domain verified in Brevo. For a custom domain, publish the SPF, DKIM (and ideally DMARC) records Brevo gives you; otherwise messages may land in spam or be rejected.
- **Plan limits.** Brevo plans have daily sending limits. Account email is low volume, but check the limit before launch and watch Brevo's logs for bounces and blocks.
- **Links follow `BETTER_AUTH_URL`.** Verification and password-reset links in every email are built from `BETTER_AUTH_URL`. Locally that is `http://localhost:3000`, which only works on the same computer. When deployed it **must be the exact public HTTPS origin** users open (for example `https://money.example.com`, no trailing path) or recipients will get links they cannot open, and secure cookies and origin checks will not match.
- **Delivery is required in production.** With `NODE_ENV=production` and a public `BETTER_AUTH_URL`, the server refuses to "send" account email when `SMTP_HOST` is empty instead of silently dropping it. On a loopback origin or in development, an empty `SMTP_HOST` writes messages to the ignored `data/mail/` folder (local capture).
- **Restart after changes.** The server reads these values at start-up.

What has been verified (owner, December 2026, isolated local account and database): with a Brevo SMTP key configured, a fresh sign-up email, a **Resend verification email** request and a password-reset email all arrived in a real inbox; the verification link worked and sign-in succeeded after the reset. **Not yet verified:** delivery and links from a public production deployment.

### Tests never use the real provider

Automated checks, locally and in GitHub Actions, use synthetic accounts (`@example.test`) and local capture only. `scripts/server-browser-check.mjs` sets `process.env.SMTP_HOST = ""` before starting Next.js. Next's env loader (`@next/env`) only fills variables that are completely undefined, and an empty string counts as defined, so the real `SMTP_HOST` in `.env.local` is never applied and the adapter falls back to local capture; no real email is sent. (Deleting the variable instead would let `.env.local` supply the real host.) Other `SMTP_*` values may still load but are unused while `SMTP_HOST` is empty. Keep that explicit empty override. GitHub Actions has no `.env.local` and must not be given SMTP secrets for these tests. A real-provider smoke test is a separate, manual step with a controlled test account.

## Google Drive work still open

Drive must use a separate explicit consent flow after authentication, optional different Google identity, `drive.file`, offline authorization, server-side code exchange, CSRF state and encrypted refresh credentials. Register a separate Drive callback. Integration, backup_schedule and backup_job tables reserve durable storage but **the Drive connection/upload/retention service is not implemented**. The UI discloses that state. Do not interpret the presence of those tables as a running cloud integration.

Complete DRV-01/02: app-managed visible folder, refresh/revocation handling, stable slot jobs and leases, reconcile interrupted file IDs, verify remote bytes before success/pruning, preserve last known-good archive, explicit retention and disconnect behavior. Scheduled jobs need derived backup key material wrapped with DEPLOYMENT_KEY and explicit user consent. Define gap/overlap DST policy and verify it. Owner authorization is required for external account setup/publication.

Public launch remains blocked on the complete P0 backlog, reviewed production configuration, real-provider smoke tests, backup recovery, browser checks and real-device Safari/Chrome flows.
