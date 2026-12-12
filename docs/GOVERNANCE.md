# Development governance — workflow and definition of done

**This is the required workflow for every new feature, fix or change, every time, by people and AI builders alike.** A feature that fails any rule below is not done. Do not mark it completed or merge it; record the gap in `docs/BACKLOG.md` and report it to the owner.

Statuses in `docs/BACKLOG.md` follow the roadmap: **Planned → In progress → Implemented → Verified** (or **Blocked**). A feature is _completed_ only when it is **Verified** (section 8) and the final report (section 9) has been shared.

## 1. Workflow at a glance

| Step | What happens                                                                  | Section |
| ---- | ----------------------------------------------------------------------------- | ------- |
| 0    | Create the Git feature branch **before any edit**                             | 2       |
| 1    | Pick the AI model and effort level that suit the task                         | 3       |
| 2    | Track the work under a backlog ID                                             | 2       |
| 3    | Build it with the existing look and feel, themes, light/dark and layouts      | 4, 5    |
| 4    | Translate every string and update the user guide in every supported language  | 6       |
| 5    | Test the feature, then test the whole system; fix every bug raised and retest | 7, 8    |
| 6    | Record the results and share the final result report                          | 9       |
| 7    | Owner tries it on the branch; merge, push, tag or publish only with approval  | 10      |

## 2. Branch first, then track

1. **Before touching any file**, update `main` and create a branch from it:

   ```bash
   git switch main
   git pull --ff-only          # when the remote is reachable
   git switch -c feature/<short-name>   # or fix/<short-name>, docs/<short-name>
   ```

   Never commit feature work directly to `main`. One feature per branch. If the working copy has unrelated uncommitted changes, set them aside (`git stash push -u`) or commit them on their own branch first; never mix them into the feature.

2. **Track it.** Add or update the backlog ID in `docs/BACKLOG.md` (milestone, priority, dependencies, acceptance criteria, status **In progress**). Use the ID in every commit message, for example `PLAN-02: add budget rollover`.
3. **Plan it.** Write down which screens, data, business rules and existing workflows the change touches (section 5 list), so testing covers them.

## 3. Choose the AI model and effort level for the task

Match the model and its thinking/effort level to how complex and risky the work is. Use the smallest setting that can do the job well, and move up when the work touches money, security or data recovery, or when a lower setting gets stuck or produces bugs.

| Task size and risk                                                                                                                                                                                  | Examples                                                                 | Model and level                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| **Small** — wording, docs, one translation, a style tweak using existing tokens                                                                                                                     | Fix a label, update the guide text, adjust spacing                       | Fast model (Claude Haiku class), low effort                       |
| **Standard** — a new screen section or form using existing components, no change to money rules or storage                                                                                          | New filter, settings toggle, new chart from existing totals              | Balanced model (Claude Sonnet class), medium–high effort          |
| **Complex or high-risk** — money calculations, ledger/balances, transfers/refunds/splits, recurring postings, budgets, migrations, auth, ownership, backups/restore, Drive, multi-file architecture | Multi-currency, reconciliation, import with rollback, encryption changes | Most capable model (Claude Opus class), high or extra-high effort |

Rules:

- **Reviews and verification of complex work** use the most capable model at high effort, even when parts were built with a smaller one.
- Use the newest available model of each class.
- Record the model and effort level used in the final report (section 9). If you changed level mid-task, say why.

## 4. Look and feel — same design system, themes and light/dark

Every new feature must look and behave like the rest of the system.

- Use the existing components and tokens: `Callout` for messages, `Modal` for dialogs, `Empty` for empty states, `.button`, `.panel`, `.icon-button`, `.form-grid`, the chart components and the icon set in `src/components/icon.tsx`. Do not introduce a second component library or hard-coded one-off styles.
- **Colours only through theme tokens** (`--primary`, `--surface`, `--text`, `--muted`, `--border`, `--green`, `--sand`, `--error`, `--chart-*`, `--strong`). No literal colours in components, so every colour theme (Evergreen, Ocean, Indigo, Sunset, Graphite, Rose) works in **light, dark and Follow system** automatically.
- Use logical CSS properties (`margin-inline-start`, `inset-inline-end`, `padding-block`) so right-to-left works; mirror direction-bearing icons only.
- Amounts use tabular figures and `<bdi>`; money is integer minor units, formatted with `money()` / parsed with `minor()` for the workspace currency. Never use floating point for money.
- Touch targets about 44 px where layout allows (minimum 24 px), visible focus, labels on every field, text or icons alongside colour, reduced-motion support.

### Responsive layout

Every screen and dialog must work, with **no sideways scrolling or clipped controls**, at:

- 320, 390, 768, 1024 and 1440 px wide (phone, large phone, tablet, laptop, desktop), and
- laptop heights at 100% zoom: 1280×720, 1366×768, 1440×900, 1920×1080.

Phone keeps the bottom navigation and the Add action clear of safe areas; tablet and desktop keep the navigation rail/sidebar. Dialogs keep their main action reachable; tables and long lists scroll inside their panel.

## 5. Don't break existing features or business workflows

A change must leave everything that already works working. Before and after building, check the workflows it could affect:

