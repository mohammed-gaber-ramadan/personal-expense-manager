# Personal Expense Manager

A mobile-first bilingual finance application with Next.js, React, TypeScript, Better Auth and SQLite on Node 24 LTS. **M0 is locally verified; full public-launch scope is still in progress.** No external account was created or site published.

[![Download the latest release](https://img.shields.io/badge/Download-Latest%20release-2ea44f?style=for-the-badge)](https://github.com/mohammed-gaber-ramadan/personal-expense-manager/releases)

Open **Assets** on the newest release to download the source archive.

**Current release: v0.5.1** (12 December 2026) — Google sign-in recovery in English and Arabic. See the [release notes](docs/releases/v0.5.1.md) and [changelog](CHANGELOG.md). The guide shows the same history in the app and at `/guide/`.

Every change follows [docs/GOVERNANCE.md](docs/GOVERNANCE.md) (feature branch first, AI model suited to the task, same look and themes in light/dark, responsive, no broken workflows, English/Arabic guide updates, feature and full-system tests with bugs fixed, a final result report, owner review before merge).

## Screenshots

The screenshots show the application with synthetic demo data.

### Overview

![Desktop overview with income, expenses and spending charts](checks/m1/overview-1440-en-light.png)

### Transactions

![Desktop transaction list and filters](checks/m1/transactions-1440-en-light.png)

### Arabic on mobile

<img src="checks/m1/overview-390-ar-dark.png" alt="Arabic overview on a mobile screen in dark mode" width="320">

## Run locally

```powershell
npm ci
npm run setup
npm run db:migrate
npm run build
npm start
```

Open localhost:3000 for signup and onboarding. Local verification/reset messages are captured in ignored data/mail files; open the captured URL in the same browser. Configure SMTP for real delivery. Setup creates random local secrets or preserves existing configuration. Node 24 SQLite powers a real WAL database at data/expense.sqlite.

`/?demo=1` opens isolated synthetic browser data. `out/` is its static Craft Anything preview. Real authentication and SQLite require the Next server, not static hosting. The Python launcher is a synthetic preview/screenshot adapter only.

## Included

Overview, ledger, accounts, category trees, budgets/recurring controls, reports, encrypted local backup/restore and preferences. Arabic RTL, English, light/dark/system. Shared integer-money balanced-ledger calculations, owned workspace queries, optimistic revisions, idempotent saves and atomic restore with a recoverable pre-restore snapshot. Branding: NEXT_PUBLIC_APP_NAME.

## Checks

```powershell
npm run format:check
npm run typecheck
npm test
npm run build
node scripts/browser-check.mjs
node scripts/server-browser-check.mjs
```

Browser scripts use temporary loopback fixtures and close them. Windows uses installed Edge; CI installs Playwright Chromium. Current branch: 36 tests, 308 browser screen/configuration records and 27 flows without reported accessibility/layout/page errors, plus 7 real-server flows including receipt uploads and the financial-sanity fixture. This does not imply real-phone or real-provider coverage. See [verification](docs/VERIFICATION.md) and [M0 delivery](docs/M0-DELIVERY.md).

One-shot `npm run worker` processes automatic recurring records; it is not a Drive scheduler. Schedule it on the same persistent host. `npm run db:backup -- /absolute/new-copy.sqlite` creates a consistent operator copy. Synthetic seeding requires DEMO_MODE=true and refuses existing data. N opens entry; Escape closes it.

## Remaining roadmap

Paid-feature recommendations are tracked under EXP-03-01–19, all M6/P3/Planned. See [proposed plans and free portability guarantees](docs/PAID-PLANS.md). This is a roadmap addition only; there is no paid subscription or changed allowance in this build.

M1–M3 are incomplete. Drive linking/upload/scheduling/retention is not implemented, as its screen discloses. Google sign-in needs credentials and live verification. Complete per-ID account/category/filter/dashboard/session/deletion and recurrence work. Production HTTPS/durable storage, SMTP, real-provider recovery and real-device checks remain required. M4–M6 stay planned in order.

Read [product](docs/PRODUCT.md), [backlog](docs/BACKLOG.md), [data model](docs/DATA-MODEL.md), [recovery](docs/RECOVERY.md), [deployment](docs/DEPLOYMENT.md), [decisions](docs/DECISIONS.md) and [benchmarks](docs/BENCHMARKS.md).
