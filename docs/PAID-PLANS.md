# Paid plans and portability — EXP-03

Updated: 2026-12-11. Status: Planned.

All entries are product-planning records only. No paid feature, price, quota increase or subscription is enabled by this document. M0–M5 retain their existing order and acceptance gates; these M6/P3 evaluations can be promoted only through a separately approved product decision.

## Non-negotiable free edition

Basic expense/income tracking, manual transaction CSV report export, user-passphrase encrypted portable backups and restore stay free. Own-Google-Drive backup/restore remains free in the launch contract, but DRV-01/02 are not yet implemented or live-verified. In-app and email reminders remain free as their existing roadmap work ships.

All user-created data in every edition must remain exportable and portable, including receipts, future business/investment records, saved configurations and review state. Subscription expiry never blocks read access, export or recovery. A paid feature must extend the product without moving the original M0–M5 acceptance criteria behind a new paywall.

The current attachment allowance is 25 MiB per workspace (displayed as 25 MB), up to 5 files per record and 5 MiB per file. This is an observed implementation limit, not a newly set pricing term. Paid quotas are undecided. Over-quota downgrade keeps existing files usable and recoverable and pauses additional uploads.

## Proposed packaging

| Offer | Proposed scope | Timing / decision |
| --- | --- | --- |
| Free | Core tracking, CSV, encrypted backups/restore, own Drive backups, in-app/email reminders as implemented | Existing launch scope; remaining M1–M3 gates stay open |
| Plus — first bundle | Extra storage + managed cloud backups; automatic monthly PDF/XLSX reports; Zakat calculator + Hijri calendar | First paid experiment after launch gates, methodology review and cost/demand validation; EXP-03-02–05 |
| Plus — extensions | Custom reports, subscription spotting, richer insights, multiple personal workspaces, Sheets export, priority support | Candidates only; EXP-03-14–19 |
| Premium — later | Authorised bank connections and reviewed receipt scanning | Validate demand, coverage, consent and provider costs first; EXP-03-06/07 |
| Other paid candidates | Messaging and live-rate add-ons; family, business, investments and debt planning | Packaging separately reviewed; EXP-03-08–13 |

No prices, billing interval, trial, delivery dates, payment provider or paid quotas are chosen. Plus is a proposed bundle, not a currently purchasable plan. Automatic monthly reports include PDF and Excel (XLSX); the separate custom report builder is a later candidate.

## Costs and prerequisites

Storage, retained backups, compute, email delivery, payment processing and support carry operating costs even without a specialist data provider. Zakat needs qualified methodology review and calendar/valuation decisions; begin with reviewed manual valuations rather than promise a free live feed. Measure cost per active workspace, retained GiB, report delivery and support request before pricing. Bank, OCR, messaging and rate feeds require separate provider/licensing evaluation.

Payment setup is EXP-03-01: select countries and currency, verify eligibility, recurring billing, tax handling, cancellation/refunds and owner-approved prices. Paymob, Paddle and Stripe are owner-supplied evaluation candidates, not selected integrations or verified eligibility. Do not open accounts, accept terms or activate charging as part of this planning change.

## Delivery and validation gates

1. Complete current M1/M2 and M3 public-launch gates; retain M4/M5 order.
2. EXP-03 demand interviews and cost model identify who pays and why; owner approves plan scope and promotion from P3.
3. Approve billing, quotas, managed-backup retention/recovery targets and the reviewed Zakat/calendar method. Shared-workspace/business features require their separate ownership/jurisdiction decisions.
4. Build incrementally using existing English/Arabic, RTL, all theme, responsive, ownership, exact-money and backup contracts. Add migrations only when implementing.
5. Validate payment lifecycle in a sandbox, entitlements on the server, browser-closed jobs, clean recovery, portability after cancellation and real-provider smoke checks separately. Run governance verification and owner review before merge/publication.

## Tracking

Each child ID in [BACKLOG.md](BACKLOG.md#exp-03-01--plan-entitlements-and-billing-readiness) has milestone, priority, dependencies, plan, implementation tasks and acceptance criteria. Verification evidence is explicitly pending implementation; saving this plan does not verify any paid feature. Parent EXP-03 remains Planned.
