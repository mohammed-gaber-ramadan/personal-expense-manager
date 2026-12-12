# Verification — December 9, 2026

## AUTH-01 — Google sign-in recovery, December 12, 2026

On `feature/google-signin-recovery`, cancelling Google signup returns to signup. An expired callback opens sign-in. Both forms offer email, and an existing email account gets instructions to connect Google in Settings. English and Arabic messages update when the language changes. The sign-in provider and Settings now both require a client ID and secret.

The production build, 40 unit/integration tests, 330 translation keys and Craft Anything rebuild check passed. A separate Edge check found zero horizontal overflows or automated accessibility violations across 24 combinations of English/Arabic, light/dark and six palettes, using phone, tablet and laptop/desktop dimensions. A partial Google configuration showed the email fallback through the actual sign-in endpoint.

`npm run verify` passed. The browser report recorded 328 screen checks and 48 flows with zero failures, including cancellation in both languages and display modes at 320, 390, 768, 1024 and 1440 px. See `checks/m1/report.json` and `checks/server-browser-report.json`.

The local server fixture exercises the normal OAuth start and callback, intercepting Google's authorization page with a synthetic cancellation. It checks that signup cancellation keeps the original form, a stale request leaves the workspace protected, and cancelling a password-confirmed link keeps email sign-in available. All nine authenticated server flows passed using isolated SQLite and local email capture. A live Google sign-in and successful link/unlink still require provider credentials.

Windows checkout rules now match the formatter's line endings for source and test files. Local main matched the cached origin/main. GitHub was unreachable from the build environment, so remote freshness and pull-request creation remain open.

## Paid-feature roadmap addition — December 11, 2026 (EXP-03)

Branch: feature/paid-roadmap. Documentation-only change: PRODUCT, ROADMAP, BACKLOG, PAID-PLANS, README and CHANGELOG. No UI, financial logic, authentication, migration, dependency, secret, quota, price or billing change. The existing v0.5.0 application is preserved. No merge, commit, push, release or deployment performed.

All supplied recommendations are recorded as EXP-03-01–19 (including a billing prerequisite), M6/P3/Planned. Each has plan assignment, dependencies, acceptance criteria, implementation tasks and evidence state. First proposed Plus bundle: storage/managed backup, automatic monthly PDF/XLSX reports, Zakat/Hijri tools. Later Premium candidates include bank connections/OCR. Free tracking, CSV and encrypted backup/restore remain protected; own-Drive and email/in-app reminders retain their original free scope but are not newly implemented here.

Checks this turn:

- A focused document consistency check passed: all 19 unique child IDs have every required field; product, roadmap, plan and README cross-references exist.
- git diff --check passed (only line-ending conversion notices). Git confirms application source and test files are unchanged.
- npm run check passed: TypeScript, all 38 existing unit/integration tests, Next production build and synthetic static preview in out/. Evidence: checks/check-paid-roadmap.log. No paid-feature implementation test is implied.
- npm run check:i18n passed: 330 UI keys translated. No UI strings changed.
- npm run verify stopped at format:check: Prettier warns on 34 existing, unchanged source/test/script files. Evidence: checks/verify-paid-roadmap.log. This remains an open repository formatting gate; the whole verification suite is not claimed passed.
- Craft Anything rebuild_check passed the build and reported this would pass. No original target exists for visual likeness comparison. No new screenshots, browser/device/provider coverage claimed for a documentation-only change; existing reports are historical.

PowerShell blocks npm.ps1 in this environment; invoking npm.cmd ran the same package scripts successfully. Pricing, billing country/currency/provider, paid quotas, managed-backup recovery window and reviewed Zakat/calendar conventions remain product decisions, not coding blockers for this plan. Existing public-host/Google/Drive, real-device and manual screen-reader launch gates remain open. Next implementation work follows the remaining M1/M2/M3 gates; paid implementation needs the M6 product decision and governance review.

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

# Repeat and attachments — December 10, 2026 (0.5.0-preview)

Resumed `feature/recurring-expenses-attachments`, keeping the prior governance and unfinished implementation. This is a locally verified feature preview, not a merged or published release. REC-01/02 and LED-03 remain **In progress** as complete backlog items because their wider acceptance criteria extend beyond this owner's increment. The requested repeat controls, manager and attachment increment are **Verified locally**.

Final command: **`npm run verify` passed (exit 0)**. Evidence: `checks/verify-features.log`, `checks/features/summary.json`, `checks/features/report.json`, `checks/m1/report.json` and `checks/server-browser-report.json`.

- Formatting, TypeScript, 36 unit/integration tests, 326 translation keys, Next production build and static synthetic preview: passed.
- Baseline browser review: 188 screen records, plus 120 new configurations (5 widths × 2 languages × 2 display modes × 6 palettes). Each feature configuration checks Plan, new schedule, repeating transaction entry, receipt report and image viewer for overflow and viewport fit. Total reported screen/configuration records: **308; problems: 0**.
- Feature accessibility: axe WCAG A/AA scans at 390 px across both languages, both display modes and all six palettes on the five states; image/PDF viewer scans in the phone/desktop CRUD flows. Baseline screens retain their existing axe coverage. **No detected violations or page errors.** This is automated coverage, not a claim of full WCAG conformance or a manual screen-reader pass.
- **27 browser flows passed**, including 8 feature flows (English/Arabic × light/dark × 390/1440). They exercise Arabic-Indic amounts, repeat-off/manual defaults, two-file image/PDF upload, persistence after navigation/reload, image loading, PDF viewer shell, actual downloads, schedule edit/pause/resume/delete with preserved purchase amount, manager creation and invalid-amount feedback.
- **7 authenticated server flows passed** using a real temporary SQLite file and local email capture: original signup/onboarding/money fixture, new receipt/repeat UI, device revocation, password change and deletion. API integration tests additionally verify two verified users cannot access or link each other's files, stored metadata replaces forged metadata, stale writes retain blobs, file removal deletes blobs, encrypted file recovery and pre-restore safety bytes.
- Money sanity remains cash 1,350; card debt 10; income 500; gross expenses 180; refunds 20; net expenses 160; net flow 340. The 10,000-record deterministic calculation test also passed.
- Craft Anything `rebuild_check`: **build passed**. No original target exists for a likeness comparison.

