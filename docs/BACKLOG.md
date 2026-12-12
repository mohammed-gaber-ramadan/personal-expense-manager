# Backlog

Statuses: Planned, In progress, Implemented, Verified, Blocked. A partial implementation remains In progress. Exact acceptance contract is preserved below each ID.

## FND-01

Milestone: M0 | Priority: P0 | Dependencies: None

Status: Verified

Acceptance criteria: Create the repository, local setup, production configuration template, migration commands, continuous integration, and demo data. Provide sample environment variables with placeholders and exclude all real secrets and financial records from Git. Seed synthetic records only in demo or test mode.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Repository initialized; Next/React/TypeScript scaffold, environment template, CI, deterministic synthetic fixture and versioned migrations added. Dependency install is blocked; no lockfile or successful clean-checkout build yet.

Verification evidence: VERIFICATION.md: native tests; rebuild_check failed because Next is not installed.

M0 verification update: Next build, typecheck, 17 tests and real-disk signup/verification-to-ledger browser fixture pass. Twenty overview viewport/language/theme cases pass axe with no overflow/page errors. See M0-DELIVERY.md and checks/. Later milestone scope remains open.

## FND-02

Milestone: M0 | Priority: P0 | Dependencies: None

Status: Verified

Acceptance criteria: Define the workspace, profile/preferences, accounts, payment methods, category tree, transactions/entries, labels, recurrence rules/occurrences, backup schedules/jobs/history, and audit events. Add migrations and document which objects are in a portable backup. Publish data model and financial invariants.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Ownership schema, workspace aggregate and projections, audit, recurring and backup operational tables implemented. Money and backup invariants documented. Complete model review and production-driver integration remain.

Verification evidence: 10 native tests passed; migration integrity, composite ownership and occurrence uniqueness checked with actual SQLite.

M0 verification update: Next build, typecheck, 17 tests and real-disk signup/verification-to-ledger browser fixture pass. Twenty overview viewport/language/theme cases pass axe with no overflow/page errors. See M0-DELIVERY.md and checks/. Later milestone scope remains open.

## FND-03

Milestone: M0 | Priority: P0 | Dependencies: None

Status: Verified

Acceptance criteria: Build the token system, app shell, responsive navigation, translations, reusable money/date inputs, category picker, confirmation patterns, and chart primitives. Demonstrate one real expense form from login or test session to persisted ledger and calculated summary in an isolated environment. Complete production authentication in M1.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Adaptive shell, tokenized themes, Arabic RTL/preferences, exact amount input, category shortcuts, dialogs, chart and ledger written. Brand configurable. Full translation/accessibility pass and persisted vertical slice through normal server entry remain.

Verification evidence: Source implemented; native numeral tests pass. Browser/screenshots/build blocked.

M0 verification update: Next build, typecheck, 17 tests and real-disk signup/verification-to-ledger browser fixture pass. Twenty overview viewport/language/theme cases pass axe with no overflow/page errors. See M0-DELIVERY.md and checks/. Later milestone scope remains open.

## AUTH-01

Milestone: M1 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: In progress (Google parts blocked on owner-provided OAuth credentials)

Local recovery increment (2026-12-12): cancelled Google authorization returns to the originating form, stale callbacks return to sign-in, and existing-account conflicts explain the Settings linking path in English and Arabic. Live Google approval and successful identity linking still require a configured provider.