- **Money rules:** balanced ledger, account balances, transfers (excluded from income/expenses), card repayments as transfers, refunds (never above the original), splits, pending kept apart from posted, net flow = income − net expenses. The **money sanity fixture** (cash 1,350, card debt 10, income 500, gross 180, refunds 20, net expenses 160, net flow 340) must still match in ledger, dashboard, reports and restore.
- **Everyday flows:** sign up / sign in (email and Google), onboarding, add/edit/trash/restore transactions, accounts and payment methods, categories (archive and reassign), filters and drill-downs.
- **Planning:** recurring rules and occurrences (no double posting, month-end rules), budgets, upcoming bills and forecast.
- **Data safety:** ownership (one user never reaches another's data), encrypted backup and restore, CSV export, attachments, Google Drive backups.
- **Layouts:** all widths in section 4, both languages, both modes.

If a change must alter an existing behaviour on purpose, write it in `docs/DECISIONS.md` and the final report, and get the owner's agreement first.

## 6. Languages and the user guide

The system ships in **English and Arabic**. Every supported language must be updated together.

- Every user-visible string goes through `t()` (app) or `t(en, ar)` (public pages) and has a translation in `src/lib/i18n*.ts`. `npm run check:i18n` must report no missing strings.
- Arabic renders right-to-left with correct alignment, numbers in readable order (Western and Arabic-Indic numerals) and locale-aware dates and amounts. User-entered names stay exactly as typed.
- **Update the user guide for every user-visible feature**, in every supported language:
  - the in-app and public guide chapters in `src/components/guide.tsx` (add or edit the chapter, its steps and any FAQ entry, with both `en` and `ar` text);
  - the in-app "What's new" entry in `src/lib/release.ts` (English and Arabic);
  - the matching documentation (`README.md`, `docs/PRODUCT.md` or a feature doc in `docs/`) when behaviour or setup changes.
- Refresh guide screenshots when the screens they show change.
- If a new language is added later, it joins this rule: no feature is done until its strings and guide text exist in every shipped language.

## 7. Testing — the feature first, then the whole system

1. **Feature tests** — for the new or changed behaviour:
   - **Unit tests** in `tests/` for its rules and edge cases (money math, validation, ownership, failure paths), not only the happy path.
   - **Browser flows** in `scripts/m1-browser-check.mjs` that use the feature like a person: create, edit, delete, error cases, in **English and Arabic**, **light and dark**, at phone and desktop widths, with automated accessibility (axe WCAG 2.2 AA) checks.
   - **Server flows** in `scripts/server-browser-check.mjs` when the feature touches accounts, storage, files, email, jobs or the API, including **ownership** checks.
   - **Backups:** anything a user can create must survive an encrypted backup and restore (add a test).
2. **System (regression) tests** — the full suite must pass on the feature branch:

   ```bash
   npm run verify   # format, types, unit tests, translation coverage, build, browser review, server flows
   ```

3. Tests use synthetic data and local email capture only; never real accounts, inboxes or provider credentials. Live-provider and real-device checks are separate, recorded as such, and never claimed without being run.

## 8. Fix every bug raised before marking the feature completed

- Every failure, error, layout break, accessibility issue or wrong total found while testing is **fixed on the same branch**, then the affected feature tests **and** `npm run verify` are run again. Repeat until everything passes.
- A bug that existed before this feature and is out of its scope is logged in `docs/BACKLOG.md` with an ID and listed in the final report; it may not be hidden or left unmentioned.
- Only when all checks pass may the backlog status move to **Verified** and the feature be called completed. A check that could not run (missing provider, device or network) keeps the item **Implemented** or **Blocked**, with the exact reason.

## 9. Record and share the final result report

When the feature is verified, record outcomes (never secrets, personal data or real links) in `docs/VERIFICATION.md`, add a line to `CHANGELOG.md`, commit with the backlog ID, and **share a final result report with the owner** containing:

1. **Feature** — what was built, in plain words, and the backlog IDs.
2. **Branch and commits** — branch name and commit IDs; merge status.
3. **Model** — AI model and effort level used (section 3).
4. **Changes** — screens, data/migrations, configuration and documentation changed.
5. **Guide and languages** — guide chapters and "What's new" entries updated, in each language.
6. **Tests** — feature tests and `npm run verify` results with counts (unit tests, translated keys, screens, browser flows, server flows), themes, modes, languages and widths covered.
7. **Bugs** — bugs found during testing and how each was fixed; pre-existing bugs logged.
8. **Evidence** — screenshots (phone and desktop, English and Arabic, light and dark) or report files.
9. **Not verified / limits** — real devices, live providers, anything blocked, and why.
10. **Next step** — what the owner should try, and the approval needed to merge.

## 10. Review and merge

Open a pull request with the checklist in `.github/pull_request_template.md` (or share the report when the remote is unreachable). The owner tries the feature on the branch first. **Merge into `main`, push, tag, release or publish only with the owner's approval.** After merging, delete or keep the branch as the owner prefers.

## 11. Security and privacy

- Scope every query, file, job and backup to the signed-in user's workspace; validate on the server, not only in the browser.
- Uploaded files: allow-listed types checked by their content, size limits, served with `nosniff` and never executed.
- Keep secrets in `.env.local` or the host's secret store; check staged diffs for keys, personal addresses and verification links before committing. Keep tokens, passwords, notes and financial details out of logs.

## 12. Documentation-only and governance changes

Changes that touch only documentation (no code, styles, translations or tests) still use a branch (`docs/<short-name>`), a backlog or changelog note and owner approval to merge. They may skip the regression suite when the owner asks; say so in the report.
