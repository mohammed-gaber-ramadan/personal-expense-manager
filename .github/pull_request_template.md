## What and why

<!-- Backlog IDs (for example REC-01, LED-03) and a short description. -->

## Definition of done (docs/GOVERNANCE.md)

- [ ] Built on a `feature/` or `fix/` branch from an up-to-date `main`
- [ ] Uses existing components and theme tokens only; checked in all six colour themes, light and dark
- [ ] No sideways scrolling or clipped controls at 320, 390, 768, 1024, 1440 px and laptop heights (1280×720 … 1920×1080)
- [ ] Every new string translated (`npm run check:i18n`); Arabic checked right-to-left
- [ ] Unit tests for the new rules, including failure paths
- [ ] Browser flows for the feature in English/Arabic and light/dark with accessibility checks
- [ ] Server flow and ownership checks when storage, files, email or the API changed
- [ ] New user data survives encrypted backup and restore
- [ ] `npm run verify` passes (no regressions)
- [ ] `docs/BACKLOG.md`, `docs/VERIFICATION.md`, `CHANGELOG.md` and in-app "What's new" updated
- [ ] Staged diff checked for secrets, personal data and real links
- [ ] Owner tried it on the branch before merge
