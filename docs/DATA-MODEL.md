# Data model and invariants

User and session identity is managed by Better Auth. One workspace belongs to one user. Composite `(workspace_id,id)` keys constrain every finance object. No financial API accepts a destination workspace ID from the browser: it comes from the authenticated session. SQL foreign keys are enforced, journal mode is WAL, and mutations run in an immediate synchronous SQLite transaction. The workspace JSON document is the canonical aggregate, with normalized projections for accounts, methods, category, transaction, entry, recurrence and budgets. Audit events contain an action and UTC timestamp, never notes, amounts or credentials.

Money is positive integer minor units (two digits for the supported EGP, USD, SAR, AED, EUR currencies); signs exist on balanced entries. Every movement has exactly two entries that sum to zero. Cash/bank/wallet balances increase with income, refunds and incoming transfers. Credit account balances are negative when debt exists. Repayment moves value to that account and does not create a second expense. System contra accounts balance expenses, income, openings and adjustments. Fees are a separate expense record. Splits are reserved for LED-03 and not yet supported.

Posted non-trashed income minus posted non-trashed expenses plus linked refunds is net flow. Opening balances, balance adjustments and transfers do not count as income/expense. Refunds use their own posting date, original category/account, and cannot exceed the purchase. Pending records are excluded. Archived records remain reportable. Linked refunds block original expense edits/trash until resolved. Optimistic workspace revisions reject stale mutations; idempotency keys suppress repeated requests. Transaction versions protect individual edits.

Posting dates are validated Gregorian `YYYY-MM-DD` values. Event timestamps are UTC ISO strings. Workspace IANA zone, language and currency are independent. Currency cannot change after the first movement; no historical relabeling is allowed. A future FX migration must preserve original minor units and historical rates.

Rules retain their original start day. Each occurrence identity is `(rule_id,original_due_date)`. Monthly 31st becomes the last day in a short month and returns to 31; February 29 becomes February 28 in non-leap years and returns in leap years. Worker/manual posting share one transactional function and occurrence identity. Worker processes at most 30 due records per workspace per invocation. Automatic posting is opt-in.

Portable objects: preferences, accounts, methods, category names/icons/colors/hierarchy, transactions and entries, inline labels, rules, occurrences, budgets and download history. Excluded: user identity, passwords, sessions, OAuth tokens, deployment keys, audit history, operational schedules/jobs. Future receipt, FX and reconciliation data must extend the format before release.

Known architecture limit: projections are rebuilt for each aggregate write. This is simple and atomic for M0 but requires incremental writes and measured large-dataset persistence before public launch. The 10,000-record core calculation test does not establish 10,000-record server-write performance.

## Session 2 additions (no SQL migration needed; stored in the workspace document and its projections)

- `Transaction.direction` (`increase` | `decrease`): required for `adjustment` records, removed from every other type. Entries stay balanced against `system:adjustment`; adjustments, like openings and transfers, never count as income or expenses.
- `PaymentMethod.archived`: archived methods stay on historical records and in filters but are refused for new ones. Method types: cash, debit, credit, transfer, wallet, custom. Credit methods belong only to credit-card liability accounts; cash methods only to cash accounts.
- Category `uncategorized-income`: the income tree's protected Uncategorized, added by `upgradeState` to existing workspaces, demo data and restored archives; `uncategorized` and `uncategorized-income` cannot be archived.
- Display order of accounts and categories is the stored array order (changed by `moveAccount` / `moveCategory`, which only swap visible siblings).
- `reassignCategory` moves transactions, recurring rules and budgets to an active category of the same type, then archives the source; when both categories have a budget for the same month, the target's budget is kept.

## v0.4.0 additions (no SQL migration needed)

- `Preferences.palette`: one of `evergreen` (default when missing), `ocean`, `indigo`, `amber` (shown as "Sunset"), `graphite`, `rose`. Saved with the profile, included in portable backups, mirrored to the browser's `pem-display` so the theme is applied before first paint.
- Reporting currencies: 26 ISO 4217 codes (`CURRENCY_DIGITS` in `src/lib/finance.ts`). Amounts are integers in the currency's smallest unit: 2 decimals for most, 3 for KWD, BHD, OMR, JOD, IQD, LYD, TND, 0 for JPY.
- Currency change rule: with no records the currency changes freely. With records, the `preferences` action requires `confirmCurrencyChange: true`; every transaction (amount, entries, currency code), recurring rule and budget keeps its face value and is rescaled by 10^(new digits − old digits). Moving to fewer decimals is refused when any amount would lose a fraction. No exchange rate is applied; real conversion belongs to FX-01.
- Backup schema now accepts `palette`, `direction` on adjustments and `archived` on payment methods (earlier archives without them still restore).
