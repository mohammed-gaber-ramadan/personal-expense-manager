# Verification — December 9, 2026

M0 is locally verified. M1–M3 remain in progress; public launch is not ready. All records are synthetic.

## Passed

- `npm run build`: Next 16.5.1 production build and static synthetic out/ preview; dynamic auth/workspace/backup/health APIs retained for server use.
- `npm run typecheck`: strict TypeScript.
- `npm test`: 17 tests. Exact financial sanity totals; Arabic-Indic/Western/Persian amounts; month-end/leap dates; pending/trash/archive; recurrence retry; encryption tampering/future versions/size limits; real SQLite ownership/disk persistence; idempotency/conflicts; consistent operator copy; local email verification/session revocation; reset single-use; authenticated preview/atomic restore/stale-restore rollback/pre-restore snapshot.
- `node scripts/browser-check.mjs`: 20 overview cases, 320/390/768/1024/1440 × Arabic/English × light/dark. No overflow/page errors and zero axe violations for selected WCAG A/AA/2.1/2.2 tags. Demo expense survives reload. Screenshots in checks/ inspected at phone and desktop sizes.
- `node scripts/server-browser-check.mjs`: actual production Next runtime; signup, captured local verification email, onboarding, cash/card accounts, complete supplied financial fixture, reload. Cash 1350, card debt 10, income 500, gross 180, refunds 20, net expenses 160 and net flow 340. Owned persisted API matches. Phone and desktop screenshots inspected.
- `python main.py --screenshot checks/preview-adapter.png`: no-focus headless screenshot after 120 animation frames.
- `python main.py --self-test checks/self-test.json`: all 3 synthetic navigation/save/summary checks pass.
- `npm run db:migrate`: real disk database with WAL and enforced foreign keys.

Environment: Windows x64, Node v24.20.0, installed Microsoft Edge controlled by Playwright. A 10,000-record calculation takes roughly 10–17 ms in local runs; this is not a browser/large-write benchmark. No real phones, Safari or human usability timing tested.

## Resolved setup issue and checker limit

Early npm network requests were denied and automatic approval rejected Craft Anything's installation command. Dependencies later became available; offline lockfile generation succeeded. Native better-sqlite3 downloads were blocked; the officially supported Node 24 SQLite driver now powers actual persistence (DECISIONS.md). Application build and local runtime blockers are resolved.

Craft Anything rebuild_check passes the build but its native-app screenshot classifier still reports no executable. The supported Python preview adapter passes directly, and this is a Next website with out/, not a native finance executable. That comparison remains unverified and repeated retries are stopped. No original target exists for likeness comparison.

## Open launch coverage

All remaining M1/M2/M3 per-ID acceptance; complete translation/key-screen accessibility and keyboard/screen-reader review; true concurrent-process recurrence race/restart; complete account/session/deletion workflows; real Google sign-in and separate Drive consent; Drive service/scheduler/retention; real SMTP inbox; browser-closed cloud backup and clean production recovery; real-device Safari/Chrome; heavy write/dashboard benchmarks; human usability test. None is claimed verified.
