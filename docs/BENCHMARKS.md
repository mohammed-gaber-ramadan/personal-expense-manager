# Workflow benchmarks

Consulted December 9, 2026. No original interface, logos, images or text were copied. The product uses original restrained finance-oriented layouts based on Material semantic surfaces, navigation patterns and accessible control states.

- [Realbyte Money Manager](https://realbyteapps.com/xe/): observed workflow areas include double-entry accounts, category budgets, transaction filters, calendar and charts. Product decision: separate account balances from payment methods and make reports lead to records.
- [MoneyWise Pro by Handy North](https://play.google.com/store/apps/details?hl=en&id=com.handynorth.moneywise): observed budgets, labels, filtered graphs, exports and recurring transactions. Product decision: quick labels and a separately labeled spreadsheet report export alongside full recovery archives.
- [BudgetBakers Wallet](https://budgetbakers.com/en/products/wallet/): observed budget, planned-payment and cash-flow workflow emphasis. Product decision: projected commitments stay separate from posted financial totals. Bank sync is intentionally in the uncommitted M6 evaluation scope.
- [Material Design 3 foundations](https://m3.material.io/foundations/) and [adaptive guidance](https://developer.android.com/codelabs/adaptive-material-guidance): semantic tokens, adaptive sidebar/rail/bottom navigation, visible focus and modal entry. Foundation site required JavaScript; no pixel-match claim.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): target AA; automated/keyboard/real-device checks remain pending.
- [Better Auth SQLite](https://better-auth.com/docs/adapters/sqlite) and [Next integration](https://better-auth.com/docs/integrations/next): recommended better-sqlite3 adapter and route handler; actual installed-version verification pending npm access.
- [Google Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth): drive.file is the intended backup consent scope, separate from identity. Drive is not yet implemented.

Web fonts use Inter and Noto Sans Arabic from Google Fonts. A future production pass should self-host reviewed font binaries to remove a network dependency.
