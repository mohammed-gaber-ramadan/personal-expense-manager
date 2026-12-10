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

# Session 2 — December 9, 2026 (M1 management, filters, overview, security)

Passed locally (Windows x64, Node v24.20.0, Edge via Playwright; synthetic data only):

- `npm run typecheck`, `npm run format:check`, `npm run build` (Next 16.5.1).
- `npm test`: 24 tests (7 new in `tests/m1-management.test.ts` for ACC-01, CAT-01, LED-02, DASH-01).
- `npm run check:i18n`: all 220 literal UI strings have Arabic (brand name "Google Drive" kept in Latin script).
- `node scripts/m1-browser-check.mjs`: 100 screens — Overview, Transactions, Accounts, Categories, Settings × 320/390/768/1024/1440 × English/Arabic × light/dark — with no horizontal overflow, no page errors and zero axe WCAG 2.0/2.1/2.2 A/AA violations; plus 7 flows (deep-linked filters, overview drill-down, account edit/reorder/method/adjustment surviving reload, category reorder and move-records-then-archive, trash + Undo, Arabic RTL accounts screen, no page errors). Screenshots in `checks/m1/`, inspected at 320, 390 and 1440.
- `node scripts/browser-check.mjs`: original 20 overview cases still clean.
- `node scripts/server-browser-check.mjs` (production Next runtime, real SQLite file, local mail capture): money-sanity fixture exact (cash 1,350, card debt 10, income 500, gross 180, refunds 20, net expenses 160, net flow 340); second device listed then revoked; password change; unverified second user denied; account deletion via the UI leaves no rows for that user.

Found and fixed during review: green "better than last period" text failed contrast (now uses the primary token, white on the net-flow card); Accounts header buttons overflowed at 320 px (now wrap); new security section lacked card padding.

Still not verified: Google sign-in, linking and denied consent (no OAuth credentials); real SMTP delivery; Drive; real phones and Safari; screen-reader pass; 10,000-record browser benchmark. (The Craft Anything screenshot stage was later resolved with the Electron preview shell; see DECISIONS.md.)

# Session 3 — December 10, 2026 (v0.3.0: phone menu, add form, guide, home page)

Owner requests delivered: full-height phone main menu (replaces the small "More" pop-up); designed security section in demo Settings; theme button icon tied to the theme actually shown (also when following the device); add form asks for the category first, with main category + subcategory pickers and the five most recently used categories as shortcuts, and remembers the last account; editable starter subcategories; interactive guide at /guide/ (9 chapters with progress, benefits, questions, version 0.3.0 and what's new); new marketing home page at /welcome/ and for signed-out visitors, keeping demo, sign-up and sign-in.

Passed locally: typecheck, format, 24 tests, check:i18n (232 keys), browser-check.mjs (20), m1-browser-check.mjs (140 screens incl. home and guide at 5 widths in en/ar light/dark with no overflow, page errors or axe WCAG 2.2 AA violations; 12 flows), server-browser-check.mjs, Craft Anything rebuild_check.

Not verified: real phones/Safari, screen-reader pass, Google/SMTP/Drive providers.

# Email delivery and resend — December 10, 2026 (AUTH-01, branch feature/themes-charts-currency)

Owner-verified (isolated local account and database, Brevo SMTP relay via the existing Nodemailer adapter, settings only in the ignored `.env.local`): a fresh sign-up email, a **Resend verification email** request and a password-reset email arrived in a real inbox; the verification link worked; sign-in succeeded after the reset. Public production delivery is not yet verified.

Builder checks on this computer (Windows x64, Node 24.20.0, synthetic `@example.test` accounts, local capture only):

- `npm run format:check`, `npm run typecheck`, `npm test` (30 tests), `npm run check:i18n`, `npm run build`: passed.
- `node scripts/server-browser-check.mjs`: passed — sign-up, captured verification email, **resend from the sign-in screen produces a new captured message whose link completes verification**, onboarding, money-sanity totals, device sign-out, password change, account deletion. It ran with the real provider present in `.env.local`; all test messages were written to `data/mail`, so none were sent through the provider.
- Craft Anything rebuild_check: build passed.