Acceptance criteria: Implement signup and signin with **Continue with Google** for Gmail or other Google accounts, and signup and signin with email and password. Include email verification, password reset with expiring single-use tokens, signout, protected routes, session expiry and revocation, accessible form feedback, and rate limits. Handle denied or stale Google consent and duplicate email safely. Link or unlink signin methods through explicit authenticated confirmation and verified identity, prevent orphaning the account, and test existing email-password users who later connect Google. Keep Drive linking separate.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Better Auth configuration/route, email/password and Google forms, verification/reset email adapter, session expiry/recent-auth check, origin checks and library rate limits written. 2026-12-09 (session 2): implicit linking disabled (`disableImplicitLinking`), so a Google sign-in never silently joins an existing email account; Settings → Sign-in methods links Google only while signed in, after password re-check (`/verify-password`) and an explicit confirmation checkbox; unlink requires password and is refused for the last remaining method (no orphaned accounts); denied consent returns to Settings with a "nothing changed" message. Signed-in devices list with per-device and all-other-devices sign-out.

Verification evidence: Local Better Auth 1.7.30 on the production Next runtime (`node scripts/server-browser-check.mjs`): email signup, captured verification email, second device sign-in listed then revoked (API 401 afterwards), password change (old password refused, new accepted), unverified second user denied workspace access. December 2026 (owner, isolated local account and database, Brevo SMTP relay through the existing Nodemailer adapter): sign-up verification, a **Resend verification email** request and a password-reset email arrived in a real inbox; the verification link worked and sign-in succeeded after reset. The resend action (sign-in and sign-up screens, bilingual, same response whether or not the address has an account) is covered by the server browser check with local capture. Public production delivery not yet verified. Remaining: Google sign-in, link/unlink and denied/stale consent need real Google OAuth credentials (owner setup, see DEPLOYMENT.md); not verified.

## ONB-01

Milestone: M1 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: In progress

Acceptance criteria: Offer language, theme, time zone, and reporting currency at onboarding. Give users the option to create their first account and use editable starter categories. Include a first-transaction path, a clean empty state, and a clearly labeled demo mode with isolated data.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Preferences onboarding, starter categories, first-account path and isolated synthetic browser demo written. Complete localized empty-state flow after real verification remains.

Verification evidence: Demo fixture financial tests pass; onboarding browser check pending.

## ACC-01

Milestone: M1 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Verified (local fixtures, demo browser flow; real devices pending)

Acceptance criteria: Create, edit, order, and archive cash, bank, credit card, and e-wallet accounts with names, colors, optional icons, opening balances, current balances, and balance adjustments. Add cash, debit/credit card, bank transfer, e-wallet, and custom payment methods tied to an account where applicable. Allow multiple methods for one account. Clearly distinguish which account changed balance and how the payment was made. A card used as a method for an account and the corresponding liability balance must not create two deductions.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Cash/bank/credit/wallet accounts, openings, calculated balances, default tied methods and archive safety written. Session 2: edit (name, colour, icon picker; type fixed after creation), move up/down ordering (archived accounts skipped), archive/restore, balance adjustment to an entered actual balance (or amount owed for cards) recorded as a balanced `adjustment` with `increase`/`decrease` direction and excluded from income/expenses; payment methods of type cash, debit, credit, bank transfer, e-wallet and custom, several per account, edit/archive/restore; credit methods only on credit-card liability accounts and cash methods only on cash accounts so a card purchase deducts once. Account cards say Asset/Liability, "Current balance"/"Amount owed" and list their methods; transaction details show account and payment method separately. Full statement reconciliation is ACC-02 (M5).

Verification evidence: `tests/m1-management.test.ts` (edit/reorder keeps balances; adjustments both directions, balanced, out of income/expenses; methods per account, credit-only-on-card, archived method refused, card purchase changes only the liability). `scripts/m1-browser-check.mjs` flow: rename, reorder, add method, adjust to 2,000.00, survives reload. Money sanity fixture still exact on the real server.

## CAT-01

Milestone: M1 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Verified (local fixtures, demo browser flow; real devices pending)

