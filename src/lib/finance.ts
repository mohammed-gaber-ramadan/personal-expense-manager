import type { Account, State, Transaction, Rule } from "./model";
/**
 * Reporting currencies and their minor-unit digits (ISO 4217). Amounts are stored as integers
 * in the currency's smallest unit: 1 EGP = 100, 1 KWD = 1000, 1 JPY = 1.
 */
export const CURRENCY_DIGITS: Record<string, number> = {
  EGP: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  SAR: 2,
  AED: 2,
  QAR: 2,
  KWD: 3,
  BHD: 3,
  OMR: 3,
  JOD: 3,
  IQD: 3,
  LYD: 3,
  TND: 3,
  MAD: 2,
  DZD: 2,
  LBP: 2,
  SDG: 2,
  TRY: 2,
  INR: 2,
  PKR: 2,
  CAD: 2,
  AUD: 2,
  CHF: 2,
  CNY: 2,
  JPY: 0,
};
export const CURRENCY_CODES = Object.keys(CURRENCY_DIGITS);
export function digits(currency = "EGP") {
  return CURRENCY_DIGITS[currency] ?? 2;
}
/** Parse a typed amount (Western, Arabic-Indic or Persian digits) into minor units of `currency`. */
export function minor(input: string, currency = "EGP"): number {
  const d = digits(currency);
  const s = input
    .trim()
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace("٫", ".")
    .replace(/٬/g, "");
  const pattern = d ? new RegExp(`^\\d{1,10}(\\.\\d{1,${d}})?$`) : /^\d{1,12}$/;
  if (!pattern.test(s))
    throw Error(
      d
        ? `Enter a positive amount with at most ${d} decimal places.`
        : "Enter a positive whole amount (this currency has no decimals).",
    );
  const [a, b = ""] = s.split(".");
  const n = Number(a) * 10 ** d + Number(b.padEnd(d, "0") || 0);
  if (!Number.isSafeInteger(n) || n <= 0)
    throw Error("Amount must be greater than zero.");
  return n;
}
/** Minor units as plain decimal text for inputs and CSV ("12.50"), never through floating point. */
export function plainAmount(n: number, currency = "EGP") {
  const d = digits(currency);
  const sign = n < 0 ? "-" : "";
  const s = String(Math.abs(n)).padStart(d + 1, "0");
  return d ? `${sign}${s.slice(0, -d)}.${s.slice(-d)}` : sign + s;
}
export function money(n: number, currency = "EGP", language = "en") {
  const d = digits(currency);
  return new Intl.NumberFormat(language === "ar" ? "ar-EG" : "en-EG", {
    style: "currency",
    currency,
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  }).format(n / 10 ** d);
}
/**
 * Re-express every stored amount for a new reporting currency (CFG-01). Amounts keep their
 * face value (12.50 EGP becomes 12.50 USD): nothing is converted at an exchange rate. Moving to a
 * currency with fewer decimals is refused when any amount would lose its fraction.
 */