Environment: Windows x64, Node 24.20.0, Next 16.5.1, installed Microsoft Edge controlled by Playwright. All records, files and accounts in these checks are synthetic. The expected Better Auth "Invalid password" warning comes from the regression that rejects the old password; it is not a failed test. Real SMTP/Google credentials were not used.

Inspected screenshots include `checks/features/plan-390-en-light-evergreen.png`, `rule-390-en-light-evergreen.png`, `reports-320-ar-dark-evergreen.png`, image/PDF previews and the final desktop views. Complete screenshot set is under `checks/features/`.

Migration/configuration: `003_attachments.sql` adds an owned SQLite blob table/index. No new deployment secrets. Existing v1 no-file archives remain supported; new archives/safety snapshots include attachment bytes. Account metadata from older forms is normalized without changing ledger balances. See RECOVERY.md and REPEAT-ATTACHMENTS.md.

Still open: real phone Safari/Chrome and screen readers; Google sign-in/Drive integration verification and Drive implementation; public HTTPS host with persistent disk, scheduled workers and production email/recovery drill. No account setup, merge, push, tag, release or deployment was performed. Next roadmap work is the remaining M1/M2 acceptance before the M3 launch gate.

# Repeating-record polish and Resend configuration - December 11, 2026

Aligned Starts/Ends labels, enabled expense/income changes for upcoming repeats while preserving posted history, saved the initial demo immediately, and added one-time recovery of missing starter repeats in older saved demos. Subsequent edits, additions and intentional deletions survive reloads. The guide now has ten chapters, including full repeating-record instructions in English and Arabic.

Passed: formatting, TypeScript, 38 unit/integration tests, 326 translated UI keys, production build and static preview. A focused feature review covered 12 configurations (320/390/1440 px, English/Arabic, light/dark, Evergreen), with 8 CRUD flows and no failures. The broader review used 390/1440 px, all six palettes at 390 px, and Evergreen for the feature matrix: 88 screen/configuration records and 27 flows passed, including guide progress and both translated repeating-record chapters. Seven authenticated server flows passed with an isolated SQLite database and local email capture. The final optional-type compatibility adjustment passed all seven recurrence/attachment regressions and a fresh production build. Craft Anything `rebuild_check` passed on that final build. Screenshots include `checks/m1/guide-repeating-en.png`, `checks/m1/guide-repeating-ar.png` and `checks/features/rule-1440-en-light-evergreen.png`.

Resend is now the configured SMTP provider; this supersedes the earlier historical Brevo provider references above. Local signup verification, verification resend and password-reset inbox delivery are owner-reported with the test sender and an isolated database; no real email was sent by this task. Public HTTPS deployment, verified-domain delivery to other recipients and deployed verification/reset links remain unverified. The deployment guide and `.env.example` contain placeholders only and explain these prerequisites. Nodemailer stays provider-agnostic, automated checks stay on local capture, and private configuration/test data stay ignored.

# In-app guide and complete "Add a record" chapter - December 11, 2026 (GUIDE-01, branch feature/recurring-expenses-attachments)

Owner report: the sidebar's "Guide & what's new" left the app for the public marketing page, and the "Add a record in seconds" chapter did not mention Repeat. Fix: the guide is now an app page (`?view=guide`) with the same sidebar, top bar, phone bottom navigation and selected menu item as the other pages, opened from the sidebar and the phone menu. Chapter buttons act on the current workspace (pages, or the Add transaction form) instead of opening the demo. The public `/guide/` page remains for visitors and shares the same chapter content. The "Add a record" chapter now has 11 labelled steps covering every form option: type, recent category shortcuts, main/subcategory, transfer destination, refund original, account, date, payment method, Posted/Pending, payee/source, notes, labels, Repeat (how often, end date, next-date preview), automatic posting and attachments (types and limits), and saving. Also fixed: the income form's "Source" label had no Arabic translation.

Passed with `npm run verify` (exit 0): formatting, TypeScript, 38 unit/integration tests, 330 translated UI keys plus a new guide English/Arabic parity check, production build, static browser check, M1 review with 328 screen records (in-app guide added at 320/390/768/1024/1440 px x English/Arabic x light/dark) and no overflow, page errors or axe WCAG 2.2 AA violations, 28 flows with no failures, and 7 authenticated server/ownership flows. New flow "In-app guide (GUIDE-01)": sidebar opens the guide inside the app with the menu item selected and no public header; the chapter text includes every form option; its button opens the Add transaction form with Repeat; Arabic RTL chapter complete; phone (390 px, dark) opens it from the menu with bottom navigation kept, no sideways scroll and axe clean. Craft Anything `rebuild_check` passed. Screenshots: `checks/m1/guide-in-app-1440-en.png`, `checks/m1/guide-in-app-1440-ar.png`, `checks/m1/guide-in-app-390-en-dark.png`, `checks/m1/app-guide-*.png`. One earlier run hit a single 30-second page-load timeout on the public guide in the screen matrix; it did not reproduce in two full re-runs. Not covered: real phones and manual screen-reader passes. Not merged, pushed or published.