Acceptance criteria: Provide separate Expense and Income trees, each with a parent level and one level of subcategories. Create, edit, move, sort, archive, and safely reassign categories within the same type. Include `Uncategorized` for each tree. Every parent and child has an icon with a safe default, plus a user-selectable color. Seed editable expense categories such as Food, Transport, Housing, Utilities, Shopping, Health, and Entertainment, and income categories such as Salary, Freelance, Gifts, and Other. Prevent cycles, cross-type assignment, invisible orphaned children, and unsafe archiving when active recurrence references need attention.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Separate trees, two-level parent validation, localized optional names, icons/colors and archive guards written. Session 2: income tree gains its own protected `Uncategorized` (added to existing workspaces and old demo data by `upgradeState`, never duplicated); nested tree view; edit (name, optional Arabic name, parent, colour, 27-icon picker); move to another parent of the same type; sibling ordering; archive/restore (restoring a child under an archived parent is refused); "Move records and archive" reassigns transactions, recurring rules and budgets (target budget wins on month clashes) to an active category of the same type, keeping every period total unchanged. Archived categories stay in history, filters and reports and are unavailable for new records.

Verification evidence: `tests/m1-management.test.ts` (cross-type parent refused, parent-with-children nesting refused, self-parent refused, sibling sort, Uncategorized protected in both trees, archive blocked by active children and by active recurring rules, reassignment keeps totals identical, archived category refused for new records, upgrade idempotent). Browser flow: Transport moved above Food; Entertainment records moved to Shopping and archived; ledger filtered by Shopping shows the moved record.

## LED-01

Milestone: M1 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Implemented

Acceptance criteria: Record, view, edit, duplicate, trash, and restore expenses, income, transfers, refunds, opening balances, and adjustments. Fields include amount, posting date, account, payment method when relevant, category/subcategory when relevant, optional payee or source, notes, and labels. Support pending and posted states for eligible records. Validate currency and signs, handle duplicates and concurrent updates, and carry consistent outcomes through transactions, accounts, reports, and backups.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Expense/income/transfer/refund forms, posted/pending, version conflicts, duplicate/trash/restore actions, linked-refund guards and balanced entries written. Session 2: adjustments in both directions (via Accounts → Adjust balance), Undo on the confirmation after trash/restore/archive, detail view shows payment method, destination account or balance change. Opening balances and adjustments are corrected by trashing and recording a new adjustment rather than edited in place (stated in the detail view). Archived payment methods cannot be chosen for new records.

Note: per-record browser checks in Arabic on real devices still open.

Verification evidence: Sanity, pending/trash and over-refund tests pass; real-server flow covers expense, income, transfer and refund through HTTP; browser flow trashes a record and restores it with Undo.

## LED-02

Milestone: M1 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Implemented

Acceptance criteria: Build an account register and a unified ledger. Include search, date and amount ranges, filters for type, parent/child category, account, payment method, label, and status, sort, and pagination or accessible incremental loading. Preserve deep-linkable filters when navigating. Include helpful zero matches and distinctions between uncategorized and archived items.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Unified register with search, dates, account/category/type/status, accessible load-more and partial URL state written. Session 2: one shared `filterLedger` (src/lib/ledger.ts) adds min/max amount (Western or Arabic-Indic digits), payment method (or none), label, parent-includes-children and an "Uncategorized (both trees)" option, archived items marked in pickers, four sort orders, and the address bar mirrors view, period/custom dates and every filter so links reopen the same records. Account cards open that account's register. Zero matches offer "Clear filters" and widen to the year. Remaining: running-balance column in the single-account register.

Note: running balance column open.

Verification evidence: `tests/m1-management.test.ts` LED-02 (range, label, method, uncategorized, parent, sort, Arabic-Indic bounds, URL round trip, invalid sort rejected). Browser flow: deep link `min=500&max=1000&sort=amount-desc` restores the controls and only in-range sorted rows; changing sort rewrites the URL keeping the other filters.

## DASH-01

Milestone: M1 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Implemented