export function changeCurrency(state: State, currency: string) {
  if (!(currency in CURRENCY_DIGITS)) throw Error("Unsupported currency.");
  const from = digits(state.preferences.currency),
    to = digits(currency);
  const scale = (n: number) => {
    if (to >= from) return n * 10 ** (to - from);
    const f = 10 ** (from - to);
    if (n % f !== 0)
      throw Error(
        `Some amounts have fractions that ${currency} cannot hold. Choose a currency with ${from} decimal places.`,
      );
    return n / f;
  };
  for (const t of state.transactions) {
    t.amount = scale(t.amount);
    for (const e of t.entries) e.amount = scale(e.amount);
    t.currency = currency;
  }
  for (const r of state.rules) r.amount = scale(r.amount);
  for (const b of state.budgets) b.amount = scale(b.amount);
  state.preferences.currency = currency;
  return state;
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
    t.type === "adjustment" &&
    !["increase", "decrease"].includes(t.direction || "")
  )
    throw Error(
      "Choose whether the adjustment increases or decreases the balance.",
    );
  if (t.type !== "adjustment") delete t.direction;
  if (t.paymentMethodId) {
    const m = state.methods.find(
      (m) => m.id === t.paymentMethodId && m.accountId === t.accountId,
    );
    if (!m) throw Error("Payment method does not belong to this account.");
    const previous = state.transactions.find((x) => x.id === ignoreId);
    if (m.archived && previous?.paymentMethodId !== m.id)
      throw Error("This payment method is archived. Choose an active one.");
  }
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
    (input.type === "adjustment" && input.direction === "decrease") ||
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
  // Browser forms include optional keys as undefined; do not overwrite ledger defaults with them.
  const fields = Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  ) as typeof input;
  const t = {
    status: "posted" as const,
    currency: state.preferences.currency,
    payee: "",
    notes: "",
    labels: [],
    version: 1,
    trashed: false,
    createdAt: now,
    updatedAt: now,
    ...fields,
    id: input.id || crypto.randomUUID(),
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
      if (r.effectiveFrom && due < r.effectiveFrom) continue;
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
  // A payment method archived since the rule was made is left off rather than blocking the posting.
  const method = state.methods.find(
    (m) =>
      m.id === r.paymentMethodId && m.accountId === r.accountId && !m.archived,
  );
  const t = makeTransaction(state, {
    type: r.type,
    amount: r.amount,
    accountId: r.accountId,
    categoryId: r.categoryId,
    paymentMethodId: method?.id,
    date: occurrence.snoozedUntil || due,
    payee: r.name,
    ruleId: r.id,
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
const DAY = 86400000;
function shift(date: string, days: number) {
  return new Date(Date.parse(date + "T12:00:00Z") + days * DAY)
    .toISOString()
    .slice(0, 10);
}
/** The comparable period immediately before [from, to]: previous month, previous year, or the same number of days. */
export function priorRange(from: string, to: string) {
  if (from.endsWith("-01-01") && to === from.slice(0, 4) + "-12-31") {
    const y = String(Number(from.slice(0, 4)) - 1).padStart(4, "0");
    return { from: y + "-01-01", to: y + "-12-31" };
  }
  if (from.endsWith("-01") && to === monthEnd(from.slice(0, 7))) {
    const previous = shift(from, -1).slice(0, 7);
    return { from: previous + "-01", to: monthEnd(previous) };
  }
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  return { from: shift(from, -days), to: shift(from, -1) };
}
/** Percentage change, or null when there is nothing to compare against. */
export function delta(current: number, previous: number) {
  if (previous === 0) return null;
  return Math.round(((current - previous) * 1000) / Math.abs(previous)) / 10;
}
function inRange(t: Transaction, from: string, to: string, status = "posted") {
  return !t.trashed && t.status === status && t.date >= from && t.date <= to;
}
/** Parent category id for a category (children roll up into their parent). */
export function topCategory(state: State, id?: string) {
  const c = state.categories.find((c) => c.id === id);
  return c?.parentId || c?.id || "uncategorized";
}
/** Totals of records still pending in the period; never part of posted totals. */
export function pendingTotals(state: State, from: string, to: string) {
  const ts = state.transactions.filter((t) => inRange(t, from, to, "pending"));
  const sum = (type: string) =>
    ts.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
  return {
    count: ts.length,
    income: sum("income"),
    expenses: sum("expense") - sum("refund"),
  };
}
/** Posted income grouped by parent income category. */
export function incomeSources(state: State, from: string, to: string) {
  const map = new Map<string, number>();
  for (const t of state.transactions)
    if (t.type === "income" && inRange(t, from, to)) {
      const key = topCategory(state, t.categoryId);
      map.set(key, (map.get(key) || 0) + t.amount);
    }
  return [...map]
    .map(([id, amount]) => ({ id, amount }))
    .sort((a, b) => b.amount - a.amount);
}
/** Net spending grouped by how it was paid; refunds reduce the original purchase's method. */
export function spendingByMethod(state: State, from: string, to: string) {
  const map = new Map<string, number>();
  for (const t of state.transactions) {
    if (!inRange(t, from, to)) continue;
    let key: string | undefined,
      amount = 0;
    if (t.type === "expense") {
      key = t.paymentMethodId || "none";
      amount = t.amount;
    } else if (t.type === "refund") {
      key =
        state.transactions.find((o) => o.id === t.originalId)
          ?.paymentMethodId || "none";
      amount = -t.amount;
    }
    if (key) map.set(key, (map.get(key) || 0) + amount);
  }
  return [...map]
    .map(([id, amount]) => ({ id, amount }))
    .filter((x) => x.amount !== 0)
    .sort((a, b) => b.amount - a.amount);
}
/** Net spending by parent expense category, children included once. */
export function spendingByCategory(state: State, from: string, to: string) {
  return state.categories
    .filter((c) => c.type === "expense" && !c.parentId)
    .map((c) => ({ id: c.id, amount: categoryUsage(state, c.id, from, to) }))
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}
export function largestExpenses(state: State, from: string, to: string, n = 5) {
  return state.transactions
    .filter((t) => t.type === "expense" && inRange(t, from, to))
    .sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date))
    .slice(0, n);
}
export interface FlowPoint {
  from: string;
  to: string;
  income: number;
  expenses: number;
  flow: number;
}
/**
 * Posted income, net expenses (refunds subtracted) and net flow over [from, to] in calendar buckets:
 * days for up to 45 days, 7-day weeks up to about 7 months, otherwise calendar months.
 * One pass over the records; sums always equal `totals(state, from, to)`.
 */
export function flowSeries(state: State, from: string, to: string) {
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  const unit: "day" | "week" | "month" =
    days <= 45 ? "day" : days <= 214 ? "week" : "month";
  const points: FlowPoint[] = [];
  let cursor = from;
  while (cursor <= to && points.length < 400) {
    let end: string;
    if (unit === "day") end = cursor;
    else if (unit === "week") end = shift(cursor, 6);
    else end = monthEnd(cursor.slice(0, 7));
    if (end > to) end = to;
    points.push({ from: cursor, to: end, income: 0, expenses: 0, flow: 0 });
    cursor = shift(end, 1);
  }
  for (const t of state.transactions) {
    if (t.trashed || t.status !== "posted" || t.date < from || t.date > to)
      continue;
    if (!["income", "expense", "refund"].includes(t.type)) continue;
    let lo = 0,
      hi = points.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (points[mid].from <= t.date) lo = mid;
      else hi = mid - 1;
    }
    const p = points[lo];
    if (t.type === "income") p.income += t.amount;
    else if (t.type === "expense") p.expenses += t.amount;
    else p.expenses -= t.amount;
  }
  for (const p of points) p.flow = p.income - p.expenses;
  return { unit, points };
}
/** Adds records that later versions expect, without touching user data. */
export function upgradeState(state: State) {
  // Older account forms included a redundant opening field; the ledger is authoritative.
  for (const account of state.accounts)
    delete (account as Account & { opening?: number }).opening;
  if (!state.categories.some((c) => c.id === "uncategorized-income"))
    state.categories.push({
      id: "uncategorized-income",
      name: "Uncategorized",
      nameAr: "غير مصنف",
      type: "income",
      parentId: null,
      color: "#8a9490",
      icon: "grid",
      archived: false,
    });
  return state;
}
export const SYSTEM_CATEGORIES = ["uncategorized", "uncategorized-income"];
