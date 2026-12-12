# Roadmap

| Milestone                 | Priority | Status      | Evidence / next gate                                                                                                                    |
| ------------------------- | -------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| M0 Foundations            | P0       | Verified    | M0-DELIVERY.md; build/types/17 tests; server browser fixture; 20 overview accessibility/viewport cases.                                 |
| M1 Everyday tracking      | P0       | In progress | AUTH-01 Google sign-in recovery checked locally; live Google and production email checks open. ACC-01/CAT-01 verified locally; LED-01/LED-02/DASH-01/CFG-01 implemented; ONB-01 review open. |
| M2 Planning               | P0       | In progress | Core dates/retries, budgets and upcoming view implemented. Finish editor/actions and true concurrent worker scenarios.                  |
| M3 Portability and launch | P0       | In progress | Local encrypted backup, authenticated atomic restore and recovery snapshots tested. Drive services and real deployment remain open.     |
| M4 Competitive features   | P1       | Planned     | REP-01, IMP-01, LED-03, PLAN-02, UX-01.                                                                                                 |
| M5 Advanced finance       | P2       | Planned     | FX-01, ACC-02, INS-01.                                                                                                                  |
| M6 Evaluation             | P3       | Planned     | EXP-01, EXP-02, EXP-03 require separate decisions.                                                                                      |

Every original ID and acceptance criterion remains in BACKLOG.md. No public-launch claim until M1–M3 gates are complete. No external publication/account setup performed.

## Paid-feature evaluation — EXP-03

The owner's recommendations are now tracked as EXP-03-01–19 in BACKLOG.md, all **M6 / P3 / Planned**. They do not add requirements to the P0 launch or change milestone order. See [paid plan boundaries and gates](PAID-PLANS.md) for the full contract.

- **Free:** core tracking, transaction CSV, encrypted portable backup and restore; own-Google-Drive backups and email/in-app reminders as their existing roadmap work ships. Drive is still unimplemented, not an available free integration.
- **First proposed Plus bundle:** extra receipt storage and managed cloud backups (02/03), automatic monthly PDF/XLSX reports (04), Zakat calculator with Hijri calendar (05). Entitlements and billing readiness (01) precede charging.
- **Later Premium candidates:** authorised bank connections (06) and receipt scanning/OCR (07), after demand, consent and cost validation.
- **Further candidates:** WhatsApp/SMS (08), live rates (09), family sharing (10), freelancer/business mode (11), investments/net worth (12), debt payoff planning (13), custom reports (14), subscription spotting (15), insights/month-end review (16), multiple workspaces (17), Google Sheets (18), priority support (19). Packaging remains subject to review.

No price, payment provider, higher quota, delivery date or subscription is enabled. Market/provider selection, costs/retention and Zakat methodology/calendar need review before implementation. Cancellation must preserve data access, export and recovery; existing M0–M5 acceptance criteria cannot become newly paid requirements.