Acceptance criteria: Build a comprehensive overview with Today, This Month, Last Month, This Year, and Custom periods. Include income, net expenses, net flow, account balances, spending by category and payment method, income sources, spending and income over time, largest expenses, recent transactions, and prior comparable period deltas. Use meaningful period comparisons, empty states, separate pending data, and consistent definitions. Support chart legends, accessible alternatives, and click-through to exact records. Use one calculation layer for totals across the app.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Income/net-expense/net-flow summaries, accounts, category drill-down, time chart and recent records use shared calculation functions. Session 2: comparison with the prior comparable period (previous month, previous year, or same number of days) on all three summary cards with "No prior data" when there is nothing to compare; pending records shown apart with their own income/net-expense amounts and a link to the pending ledger; income sources by parent category; net spending by payment method (refunds reduce the original purchase's method); five largest expenses; every bar/legend row opens the ledger with the exact filter and the current period. All in src/lib/finance.ts.

Note: chart text/table alternative for the time chart beyond per-bar labels still to review with a screen reader.

Verification evidence: `tests/m1-management.test.ts` DASH-01 (prior periods incl. February, year and arbitrary ranges; pending excluded from posted totals; income sources, payment-method and category breakdowns each sum to the posted totals; largest list ordered). Browser flow: three deltas rendered, insight panels present, payment-method row opens `view=transactions&method=…`. 100 screen checks (5 screens × 320/390/768/1024/1440 × en/ar × light/dark): no overflow, no page errors, zero axe WCAG 2.2 AA violations.

## CFG-01

Milestone: M1 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Implemented

Acceptance criteria: Include profile and preferences, language/theme controls before and after signin, time zone, start-of-week display, password and session management, account-data export and deletion workflows, and clear handling of cloud copies. Require recent authentication and confirmation for sensitive operations. Document site data retention and backup-deletion behaviors. Keep private financial data out of cached signed-in HTML or publicly accessible pages.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Language/theme/zone/currency/start-of-week preferences, signout and recent-auth guard written. Session 2: Settings → password change (signs out other devices), signed-in devices with revoke, sign-in methods, and "Delete account and data" requiring the password plus typing DELETE. Deletion removes, in one transaction, every workspace row, schedule, backup job, restore snapshot and stored Drive credential, then the user and sessions (Better Auth `deleteUser` + `deleteWorkspaceData`). The screen states that downloaded archives and files in the user's own Google Drive are not deleted. Retention is documented in docs/RECOVERY.md.

Note: verified on the local production runtime. Google-only accounts rely on the 10-minute fresh-session rule, not yet exercised with real Google.

Verification evidence: `node scripts/server-browser-check.mjs`: device revoke (401 afterwards), password change, account deletion via the UI, sign-in refused afterwards and zero rows left in user-owned tables for the deleted user (other user untouched).

## REC-01

Milestone: M2 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: In progress

Acceptance criteria: Create recurring expenses and income from scratch or from an existing transaction. Support weekly, monthly, yearly, and custom intervals in those units, plus daily where useful. Include start date, optional end date or occurrence count, next date preview, account, category, content, and amount. Choose manual confirmation by default or explicit automatic posting per rule. Treat a monthly date that does not exist as the last day of that month and resume the original day when it exists. Use an equivalent explicit February 29 rule and show it in the preview. Compute schedules in the configured local time zone and retain the intended due date after a worker restart.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Expense/income entry now offers Repeat (off by default), end date, manual confirmation by default and explicit auto-post. Plan supports create/edit/pause/resume/delete, custom intervals, next dates, short-month and leap-day explanations. Editing applies new dates from the workspace's current local date and preserves posted amounts/dates. Count remains a domain field without a UI control; complete M2 gate remains open.

Verification evidence: `tests/recurring-attachments.test.ts` covers first-record identity, no double posting, pending totals, month-end behavior and history-preserving edits. Full feature browser results are recorded in VERIFICATION.md.

## REC-02

Milestone: M2 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: In progress

Acceptance criteria: Build a recurring rules manager and due/upcoming list or calendar, with scheduled, due, overdue, posted, skipped, and paused states as appropriate. Enable skip, snooze, mark paid/received, resume, end, and edits to this occurrence or future occurrences. Preserve posted history. Store each occurrence with a unique rule plus original due-date identity. Apply worker and manual posting under the same uniqueness and transaction rules so retries, duplicate schedulers, and simultaneous actions cannot post twice. Show overdue items separately and test bounded catch-up after downtime.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Due/upcoming/overdue list, mark paid/received, skip, manager create/edit/pause/resume/delete, stable occurrence identity, shared transaction mutation and bounded one-shot worker implemented. Deleting a schedule keeps financial records and receipts. Snooze, occurrence-only edits, separate overdue section and true concurrency/restart scenarios remain. The existing generator is bounded at 600 slots; longer-lived rules still need cursor-based catch-up.

Verification evidence: Retry domain test, SQLite uniqueness, manager history and encrypted-rule roundtrip tests pass; simultaneous worker/API test remains pending. Browser flow evidence in VERIFICATION.md.

## PLAN-01

Milestone: M2 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: In progress

Acceptance criteria: Add monthly overall and category budgets with planned, used, remaining, and exceeded states. Calculate usage from posted expenses net of applicable refunds. Parent budgets include child spending. When both parent and child limits are shown, present the child as a nested limit and count the underlying spending once in total. Include in-app budget warnings and privacy-conscious reminder settings.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Overall/category monthly budgets calculate net-refund usage and parent inclusion. Explicit nested-limit presentation, reminder settings and threshold warnings remain.

Verification evidence: Core usage checked in money fixture; planning UI not run.

## DASH-02

Milestone: M2 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: In progress

Acceptance criteria: Add upcoming bills and income, overdue items, recurring commitments, monthly budget progress, and a forecast preview for the next 30 days. Keep projected values visually and semantically distinct from actuals. Separate scheduled, overdue, and posted occurrences. Link each card to the relevant Plan or Transactions view.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Upcoming and overdue payments, budget progress and separate projected 30-day net-flow view written. More complete overview links/commitment widgets and forecast usability remain.

Verification evidence: Source only; actual-vs-projected browser scenario pending.

## BKP-01

Milestone: M3 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: In progress

Acceptance criteria: Export a complete per-workspace backup file. Use a consistent snapshot and versioned portable format with manifest, schema version, creation time, file inventory, data counts, integrity metadata, and an authenticated encrypted payload. Include accounts, methods, categories/icons, transactions and entries, labels, rules and occurrences, budgets, and user preferences. Extend the format to cover attachments and later finance data when those features ship. Exclude passwords, sessions, tokens, signing keys, other users’ records, and raw app secrets. Document the contract and provide a backup from an older supported schema as a test fixture. Offer independent transaction CSV export for spreadsheets. Clearly label CSV as a report export.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Versioned authenticated encrypted envelope now includes content-validated attachment bytes and inventory/counts; missing or duplicate files fail export/restore. CSV includes file names as report data. Old v1 archives without files remain readable. Authenticated restore atomically replaces owned files with workspace data; its pre-restore snapshot includes old file bytes. Fixture compatibility policy documented; historical released archive fixture remains open.

Verification evidence: `tests/attachments-api.test.ts` verifies authenticated export/restore, original file bytes, protected downloads, rollback on stale writes and attachment-inclusive safety snapshots. Existing recovery/crypto tests cover wrong passphrase, corruption and future versions.

## BKP-02

Milestone: M3 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: In progress

Acceptance criteria: Restore from an uploaded archive with recent authentication and explicit confirmation. Validate format, version, integrity, decryption, size limits, schema, money invariants, and references before changes. Preview the date, originating workspace facts without exposing unrelated account data, object counts, and impact. For launch, use atomic workspace-data replacement or restoration into an empty workspace. Capture a recoverable pre-restore snapshot, stage and check all data, stop conflicting writes or jobs while applying it, and ensure failure leaves current data usable. Preserve the destination account’s identity, current sessions, and Drive connection. Reset or reconcile scheduled work so old occurrences and backup jobs cannot duplicate postings. Reject corrupted files and unknown future schema versions with actionable errors. Test actual recovery into a clean environment.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: File/size/version/decryption/reference/money checks, preview, REPLACE confirmation, fresh session, optimistic revision and atomic deployment-key-wrapped pre-restore snapshot written. Complete HTTP clean-environment recovery and rollback tests remain.

Verification evidence: Cryptographic failure checks pass; complete restore tests require dependencies.

## DRV-01

Milestone: M3 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Let the authenticated user explicitly connect or disconnect a Google Drive account after signin, including users registered by email and password and users who choose a different Google account for backups. Use Google OAuth with server-side code exchange, CSRF-protected state, and offline authorization for background work. Keep Google identity signin scopes separate from Drive consent. Request least privilege with `drive.file` for app-created backups in a visible, app-managed folder. Use app-owned file IDs or metadata to identify managed files. Store refresh credentials encrypted, handle refresh, revocation, declined consent, quota, deleted folders/files, and reauthorization. Allow choosing a listed app-created backup for restore and keep local file upload available for a downloaded copy. Disconnecting stops jobs and removes local integration credentials. Clearly show that existing Drive files remain unless the user explicitly chooses deletion for app-managed copies.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: UI clearly discloses no connection. OAuth/token/folder/file service not yet implemented; operational tables and exact provider setup contract prepared. Both implementation work and external credentials remain.

Verification evidence: No provider calls; not verified.

## DRV-02

Milestone: M3 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Provide Backup Now, daily/weekly/monthly cloud schedules, selectable time and time zone, retention policy, and backup history. Display last verified backup, next scheduled run, failures, and actionable retry or reconnect states. Use a persistent scheduler, per-workspace job leases, stable schedule-slot IDs, idempotent writes, timeouts and bounded retry. Reconcile interrupted uploads without creating multiple files for the same backup slot. Keep history across service restarts. Confirm the cloud backup’s integrity before marking success or pruning older app-managed backups. Preserve a known-good backup on failure. Backups must run with the browser closed, and schedule times must handle time-zone changes and daylight-saving transitions predictably.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Durable schedule/job tables reserved; cloud upload scheduling, leases, retention, interrupted-upload reconciliation and DST policy remain to implement after local gates.

Verification evidence: No cloud backups run.

## BKP-03

Milestone: M3 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: In progress

Acceptance criteria: Encrypt portable backups using a user-chosen recovery passphrase, a standard password KDF with unique salt, and authenticated encryption from maintained libraries. Use a random nonce and authenticated format metadata. Prompt and explain recovery during setup. Manual backups need not retain the passphrase. When scheduled backups are enabled, explicitly explain that unattended jobs require server-accessible backup key material. Store an equivalent derived key, or a passphrase when strictly needed by the format, only as a credential wrapped by a separate deployment key or managed secret store. Apply the same protection to credentials for Drive. Include algorithm, KDF parameters, key/version metadata, and a tested recovery path for older archives. Do not log keys or use a default password. Explain that changing the passphrase affects future backups and existing encrypted archives still need their original recovery passphrase. Establish a documented process for operator database backups using SQLite’s consistent backup APIs, covering stored files as applicable and testing recovery separately from the per-user archive.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: PBKDF2/AES-GCM, random salt/nonce/authenticated metadata, passphrase rules, deployment-key wrapper and consistent operator backup command written. Scheduled derived-key consent/storage, historical format fixture on next schema and operator recovery drill remain.

Verification evidence: Cryptographic tests pass; operator backup and complete restored model not yet verified.

## REL-01

Milestone: M3 | Priority: P0 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Blocked

Acceptance criteria: Finish performance checks, accessibility and RTL review, signed-in and public page metadata, docs, logging, health checks, CI, deployment, email, Google OAuth setup, scheduling, persistent storage, and recovery runbooks. Document Google credentials, redirect URLs, consent setup, required deployment secrets, and local substitutes. Build an account data deletion flow that stops future jobs and says which server or Drive copies may remain under the applicable retention settings. Test backup and restore from a genuine linked Google Drive account on a real deployment before marking the integration verified for launch.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Full build and UI gates blocked by dependency-install restriction. Deployment, email/Google setup and recovery docs prepared; health endpoint, retention/deletion, full CI and real-provider/device smoke tests remain.

Verification evidence: Exact blocked commands and native checks recorded in VERIFICATION.md.

## REP-01

Milestone: M4 | Priority: P1 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Add a reporting workspace with saved periods and filters, category and subcategory trends, income sources, account versus payment method breakdowns, cash flow, budget variance, calendar view, monthly and yearly comparisons, and drill-down. Provide accessible print layouts and CSV exports consistent with the selected filters.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Verification evidence: Not yet run.

## IMP-01

Milestone: M4 | Priority: P1 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Add bank statement or app-export CSV import with field mapping, date/number formats, preview, duplicate candidates, row validation, and actionable errors. Ask the user to map importing accounts and review transfers before import. Save compatible mapping presets, keep provenance and batch IDs, support idempotent retries, and allow atomic rollback of an import subject to handling any subsequent edits. Test multiple CSV locales and guard spreadsheet exports against formula execution from user-provided text.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Verification evidence: Not yet run.

## LED-03

Milestone: M4 | Priority: P1 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: In progress

Acceptance criteria: Add split transactions with exact allocation totals, saved templates, quick duplicate, favorite categories, suggested recent payees, saved filters, and safe bulk recategorization, tagging and trash with a preview and undo where practical. Handle refunds against split allocations and retain source lineage. Add receipt attachments with upload limits, private ownership checks, thumbnails, delete controls, and matching backup/restore behavior.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Implementation update: Owner explicitly brought receipt attachments into the current feature branch. Expense/income/refund create/edit supports up to 5 JPG/PNG/WebP/GIF/PDF files, 5 MiB each and 25 MiB per workspace. Content allowlist, private ownership, thumbnails, image/PDF viewer, download, edit/remove, reports/ledger file filter and matching encrypted backup/restore implemented. Files reside in SQLite; demo files use isolated IndexedDB. Remaining LED-03 scope (splits, templates, favorites, saved filters and bulk actions) stays planned.

Verification evidence: tests/recurring-attachments.test.ts and tests/attachments-api.test.ts; browser evidence and limits in VERIFICATION.md.

## PLAN-02

Milestone: M4 | Priority: P1 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Add per-category budget rollover by explicit choice, configurable monthly cycles, one-off budgets, known upcoming subscription commitments, and savings targets with contribution tracking. Ensure rollover and comparison logic avoid category double counting. Use actual transfers or explicit allocations for goal contributions. Disclose projected amounts and uncertainty in the cash flow forecast.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Verification evidence: Not yet run.

## UX-01

Milestone: M4 | Priority: P1 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Add installable PWA affordances, accessible shortcuts, CSV/XLSX export where justified, and optional email or web reminders that protect financial privacy. Document the network requirement clearly. Keep financial routes and API results out of shared or service-worker caches unless a separately reviewed offline design is implemented.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Verification evidence: Not yet run.

## FX-01

Milestone: M5 | Priority: P2 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Add multi-currency accounts, manual or provider-supplied rates with source/time, historical report conversion, rounding policy, and balanced cross-currency transfers with separate fees. Preserve original and converted values and record the applied rate. Require a rate or explicitly show missing data. Migrate existing workspaces and old backups with numerically stable results.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Verification evidence: Not yet run.

## ACC-02

Milestone: M5 | Priority: P2 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Add bank reconciliation with cleared/uncleared states, ending-balance checks, discrepancy review, statement import matching, attachments, and a history of reconciliation changes. Add credit card due dates, statement cycles, and installment tracking with transparent treatment for principal and fees. Include liabilities in a net worth trend and distinguish historical recorded balances from estimates.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Verification evidence: Not yet run.

## INS-01

Milestone: M5 | Priority: P2 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Add rule-based auto-categorization with previews, merchant aliases, duplicate suggestions, month-end review, and explainable spending change notifications. Keep all suggestions editable and auditable and avoid sending financial details to an external model by default.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Verification evidence: Not yet run.

## EXP-01

Milestone: M6 | Priority: P3 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Test demand and feasibility for household workspaces with invite/roles, offline capture and conflict resolution, native mobile wrappers, and bank connectivity using authorized providers with consent and reconciliation. Define per-feature security and data ownership prerequisites. Stay within single-user scope until these are approved.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Verification evidence: Not yet run.

## EXP-02

Milestone: M6 | Priority: P3 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Evaluate optional receipt OCR or AI-assisted categorization using opt-in inputs and reviewed suggestions. Benchmark it against deterministic rules and report extraction accuracy, correction rate, latency, and cost. Keep users in control of storage, external data sharing, and categorization. Never allow an AI model to set balances, create postings, or replace backups without an explicit user action and deterministic validation.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Verification evidence: Not yet run.

## EXP-03

Milestone: M6 | Priority: P3 | Dependencies: Previous milestone gate; shared financial and ownership invariants

Status: Planned

Acceptance criteria: Evaluate self-host distribution or paid hosted subscriptions after usage feedback. Document who would pay, what feature merits payment, support costs, and effects on ownership and export. Keep all user data exportable and portable across editions.

Implementation tasks: schema and domain logic; server ownership and validation; UI and localization; regression coverage.

Verification evidence: Not yet run.

## GUIDE-01

Milestone: M1 (supports FND-03 navigation and ONB-01 help) | Priority: P0 | Dependencies: FND-03 app shell, REC-01 entry Repeat, LED-03 attachments

Status: Verified (local checks passed; owner reviewed on the branch and approved the merge on 2026-12-11; released in v0.5.0)

Acceptance criteria: Signed-in and demo users open "Guide & what's new" from the sidebar and the phone menu as a page of the app: same sidebar, top bar, bottom navigation and selected menu item as other pages, address `?view=guide`, never the public marketing header. Chapter actions act on the current workspace (pages, or the Add transaction form) instead of opening the demo. The public `/guide/` page stays for visitors. The "Add a record in seconds" chapter documents every option of the Add transaction form, including Repeat (how often, end date, next-date preview, automatic posting) and attachments, in English and Arabic.

Implementation tasks: shared `GuideContent` for public and in-app pages; `guide` app view and menu wiring; complete add-form chapter with labelled steps; container-query layout for the narrower app column; Arabic coverage check for guide texts; browser flow at desktop/phone, English/Arabic, light/dark with axe.

Verification evidence: `npm run verify` passed on 2026-12-11; new browser flow "In-app guide (GUIDE-01)" in scripts/m1-browser-check.mjs; screenshots checks/m1/guide-in-app-*.png and checks/m1/app-guide-*.png; details in VERIFICATION.md. Real-device coverage not claimed.

## Latest verification correction

Earlier per-item notes describe work before dependency access recovered. Authoritative current results are in VERIFICATION.md. M0 is verified locally. The driver is Node 24 SQLite (DECISIONS.md), and a lockfile exists. AUTH-01 has verified local signup/email/reset/revocation and two-user isolation; Google and deliberate linking remain open. BKP-01/02/03 now have authenticated preview/restore/rollback/snapshot tests. Charts use actual totals and exact period drill-downs. No public launch acceptance is implied.
