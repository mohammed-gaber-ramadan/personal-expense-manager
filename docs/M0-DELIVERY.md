# M0 delivery — locally verified foundation

Delivered IDs: FND-01, FND-02, FND-03. Later P0 features have useful partial implementations; remaining acceptance tasks stay open in BACKLOG.md. This is a runnable foundation release, not the full public-launch product.

Run on Node 24 LTS: `npm ci`, `npm run setup`, `npm run db:migrate`, `npm run build`, `npm start`. Open localhost:3000. Setup preserves existing private configuration or generates random local secrets. Local verification email is captured in ignored data/mail. /?demo=1 and out/ use isolated synthetic browser data. Real accounts use Next APIs and SQLite.

Migrations: 001_foundation.sql defines Better Auth, owned workspace, finance projections, entries, recurrence, budgets, audit, integration/job tables, snapshots and idempotency keys. 002_rate_limit.sql defines persistent auth rate limits. WAL, foreign keys, indexes, BEGIN IMMEDIATE and optimistic revisions are enabled. Driver rationale: DECISIONS.md. Example configuration, local mail adapter, Docker/host setup and CI supplied. No real financial data or secrets committed.

Verification: Next build and TypeScript pass; 17 tests pass. Actual disk ownership, idempotency/conflict, precise money, date rules, authenticated atomic restore/snapshots and password reset/revocation are covered. Browser signup → local verification → onboarding → cash/card accounts → required salary/cash/card/repayment/refund flow → reload matches every supplied total. See checks/server-browser-report.json and server-sanity-desktop.png/server-sanity-phone.png.

Twenty overview cases at 320/390/768/1024/1440, Arabic/English, dark/light: no page errors, no horizontal overflow, zero axe WCAG-tagged violations. Screenshots captured and inspected. This is Edge/Chromium desktop emulation, not real-phone or manual screen-reader certification. Python screenshot adapter and all three synthetic interaction self-tests pass separately.

Craft Anything rebuild_check passes the Next build but its native screenshot stage cannot locate an executable for this website, even though the preview adapter works directly. This comparison stays unverified; repeated retries are stopped. There is no original likeness target. Actual website screenshots provide direct visual evidence.

Next: finish M1's open acceptance details and real Google/email flows, then M2/M3 gates. Drive connection/upload/scheduling/retention is not implemented. Production HTTPS/durable hosting, SMTP/Google credentials, genuine Drive recovery, browser-closed cloud scheduling and real-device Safari/Chrome remain open. No public launch or external account setup was performed.
