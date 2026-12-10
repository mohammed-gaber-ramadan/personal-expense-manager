import { test } from "node:test";
import assert from "node:assert/strict";
import { demoState, emptyState } from "../src/lib/demo";
import { applyAction } from "../src/lib/actions";
import {
  balance,
  totals,
  priorRange,
  delta,
  pendingTotals,
  incomeSources,
  spendingByMethod,
  spendingByCategory,
  largestExpenses,
  upgradeState,
  categoryUsage,
} from "../src/lib/finance";
import {
  filterLedger,
  readFilters,
  writeFilters,
  NO_FILTERS,
} from "../src/lib/ledger";
import type { State } from "../src/lib/model";

const tx = (over: Record<string, unknown>) => ({
  type: "expense",
  amount: 1000,
  date: "2026-12-09",
  accountId: "bank",
  payee: "",
  notes: "",
  labels: [],
  status: "posted",
  ...over,
});

test("ACC-01: edit and reorder accounts without touching balances", () => {
  const s = demoState();
  const before = s.accounts.map((a) => balance(s, a));
  applyAction(s, "account", {
    id: "cash",
    name: "Pocket cash",
    type: "cash",
    color: "#112233",
    icon: "wallet",
  });
  assert.equal(s.accounts.find((a) => a.id === "cash")!.name, "Pocket cash");
  applyAction(s, "moveAccount", { id: "card", direction: -1 });
  assert.deepEqual(
    s.accounts.map((a) => a.id),
    ["bank", "card", "cash"],
  );
  applyAction(s, "moveAccount", { id: "bank", direction: -1 }); // already first: no change
  assert.equal(s.accounts[0].id, "bank");
  assert.deepEqual(
    ["bank", "cash", "card"].map((id) =>
      balance(
        s,
        s.accounts.find((a) => a.id === id)!,
      ),
    ),
    before,
  );
});

test("ACC-01: balance adjustments move the balance both ways and stay out of income/expenses", () => {
  const s = demoState();
  const cash = s.accounts.find((a) => a.id === "cash")!;
  const card = s.accounts.find((a) => a.id === "card")!;
  const flowBefore = totals(s, "2026-12-01", "2026-12-31");
  applyAction(s, "adjustBalance", {
    accountId: "cash",
    target: 300000,
    date: "2026-12-09",
  });
  assert.equal(balance(s, cash), 300000);
  applyAction(s, "adjustBalance", {
    accountId: "cash",
    target: 50,
    date: "2026-12-09",
  });
  assert.equal(balance(s, cash), 50);
  // Card: user enters the amount owed.
  applyAction(s, "adjustBalance", {
    accountId: "card",
    target: 250000,
    date: "2026-12-09",
  });
  assert.equal(-balance(s, card), 250000);
  const flowAfter = totals(s, "2026-12-01", "2026-12-31");
  assert.equal(flowAfter.income, flowBefore.income);
  assert.equal(flowAfter.expenses, flowBefore.expenses);
  assert.throws(
    () =>
      applyAction(s, "adjustBalance", {
        accountId: "cash",
        target: 50,
        date: "2026-12-09",
      }),
    /already matches/,
  );
  const adjustments = s.transactions.filter((t) => t.type === "adjustment");
  assert.ok(
    adjustments.every((t) => t.entries.reduce((v, e) => v + e.amount, 0) === 0),
  );
  assert.deepEqual(
    adjustments.map((t) => t.direction),
    ["increase", "decrease", "decrease"],
  );
});

test("ACC-01: payment methods — several per account, credit only on card liability, archive blocks new use", () => {
  const s = demoState();
  applyAction(s, "method", {
    name: "Bank transfer",
    accountId: "bank",
    type: "transfer",
  });
  applyAction(s, "method", {
    name: "Phone wallet",
    accountId: "bank",
    type: "custom",
  });
  assert.equal(s.methods.filter((m) => m.accountId === "bank").length, 3);
  assert.throws(
    () =>
      applyAction(s, "method", {
        name: "Card",
        accountId: "bank",
        type: "credit",
      }),
    /credit card account/,
  );
  assert.throws(() =>
    applyAction(s, "method", { name: "Cash", accountId: "card", type: "cash" }),
  );
  const transfer = s.methods.find((m) => m.name === "Bank transfer")!;
  applyAction(s, "archiveMethod", { id: transfer.id });
  assert.throws(
    () =>
      applyAction(
        s,
        "transaction",
        tx({ categoryId: "food", paymentMethodId: transfer.id }),
      ),
    /archived/,
  );
  // A card purchase deducts once: only the card liability changes, the bank stays.
  const bank = s.accounts.find((a) => a.id === "bank")!,
    card = s.accounts.find((a) => a.id === "card")!;
  const [b0, c0] = [balance(s, bank), balance(s, card)];
  applyAction(
    s,
    "transaction",
    tx({
      accountId: "card",
      categoryId: "shopping",
      paymentMethodId: "credit-method",
    }),
  );
  assert.equal(balance(s, bank), b0);
  assert.equal(balance(s, card), c0 - 1000);
});

