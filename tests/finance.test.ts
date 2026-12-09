import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyState, demoState } from "../src/lib/demo";
import {
  minor,
  makeTransaction,
  totals,
  balance,
  dueDate,
  postOccurrence,
  categoryUsage,
} from "../src/lib/finance";
import type { Rule } from "../src/lib/model";
test("money sanity: cash 1350, card debt 10, income 500, net expenses 160, flow 340", () => {
  const s = emptyState();
  s.accounts = [
    {
      id: "cash",
      name: "Cash",
      type: "cash",
      icon: "wallet",
      color: "#568e7c",
      archived: false,
    },
    {
      id: "card",
      name: "Card",
      type: "credit",
      icon: "credit",
      color: "#568e7c",
      archived: false,
    },
  ];
  const add = (
    type: Parameters<typeof makeTransaction>[1]["type"],
    amount: number,
    accountId: string,
    categoryId?: string,
    toAccountId?: string,
    originalId?: string,
  ) => {
    const t = makeTransaction(s, {
      type,
      amount: amount * 100,
      accountId,
      categoryId,
      toAccountId,
      originalId,
      date: "2026-12-09",
    });
    s.transactions.push(t);
    return t;
  };
  add("opening", 1000, "cash");
  add("income", 500, "cash", "salary");
  add("expense", 100, "cash", "food");
  const purchase = add("expense", 80, "card", "shopping");
  add("transfer", 50, "cash", undefined, "card");
  add("refund", 20, "card", "shopping", undefined, purchase.id);
  assert.equal(balance(s, s.accounts[0]), 135000);
  assert.equal(balance(s, s.accounts[1]), -1000);
  assert.deepEqual(totals(s), {
    income: 50000,
    gross: 18000,
    refunds: 2000,
    expenses: 16000,
    flow: 34000,
    assets: 135000,
    liabilities: 1000,
    netWorth: 134000,
  });
  assert.equal(categoryUsage(s, "shopping", "2026-12-01", "2026-12-31"), 6000);
  assert.throws(
    () => add("refund", 61, "card", "shopping", undefined, purchase.id),
    /exceed/,
  );
  for (const t of s.transactions)
    assert.equal(
      t.entries.reduce((v, e) => v + e.amount, 0),
      0,
    );
});
test("decimal input: Western, Arabic Indic, Persian; reject rounding and invalid signs", () => {
  for (const s of ["12.34", "١٢٫٣٤", "۱۲.۳۴"]) assert.equal(minor(s), 1234);
  for (const s of ["0", "-1", "1.999", "1e4", "NaN", "Infinity", "1,000"])
    assert.throws(() => minor(s));
  assert.equal(minor("0.01"), 1);
  assert.equal(minor("9999999999.99"), 999999999999);
});
test("month end and leap day return to intended original day", () => {
  const r: Rule = {
    id: "r",
    name: "Rent",
    amount: 10000,
    accountId: "cash",
    categoryId: "housing",
    type: "expense",
    start: "2027-01-31",
    unit: "month",
    interval: 1,
    auto: false,
    paused: false,
  };
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => dueDate(r, i)),
    ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"],
  );
  assert.equal(
    dueDate({ ...r, start: "2024-02-29", unit: "year" }, 1),
    "2025-02-28",
  );
  assert.equal(
    dueDate({ ...r, start: "2024-02-29", unit: "year" }, 4),
    "2028-02-29",
  );
});
test("manual and worker retries produce one occurrence posting", () => {
  const s = demoState();
  const before = s.transactions.length;
  postOccurrence(s, "internet:2026-12-15");
  postOccurrence(s, "internet:2026-12-15");
  assert.equal(s.transactions.length, before + 1);
  assert.equal(
    s.occurrences.filter((o) => o.id === "internet:2026-12-15").length,
    1,
  );
});
test("pending, trash and opening do not affect spending; archive preserves history", () => {
  const s = demoState();
  const before = totals(s);
  const tx = makeTransaction(s, {
    type: "expense",
    amount: 12345,
    accountId: "bank",
    categoryId: "food",
    date: "2026-12-09",
    status: "pending",
  });
  s.transactions.push(tx);
  assert.deepEqual(totals(s), before);
  tx.status = "posted";
  tx.trashed = true;
  assert.deepEqual(totals(s), before);
  s.categories.find((c) => c.id === "food")!.archived = true;
  assert.deepEqual(totals(s), before);
});
test("10,000 records: exact totals and bounded calculation time", () => {
  const s = demoState();
  s.transactions = [];
  const one = makeTransaction(s, {
    type: "expense",
    amount: 123,
    accountId: "bank",
    categoryId: "food",
    date: "2026-12-09",
  });
  for (let i = 0; i < 10000; i++)
    s.transactions.push({ ...one, id: String(i) });
  const start = performance.now();
  assert.equal(totals(s).expenses, 1230000);
  assert.equal(categoryUsage(s, "food", "2026-12-01", "2026-12-31"), 1230000);
  assert.ok(performance.now() - start < 3000);
});
