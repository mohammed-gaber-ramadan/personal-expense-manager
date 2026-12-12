## What and why

<!-- Backlog IDs (for example REC-01, LED-03) and a short description. -->

## Definition of done (docs/GOVERNANCE.md)

- [ ] Feature branch (`feature/`, `fix/` or `docs/`) created from an up-to-date `main` before any edit
- [ ] AI model and effort level suited to the task, recorded in the report
- [ ] Uses existing components and theme tokens only; checked in all six colour themes, light and dark
- [ ] No sideways scrolling or clipped controls at 320, 390, 768, 1024, 1440 px and laptop heights (1280×720 … 1920×1080)
- [ ] Existing features and business workflows still work (money sanity fixture, ledger, recurring, budgets, backups, sign-in)
- [ ] Every new string translated (`npm run check:i18n`); Arabic checked right-to-left
- [ ] User guide chapters and "What's new" updated in English and Arabic
- [ ] Unit tests for the new rules, including failure paths
- [ ] Browser flows for the feature in English/Arabic and light/dark with accessibility checks
- [ ] Server flow and ownership checks when storage, files, email, jobs or the API changed
- [ ] New user data survives encrypted backup and restore
- [ ] `npm run verify` passes (no regressions); every bug raised was fixed and retested
- [ ] `docs/BACKLOG.md`, `docs/VERIFICATION.md` and `CHANGELOG.md` updated
- [ ] Final result report shared (section 9)
- [ ] Staged diff checked for secrets, personal data and real links
- [ ] Owner tried it on the branch before merge