test("CAT-01: edit, move, sort, reassign and guard categories", () => {
  const s = demoState();
  applyAction(s, "category", {
    name: "Groceries",
    nameAr: "بقالة",
    type: "expense",
    parentId: "food",
    color: "#336699",
    icon: "shopping",
  });
  const groceries = s.categories.find((c) => c.name === "Groceries")!;
  // cross-type and nesting rules
  assert.throws(
    () => applyAction(s, "category", { ...groceries, parentId: "salary" }),
    /same type/,
  );
  assert.throws(
    () =>
      applyAction(s, "category", {
        id: "food",
        name: "Food",
        nameAr: "",
        type: "expense",
        parentId: "transport",
        color: "#336699",
        icon: "utensils",
      }),
    /children/,
  );
  assert.throws(() =>
    applyAction(s, "category", { ...groceries, parentId: groceries.id }),
  );
  // moving a child to another parent
  applyAction(s, "category", { ...groceries, parentId: "shopping" });
  assert.equal(
    s.categories.find((c) => c.id === groceries.id)!.parentId,
    "shopping",
  );
  // sorting only swaps siblings of the same type
  const order = () =>
    s.categories
      .filter((c) => c.type === "expense" && !c.parentId)
      .map((c) => c.id);
  applyAction(s, "moveCategory", { id: "transport", direction: -1 });
  assert.deepEqual(order().slice(0, 2), ["transport", "food"]);
  // Uncategorized is protected in both trees
  assert.throws(
    () => applyAction(s, "archiveCategory", { id: "uncategorized" }),
    /Uncategorized/,
  );
  assert.throws(
    () => applyAction(s, "archiveCategory", { id: "uncategorized-income" }),
    /Uncategorized/,
  );
  // archiving a parent with active children is blocked; rule references are blocked
  assert.throws(
    () => applyAction(s, "archiveCategory", { id: "shopping" }),
    /children/,
  );
  assert.throws(
    () => applyAction(s, "archiveCategory", { id: "housing" }),
    /recurring/,
  );
  // reassign: history moves, totals for the period stay identical
  const before = totals(s, "2026-12-01", "2026-12-31");
  const entertainment = categoryUsage(
    s,
    "entertainment",
    "2026-12-01",
    "2026-12-31",
  );
  applyAction(s, "reassignCategory", { from: "entertainment", to: "shopping" });
  assert.equal(
    s.categories.find((c) => c.id === "entertainment")!.archived,
    true,
  );
  assert.equal(
    s.transactions.filter((t) => t.categoryId === "entertainment").length,
    0,
  );
  assert.deepEqual(totals(s, "2026-12-01", "2026-12-31"), before);
  assert.ok(
    categoryUsage(s, "shopping", "2026-12-01", "2026-12-31") >= entertainment,
  );
  assert.throws(
    () => applyAction(s, "reassignCategory", { from: "food", to: "salary" }),
    /same type/,
  );
  assert.throws(
    () => applyAction(s, "transaction", tx({ categoryId: "entertainment" })),
    /active category/,
  );
});

test("CAT-01: restoring a child under an archived parent is refused; upgrades add income Uncategorized once", () => {
  const s = emptyState();
  assert.equal(
    s.categories.filter((c) => c.id === "uncategorized-income").length,
    1,
  );
  upgradeState(s);
  assert.equal(
    s.categories.filter((c) => c.id === "uncategorized-income").length,
    1,
  );
  applyAction(s, "category", {
    name: "Fuel",
    nameAr: "",
    type: "expense",
    parentId: "transport",
    color: "#336699",
    icon: "car",
  });
  const fuel = s.categories.find((c) => c.name === "Fuel")!;
  for (const child of s.categories.filter((c) => c.parentId === "transport"))
    applyAction(s, "archiveCategory", { id: child.id });
  applyAction(s, "archiveCategory", { id: "transport" });
  assert.throws(
    () => applyAction(s, "archiveCategory", { id: fuel.id }),
    /parent/,
  );
});

