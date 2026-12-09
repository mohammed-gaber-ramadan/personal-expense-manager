import type { Account, State, Transaction, Rule } from "./model";
export function minor(input: string): number {
  const s = input
    .trim()
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace("٫", ".")
    .replace(/٬/g, "");
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(s))
    throw Error("Enter a positive amount with at most 2 decimal places.");
  const [a, b = ""] = s.split(".");
  const n = Number(a) * 100 + Number(b.padEnd(2, "0"));
  if (!Number.isSafeInteger(n) || n <= 0)
    throw Error("Amount must be greater than zero.");
  return n;
}
export function money(n: number, currency = "EGP", language = "en") {
  return new Intl.NumberFormat(language === "ar" ? "ar-EG" : "en-EG", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n / 100);
}
export function validDate(s: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    !Number.isNaN(Date.parse(s)) &&
    new Date(s + "T12:00:00Z").toISOString().slice(0, 10) === s
  );
}
export function today(zone = "Africa/Cairo") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function period(month: string) {
  return { from: month + "-01", to: month + "-31" };
}
export function monthEnd(month: string) {
  const d = new Date(month + "-01T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}
export function timeSeries(state: State, from: string, to: string, count = 5) {
  const start = Date.parse(from + "T12:00:00Z"),
    end = Date.parse(to + "T12:00:00Z"),
    days = Math.max(1, Math.round((end - start) / 86400000) + 1),
    bins = Math.min(days, count);
  return Array.from({ length: bins }, (_, i) => {
    const a = new Date(start + Math.floor((i * days) / bins) * 86400000)
        .toISOString()
        .slice(0, 10),
      b = new Date(start + (Math.floor(((i + 1) * days) / bins) - 1) * 86400000)
        .toISOString()
        .slice(0, 10);
    const summary = totals(state, a, b);
    return {
      from: a,
      to: b,
      income: summary.income,
      expenses: summary.expenses,
      flow: summary.flow,
    };
  });
}
export function balance(state: State, account: Account) {
  return state.transactions
    .filter((t) => !t.trashed && t.status === "posted")
    .reduce(
      (sum, t) =>
        sum +
        t.entries
          .filter((e) => e.accountId === account.id)
          .reduce((v, e) => v + e.amount, 0),
      0,
    );
}
export function totals(state: State, from = "0000-01-01", to = "9999-12-31") {
  const ts = state.transactions.filter(
    (t) =>
      !t.trashed && t.status === "posted" && t.date >= from && t.date <= to,
  );
  const sum = (type: string) =>
    ts.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
  const income = sum("income"),
    gross = sum("expense"),
    refunds = sum("refund");
  const assets = state.accounts
      .filter((a) => a.type !== "credit")
      .reduce((s, a) => s + balance(state, a), 0),
    liabilities = -state.accounts
      .filter((a) => a.type === "credit")
      .reduce((s, a) => s + balance(state, a), 0);
  return {
    income,
    gross,
    refunds,
    expenses: gross - refunds,
    flow: income - gross + refunds,
    assets,
    liabilities,
    netWorth: assets - liabilities,
  };
}
export function categoryUsage(
  state: State,
  id: string | null,
  from: string,
  to: string,
) {
  const ids = new Set([
    id,
    ...state.categories.filter((c) => c.parentId === id).map((c) => c.id),
  ]);
  return state.transactions
    .filter(
      (t) =>
        !t.trashed &&
        t.status === "posted" &&
        t.date >= from &&
        t.date <= to &&
        (!id || ids.has(t.categoryId || "")),
    )
    .reduce(
      (s, t) =>
        s +
        (t.type === "expense" ? t.amount : t.type === "refund" ? -t.amount : 0),
      0,
    );
}
export function validateTransaction(
  state: State,
  t: Transaction,
  ignoreId?: string,
) {
  if (
    !Number.isSafeInteger(
      state.transactions
        .filter((x) => x.id !== ignoreId)
        .reduce((v, x) => v + x.amount, 0) + t.amount,
    )
  )
    throw Error("Workspace exceeds the supported exact-money range.");
  if (!Number.isSafeInteger(t.amount) || t.amount <= 0 || t.amount > 1e12)
    throw Error("Invalid amount.");
  if (!validDate(t.date)) throw Error("Invalid posting date.");
  if (t.currency !== state.preferences.currency)
    throw Error("Currency must match workspace.");
  const a = state.accounts.find((a) => a.id === t.accountId);
  if (!a || a.archived) throw Error("Select an active account.");
  if (
    t.type === "transfer" &&
    (!state.accounts.some((a) => a.id === t.toAccountId && !a.archived) ||
      t.toAccountId === t.accountId)
  )
    throw Error("Choose a different destination account.");
  if (["expense", "income", "refund"].includes(t.type)) {
    const c = state.categories.find((c) => c.id === t.categoryId);
    if (
      !c ||
      c.archived ||
      c.type !== (t.type === "income" ? "income" : "expense")
    )
      throw Error("Choose a compatible active category.");
  }
  if (
    t.paymentMethodId &&
    !state.methods.some(
      (m) => m.id === t.paymentMethodId && m.accountId === t.accountId,
    )
  )
    throw Error("Payment method does not belong to this account.");
  if (t.type === "refund") {
    const original = state.transactions.find(
      (o) =>
        o.id === t.originalId &&
        !o.trashed &&
        o.type === "expense" &&
        o.status === "posted",
    );
    if (
      !original ||
      original.categoryId !== t.categoryId ||
      original.accountId !== t.accountId
    )
      throw Error(
        "Refund must match the original expense account and category.",
      );
    const used = state.transactions
      .filter(
        (r) =>
          r.id !== ignoreId &&
          !r.trashed &&
          r.type === "refund" &&
          r.originalId === original.id,
      )
      .reduce((s, r) => s + r.amount, 0);
    if (used + t.amount > original.amount)
      throw Error("Refunds cannot exceed the original expense.");
  }
  if (
    t.entries.reduce((s, e) => s + e.amount, 0) !== 0 ||
    t.entries.some((e) => !Number.isSafeInteger(e.amount))
  )
    throw Error("Unbalanced ledger entries.");
}
export function makeTransaction(
  state: State,
  input: Partial<Transaction> &
    Pick<Transaction, "amount" | "type" | "accountId" | "date">,
): Transaction {
  const sign =
    input.type === "expense" ||
    input.type === "transfer" ||
    (input.type === "opening" &&
      state.accounts.find((a) => a.id === input.accountId)?.type === "credit")
      ? -1
      : 1;
  const entries = [
    { accountId: input.accountId, amount: input.amount * sign },
    {
      accountId:
        input.type === "transfer" ? input.toAccountId! : `system:${input.type}`,
      amount: -input.amount * sign,
    },
  ];
  const now = new Date().toISOString();
  const t = {
    id: crypto.randomUUID(),
    status: "posted" as const,
    currency: state.preferences.currency,
    payee: "",
    notes: "",
    labels: [],
    version: 1,
    trashed: false,
    createdAt: now,
    updatedAt: now,
    ...input,
    entries,
  };
  validateTransaction(state, t, input.id);
  return t;
}
export function dueDate(rule: Rule, index: number) {
  const d = new Date(rule.start + "T12:00:00Z"),
    day = d.getUTCDate();
  if (rule.unit === "month" || rule.unit === "year") {
    d.setUTCDate(1);
    if (rule.unit === "month")
      d.setUTCMonth(d.getUTCMonth() + index * rule.interval);
    else d.setUTCFullYear(d.getUTCFullYear() + index * rule.interval);
    const last = new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
    ).getUTCDate();
    d.setUTCDate(Math.min(day, last));
  } else
    d.setUTCDate(day + index * rule.interval * (rule.unit === "week" ? 7 : 1));
  return d.toISOString().slice(0, 10);
}
export function occurrences(state: State, until: string) {
  const list = [];
  for (const r of state.rules.filter((r) => !r.paused)) {
    for (let i = 0; i < Math.min(r.count || 600, 600); i++) {
      const due = dueDate(r, i);
      if (due > until || (r.end && due > r.end)) break;
      const existing = state.occurrences.find(
        (o) => o.ruleId === r.id && o.due === due,
      );
      list.push({
        ...existing,
        id: existing?.id || `${r.id}:${due}`,
        ruleId: r.id,
        due,
        status: existing?.status || ("scheduled" as const),
        rule: r,
      });
    }
  }
  return list.sort((a, b) =>
    (a.snoozedUntil || a.due).localeCompare(b.snoozedUntil || b.due),
  );
}
export function postOccurrence(state: State, id: string) {
  const occurrence = occurrences(state, "2100-12-31").find((o) => o.id === id);
  if (!occurrence) throw Error("Occurrence not found.");
  if (occurrence.status !== "scheduled") return state;
  const { rule: r, due } = occurrence;
  const t = makeTransaction(state, {
    type: r.type,
    amount: r.amount,
    accountId: r.accountId,
    categoryId: r.categoryId,
    date: occurrence.snoozedUntil || due,
    payee: r.name,
  });
  state.transactions.push(t);
  state.occurrences = state.occurrences.filter((o) => o.id !== id);
  state.occurrences.push({
    id,
    ruleId: r.id,
    due,
    status: "posted",
    transactionId: t.id,
  });
  return state;
}
