# Repeat and attachment feature delivery

Released in v0.5.0 (11 December 2026), merged into `main` from `feature/recurring-expenses-attachments` after owner review. Not pushed or published.

## Owner's feature checklist

- Feature governance and feature branch: retained from the prior session.
- Repeat on expense/income entry: implemented, off by default. Manual confirmation is the default; automatic posting needs explicit selection and a scheduled server worker.
- Manager in Plan: create/edit/pause/resume/delete with next-date preview. Edits change future schedule generation from the current workspace date. Posted amounts and dates remain. Delete confirmation explains that financial history is retained. Short months clamp to the last day, then return to the original day; leap-day rules show February 28 in non-leap years.
- Attachments: images (JPG, PNG, WebP, GIF) and PDF; five per record, 5 MiB each, 25 MiB per workspace. Content signatures, authenticated ownership, private previews/downloads, edit/remove, report gallery and ledger filter. Files belong to exactly one record. Duplicating a record starts without receipts or its old schedule.
- Backup/recovery: encrypted archive contains owned attachment bytes. Server restore and safety snapshot include files, atomically. Trash retains receipts; removing a receipt on save deletes its blob. Operator SQLite backups include blobs. No passwords, sessions or provider credentials enter the portable archive.

## Run and verify

From this application directory: `npm ci`, `npm run db:migrate`, `npm run build`, then `npm start` to use real local authentication and SQLite. `out/` is the synthetic static preview only. `npm run verify` runs formatting, types, unit/integration tests, translation coverage, build and finite demo/server browser suites. `node scripts/feature-review.mjs` reruns just the feature matrix. Results and screenshots are in `checks/features/`, `checks/m1/` and `checks/server-browser-report.json`.

Migration: `003_attachments.sql`, an owned SQLite blob table and lookup index. No new secrets or services. Portable schema stays at v1 with optional attachment metadata/files and rule effective-date fields; old v1 archives without them remain readable. Recovery snapshots with files use `{state, files}`; old no-file snapshots still use the state directly.

## Boundaries

The current feature request does not complete every item within REC-01/02 or LED-03. Occurrence-count UI, snooze, occurrence-only changes, cursor-based processing beyond the existing 600-slot bound, genuine concurrent worker/API recovery tests, splits, templates and bulk actions remain tracked in BACKLOG.md. Scheduled posting requires the host worker; the static demo has no background scheduler. Real phone Safari/Chrome, screen-reader usability observations, Google sign-in/Drive and public hosting checks remain unverified. No original target exists for a visual likeness comparison.

The owner can now try the branch before any merge or publication. The wider public launch remains in progress.

## Verification result

`npm run verify` passed: 36 unit/integration tests, 326 translated keys, build, 308 browser screen/configuration records with zero reported problems, 27 browser flows and 7 authenticated server flows. The new matrix covers 120 language/theme/palette/width combinations and five states per combination. New axe coverage runs at 390 px across all themes; phone/desktop CRUD flows also scan image/PDF previews. See VERIFICATION.md for the exact coverage, screenshots and remaining limits. Craft Anything rebuild_check also passed.