test("LED-02: amount, method, label, uncategorized filters, sort and URL round trip", () => {
  const s: State = demoState();
  applyAction(
    s,
    "transaction",
    tx({
      categoryId: "uncategorized",
      amount: 4321,
      labels: ["work"],
      paymentMethodId: "debit",
    }),
  );
  const f = {
    ...NO_FILTERS,
    min: "40",
    max: "45",
    sort: "amount-asc" as const,
  };
  const hits = filterLedger(s, f, "2026-12-01", "2026-12-31");
  assert.deepEqual(
    hits.map((t) => t.amount),
    [4321],
  );
  assert.equal(
    filterLedger(
      s,
      { ...NO_FILTERS, label: "work" },
      "2026-01-01",
      "2026-12-31",
    ).length,
    1,
  );
  assert.equal(
    filterLedger(
      s,
      { ...NO_FILTERS, category: "uncategorized" },
      "2026-01-01",
      "2026-12-31",
    ).length,
    1,
  );
  const byMethod = filterLedger(
    s,
    { ...NO_FILTERS, method: "credit-method" },
    "2026-01-01",
    "2026-12-31",
  );
  assert.ok(
    byMethod.length > 0 &&
      byMethod.every((t) => t.paymentMethodId === "credit-method"),
  );
  const parent = filterLedger(
    s,
    { ...NO_FILTERS, category: "food" },
    "2026-12-01",
    "2026-12-31",
  );
  assert.ok(
    parent.length > 0 &&
      parent.every((t) =>
        ["food", "groceries", "dining-out"].includes(t.categoryId!),
      ),
  );
  const sorted = filterLedger(
    s,
    { ...NO_FILTERS, sort: "amount-desc" },
    "2026-12-01",
    "2026-12-31",
  );
  assert.ok(sorted.every((t, i) => !i || sorted[i - 1].amount >= t.amount));
  // Arabic-Indic amount bounds
  assert.equal(
    filterLedger(
      s,
      { ...NO_FILTERS, min: "٤٣٫٢١", max: "٤٣٫٢١" },
      "2026-12-01",
      "2026-12-31",
    ).length,
    1,
  );
  const params = writeFilters({
    ...NO_FILTERS,
    min: "40",
    label: "work",
    sort: "amount-asc",
  });
  assert.equal(params.toString(), "label=work&min=40&sort=amount-asc");
  assert.deepEqual(readFilters(params), {
    ...NO_FILTERS,
    min: "40",
    label: "work",
    sort: "amount-asc",
  });
  assert.equal(readFilters(new URLSearchParams("sort=evil")).sort, "date-desc");
});

test("DASH-01: comparable periods, deltas, pending kept apart, breakdowns reconcile with totals", () => {
  assert.deepEqual(priorRange("2026-12-01", "2026-12-31"), {
    from: "2026-11-01",
    to: "2026-11-30",
  });
  assert.deepEqual(priorRange("2026-03-01", "2026-03-31"), {
    from: "2026-02-01",
    to: "2026-02-28",
  });
  assert.deepEqual(priorRange("2026-01-01", "2026-12-31"), {
    from: "2025-01-01",
    to: "2025-12-31",
  });
  assert.deepEqual(priorRange("2026-12-09", "2026-12-09"), {
    from: "2026-12-08",
    to: "2026-12-08",
  });
  assert.deepEqual(priorRange("2026-12-05", "2026-12-14"), {
    from: "2026-11-25",
    to: "2026-12-04",
  });
  assert.equal(delta(150, 100), 50);
  assert.equal(delta(50, 0), null);
  const s = demoState();
  const range = ["2026-12-01", "2026-12-31"] as const;
  const posted = totals(s, ...range);
  applyAction(
    s,
    "transaction",
    tx({ categoryId: "food", amount: 9900, status: "pending" }),
  );
  assert.deepEqual(totals(s, ...range), posted);
  assert.deepEqual(pendingTotals(s, ...range), {
    count: 1,
    income: 0,
    expenses: 9900,
  });
  const sum = (list: { amount: number }[]) =>
    list.reduce((v, x) => v + x.amount, 0);
  assert.equal(sum(incomeSources(s, ...range)), posted.income);
  assert.equal(sum(spendingByMethod(s, ...range)), posted.expenses);
  assert.equal(sum(spendingByCategory(s, ...range)), posted.expenses);
  const top = largestExpenses(s, ...range, 3);
  assert.equal(top[0].payee, "December rent");
  assert.ok(top.every((t, i) => !i || top[i - 1].amount >= t.amount));
});
