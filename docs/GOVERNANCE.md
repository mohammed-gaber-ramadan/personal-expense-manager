# Feature governance — definition of done

**Every new feature or change must meet all of the rules below before it is merged into `main`.** This applies to work by people and by AI builders alike. A feature that fails one of them is not done; record the gap in `docs/BACKLOG.md` instead of merging.

## 1. Workflow

1. **Branch.** Start from an up-to-date `main` on a branch named `feature/<short-name>` (or `fix/<short-name>`). Never commit feature work directly to `main`.
2. **Track it.** Add or update the backlog ID in `docs/BACKLOG.md` (milestone, priority, acceptance criteria, status). Use the ID in commit messages.
3. **Build it** following sections 2–4.
4. **Test it** following section 5, and run `npm run verify`.
5. **Record it.** Add outcomes (never secrets, personal data or real links) to `docs/VERIFICATION.md`, a line to `CHANGELOG.md` and, for user-visible changes, an entry in `src/lib/release.ts` (in-app "What's new", English and Arabic).
6. **Review and merge.** Open a pull request using the checklist in `.github/pull_request_template.md`. The owner tries the feature on the branch first; merge, tag and publish only with the owner's approval.

## 2. Look and feel (design system)

- Use the existing components and tokens: `Callout` for messages, `Modal` for dialogs, `Empty` for empty states, `.button`, `.panel`, `.icon-button`, `.form-grid`, the chart components and the icon set in `src/components/icon.tsx`. Do not introduce a second component library or hard-coded one-off styles.
- **Colours only through theme tokens** (`--primary`, `--surface`, `--text`, `--muted`, `--border`, `--green`, `--sand`, `--error`, `--chart-*`, `--strong`). No literal colours in components, so every one of the six colour themes (Evergreen, Ocean, Indigo, Sunset, Graphite, Rose) works in **light and dark** automatically.
- Use logical CSS properties (`margin-inline-start`, `inset-inline-end`, `padding-block`) so right-to-left works; mirror direction-bearing icons only.
- Amounts use tabular figures and `<bdi>`; money is integer minor units, formatted with `money()` / parsed with `minor()` for the workspace currency.
- Touch targets about 44 px where layout allows (minimum 24 px), visible focus, labels on every field, text or icons alongside colour.

## 3. Responsive layout

Every screen and dialog must work, with **no sideways scrolling or clipped controls**, at:

- 320, 390, 768, 1024 and 1440 px wide (phone, large phone, tablet, laptop, desktop), and
- laptop heights at 100% zoom: 1280×720, 1366×768, 1440×900, 1920×1080.

Dialogs keep their main action reachable; tables and long lists scroll inside their panel.

## 4. English and Arabic

- Every user-visible string goes through `t()` (app) or `t(en, ar)` (public pages) and has an Arabic translation in `src/lib/i18n*.ts`. `npm run check:i18n` must report no missing strings.
- Arabic must render right-to-left with correct alignment, numbers in readable order and locale-aware dates and amounts.
- User-entered names stay exactly as typed.

## 5. Testing — the feature is stable and nothing else broke

For every feature:

- **Unit tests** in `tests/` for its rules and edge cases (money math, validation, ownership, failure paths), not only the happy path.
- **Browser flows** in `scripts/m1-browser-check.mjs` that use the feature like a person: create, edit, delete, error cases, in **English and Arabic**, **light and dark**, at phone and desktop widths, with automated accessibility (axe WCAG 2.2 AA) checks.
- **Server flows** in `scripts/server-browser-check.mjs` when the feature touches accounts, storage, files, email or the API, including **ownership** (one user can never reach another user's data).
- **Regression:** the full suite must still pass. Run:

```bash
npm run verify   # format, types, unit tests, Arabic coverage, build, browser review, server flow
```

- Tests use synthetic data and local email capture only; never real accounts, inboxes or provider credentials.
- Backups: anything a user can create must survive an encrypted backup and restore (add a test).

## 6. Security and privacy

- Scope every query and file to the signed-in user's workspace; validate on the server, not only in the browser.
- Uploaded files: allow-listed types checked by their content, size limits, served with `nosniff` and never executed.
- Keep secrets in `.env.local` or the host's secret store; check staged diffs for keys, personal addresses and verification links before committing.
