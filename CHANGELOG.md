# Changelog

All notable changes. Versions follow `src/lib/release.ts`, which also feeds the in-app "What's new". Detailed notes live in `docs/releases/`.

## [0.5.1] - 2026-12-12 - Google sign-in recovery

Notes: [docs/releases/v0.5.1.md](docs/releases/v0.5.1.md)

- AUTH-01: Google sign-in and signup now explain cancellation, expired requests and how to connect an existing account, in English and Arabic.

- GOV-01: updated the development, verification and review workflow.

- EXP-03: added the owner's paid-feature recommendations as 19 M6/P3/Planned backlog children, including billing prerequisites. Proposed first Plus bundle: more storage, managed backups, automatic PDF/XLSX reports and Zakat/Hijri tools; later Premium candidates include bank connections and OCR. Free tracking, CSV, encrypted backups/restore and portability stay protected. No application, billing, pricing or quotas changed.

## [0.5.0] — 2026-12-11 — Repeats, receipts and an in-app guide

Notes: [docs/releases/v0.5.0.md](docs/releases/v0.5.0.md)

- REC-01/02: off-by-default Repeat in expense/income entry, next-date previews, end dates, explicit automatic posting and a create/edit/pause/resume/delete manager in Plan. Posted financial amounts and dates survive schedule edits and deletion.
- LED-03: private image/PDF receipt uploads, thumbnails, previews, downloads and edit/remove controls; receipt list in Reports and attachment filter in Transactions.
- BKP-01/02: encrypted archives and safety snapshots include file bytes; atomic file/ledger linking and restore; account deletion removes files. New SQLite migration `003_attachments.sql`.
- English/Arabic and six palettes in light/dark; accessibility corrections for Plan contrast and long forms. Tests and limits in `docs/VERIFICATION.md`.
- Fixed legacy account metadata preventing backup recovery. Older v1 archives without files remain readable.
- GUIDE-01: "Guide & what's new" opens inside the app layout (sidebar, top bar, phone navigation, selected menu item) instead of leaving for the public page; chapter buttons act on the current workspace (the "Add a record" chapter opens the Add transaction form). The public `/guide/` page stays for visitors. "Add a record in seconds" now covers every option of the Add transaction form: type, recent category shortcuts, main/subcategory, transfer destination, refund original, account, date, payment method, Posted/Pending, payee/source, notes, labels, Repeat (how often, end date, preview), automatic posting and attachments. Fixed the untranslated "Source" label on income in Arabic.
- The guide's "Add a record" chapter explains Payee (or Source for income), Notes and Labels as separate steps.
- Merged into `main` locally after owner review; not pushed or published. Wider M1–M3 launch gates remain open.

## [0.4.0] — 2026-12-10 — Your colours, your currency

Notes: [docs/releases/v0.4.0.md](docs/releases/v0.4.0.md)

- Six colour themes (Evergreen default, Ocean, Indigo, Sunset, Graphite, Rose), each with light and dark layouts; the choice is saved in the profile and applied before first paint on every device.
- Interactive charts: cash-flow chart by day, week or month with tooltips, keyboard navigation, series toggles, bars/area/table views and click-through to records; interactive spending donut.
- 26 reporting currencies with correct decimals (KWD, BHD, OMR, JOD, TND, LYD, IQD use 3; JPY uses 0). Changing currency with records requires confirmation; amounts keep their face value and are not converted at an exchange rate.
- Site icon: favicon, SVG icon, apple-touch icon and web app manifest, drawn from the same wallet mark as the header logo; the browser tab icon follows the chosen colour theme.
- Full time-zone list in Settings (every IANA zone, grouped by region, with its UTC offset) and a one-tap "use this device's time zone".
- All drop-downs use a slim chevron and open-list colours from the active colour theme, in light and dark.
- Fixed: encrypted backups containing balance adjustments or archived payment methods failed validation on restore.
- **Resend verification email** on the sign-in and sign-up screens (English and Arabic). It gives the same answer whether or not the address has an account and reports rate limiting clearly.
- Real email delivery documented for Brevo's SMTP relay (`docs/DEPLOYMENT.md`), using placeholders only; `BETTER_AUTH_URL` must be the public HTTPS origin so emailed links work. Verified locally by the owner with a real inbox; production delivery not yet verified.
- Tests and CI keep using synthetic accounts and local mail capture: the server browser check pins `SMTP_HOST` to empty so the real provider in `.env.local` is never used.
- First-run dialogs (welcome preferences and first account) fit laptop screens without sideways scrolling, show "Step 1/2 of 2" guidance and keep their main button visible.
- The desktop sidebar fits short laptop screens at 100% zoom (tighter spacing, decorative card hidden when height is short).
- One accessible design for confirmations, notices, warnings and errors across sign-in, sign-up, settings and the app; common server messages are translated into plain language in English and Arabic.

## [0.3.0] — 2026-12-10 — Easier on phones, faster to add

- Full-height phone main menu with every section, language and theme.
- Add form asks for the category first, with subcategories and your five most recent categories as shortcuts.
- New record defaults to the account you used last.
- Editable starter subcategories for Food, Transport and Utilities.
- Light/dark button always shows the right icon, also when following the device.
- Interactive guide with version history, and a new marketing home page (demo, sign-up and sign-in kept).
- Designed "Account security" card in demo Settings.

Notes: [docs/releases/v0.3.0.md](docs/releases/v0.3.0.md)

## [0.2.0] — 2026-12-09 — Everyday management

- Edit, reorder and archive accounts; correct a balance without touching income or spending.
- Several payment methods per account: cash, cards, bank transfer, e-wallet or custom.
- Category tree with Uncategorized for expenses and income, sorting and safe move-then-archive.
- Ledger filters for amount, payment method, label and sort, kept in shareable links.
- Overview compares with the previous period and shows income sources, payment methods and largest expenses.
- Settings: change password, sign out other devices, connect Google sign-in, delete account and data.
- Desktop preview window used by Craft Anything's screenshot and self-test checks.

## [0.1.0] — 2026-12-09 — Foundations

- Exact money math in minor units with a balanced ledger underneath.
- Sign up with email verification, onboarding, accounts, expenses, income, transfers and refunds.
- Recurring records, monthly budgets and a 30-day forecast (first version).
- Encrypted backup download and safe restore with a recovery copy.
- English and Arabic, light and dark, on phone, tablet and desktop.
