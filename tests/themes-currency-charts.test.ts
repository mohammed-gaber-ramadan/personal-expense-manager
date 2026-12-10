import { test } from "node:test";
import assert from "node:assert/strict";
import { demoState, emptyState } from "../src/lib/demo";
import { applyAction } from "../src/lib/actions";
import {
  minor,
  money,
  plainAmount,
  digits,
  balance,
  totals,
  flowSeries,
  CURRENCY_CODES,
} from "../src/lib/finance";
import { encryptBackup, decryptBackup } from "../src/lib/backup";

const prefs = (
  s: ReturnType<typeof demoState>,
  patch: Record<string, unknown>,
) => applyAction(s, "preferences", { ...s.preferences, ...patch });

test("currencies: digits per ISO 4217, parsing and formatting without floating point", () => {
  assert.ok(CURRENCY_CODES.length >= 20);
  assert.equal(digits("KWD"), 3);
  assert.equal(digits("JPY"), 0);
  assert.equal(minor("12.345", "KWD"), 12345);
  assert.equal(minor("١٢٫٥", "USD"), 1250);
  assert.equal(minor("1250", "JPY"), 1250);
  assert.throws(() => minor("12.5", "JPY"), /whole/);
  assert.throws(() => minor("1.2345", "KWD"), /3 decimal/);
  assert.equal(plainAmount(12345, "KWD"), "12.345");
  assert.equal(plainAmount(5, "EGP"), "0.05");
  assert.equal(plainAmount(700, "JPY"), "700");
  assert.match(money(12345, "KWD", "en"), /12\.345/);
  assert.match(money(1250, "SAR", "en"), /12\.50/);
});

test("CFG-01: empty workspace switches currency freely; with records it needs confirmation", () => {
  const empty = emptyState();
  prefs(empty, { currency: "SAR" });
  assert.equal(empty.preferences.currency, "SAR");
  const s = demoState();
  assert.throws(
    () => prefs(s, { currency: "USD" }),
    /Confirm the currency change/,
  );
  assert.throws(() => prefs(s, { currency: "XYZ" }));
});

test("CFG-01: currency change keeps face values, rescales for 3-decimal currencies, balances still balance", () => {
  const s = demoState();
  const before = totals(s, "2026-12-01", "2026-12-31");
  const bank = s.accounts.find((a) => a.id === "bank")!;
  const bankBefore = balance(s, bank);
  prefs(s, { currency: "USD", confirmCurrencyChange: true });
  assert.equal(s.preferences.currency, "USD");
  assert.deepEqual(totals(s, "2026-12-01", "2026-12-31"), before);
  assert.ok(s.transactions.every((t) => t.currency === "USD"));
  prefs(s, { currency: "KWD", confirmCurrencyChange: true });
  assert.equal(balance(s, bank), bankBefore * 10);
  assert.equal(
    totals(s, "2026-12-01", "2026-12-31").income,
    before.income * 10,
  );
  assert.ok(
    s.transactions.every(
      (t) => t.entries.reduce((v, e) => v + e.amount, 0) === 0,
    ),
  );
  assert.equal(s.budgets[0].amount % 10, 0);
  // Back to a 2-decimal currency divides exactly; JPY refuses because fractions would be lost.
  prefs(s, { currency: "EGP", confirmCurrencyChange: true });
  assert.equal(balance(s, bank), bankBefore);
  applyAction(s, "transaction", {
    type: "expense",
    amount: 1050,
    date: "2026-12-09",
    accountId: "bank",
    categoryId: "food",
    payee: "",
    notes: "",
    labels: [],
    status: "posted",
  });
  assert.throws(
    () => prefs(s, { currency: "JPY", confirmCurrencyChange: true }),
    /fractions/,
  );
  assert.equal(s.preferences.currency, "EGP");
});

test("Themes: palette is saved with preferences, defaults to evergreen and rejects unknown themes", () => {
  const s = demoState();
  prefs(s, { palette: "ocean" });
  assert.equal(s.preferences.palette, "ocean");
  const { palette: _p, ...withoutPalette } = s.preferences;
  applyAction(s, "preferences", withoutPalette);
  assert.equal(s.preferences.palette, "evergreen");
  assert.throws(() => prefs(s, { palette: "neon" }));
});

test("Backups keep palette, currency, adjustments and archived payment methods", async () => {
  const s = demoState();
  prefs(s, { palette: "rose", currency: "KWD", confirmCurrencyChange: true });
  applyAction(s, "adjustBalance", {
    accountId: "cash",
    target: 5000,
    date: "2026-12-09",
  });
  applyAction(s, "archiveMethod", { id: "cash-method" });
  const file = await encryptBackup(s, "correct horse battery staple");
  const { state: back } = await decryptBackup(
    file,
    "correct horse battery staple",
  );
  assert.equal(back.preferences.palette, "rose");
  assert.equal(back.preferences.currency, "KWD");
  assert.ok(
    back.transactions.some((t) => t.type === "adjustment" && t.direction),
  );
  assert.equal(
    back.methods.find((m) => m.id === "cash-method")?.archived,
    true,
  );
});

test("DASH-01 charts: calendar buckets by period length and sums equal totals", () => {
  const s = demoState();
  const month = flowSeries(s, "2026-12-01", "2026-12-31");
  assert.equal(month.unit, "day");
  assert.equal(month.points.length, 31);
  const year = flowSeries(s, "2026-01-01", "2026-12-31");
  assert.equal(year.unit, "month");
  assert.equal(year.points.length, 12);
  assert.deepEqual(
    [year.points[1].from, year.points[1].to],
    ["2026-02-01", "2026-02-28"],
  );
  const quarter = flowSeries(s, "2026-10-01", "2026-12-31");
  assert.equal(quarter.unit, "week");
  assert.equal(quarter.points.at(-1)!.to, "2026-12-31");
  for (const series of [month, year, quarter]) {
    const range = [series.points[0].from, series.points.at(-1)!.to] as const;
    const t = totals(s, ...range);
    const sum = (k: "income" | "expenses" | "flow") =>
      series.points.reduce((v, p) => v + p[k], 0);
    assert.equal(sum("income"), t.income);
    assert.equal(sum("expenses"), t.expenses);
    assert.equal(sum("flow"), t.flow);
  }
});
