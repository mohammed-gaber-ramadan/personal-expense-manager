import type { State, Transaction } from "./model";
import { minor, plainAmount } from "./finance";

/** Every ledger filter, kept in the address bar so a filtered view can be shared or reopened (LED-02). */
export interface LedgerFilters {
  q: string;
  type: string;
  account: string;
  category: string;
  method: string;
  label: string;
  status: string;
  min: string;
  max: string;
  /** "with": only records that have receipts or files attached. */
  files: string;
  sort: "date-desc" | "date-asc" | "amount-desc" | "amount-asc";
}
export const NO_FILTERS: LedgerFilters = {
  q: "",
  type: "all",
  account: "all",
  category: "all",
  method: "all",
  label: "all",
  status: "all",
  min: "",
  max: "",
  files: "all",
  sort: "date-desc",
};
const SORTS = ["date-desc", "date-asc", "amount-desc", "amount-asc"];

export function readFilters(params: URLSearchParams): LedgerFilters {
  const f = { ...NO_FILTERS };
  for (const key of Object.keys(NO_FILTERS) as (keyof LedgerFilters)[]) {
    const v = params.get(key);
    if (v !== null) (f as Record<string, string>)[key] = v.slice(0, 100);
  }
  if (!SORTS.includes(f.sort)) f.sort = "date-desc";
  return f;
}
export function writeFilters(f: LedgerFilters, params = new URLSearchParams()) {
  for (const key of Object.keys(NO_FILTERS) as (keyof LedgerFilters)[])
    if (f[key] !== NO_FILTERS[key]) params.set(key, f[key]);
    else params.delete(key);
  return params;
}
export function activeFilterCount(f: LedgerFilters) {
  return (Object.keys(NO_FILTERS) as (keyof LedgerFilters)[]).filter(
    (k) => k !== "sort" && f[k] !== NO_FILTERS[k],
  ).length;
}

/** Amount text in major units ("12.5") to minor units of the workspace currency, or null when empty/invalid. */
function bound(text: string, currency: string) {
  if (!text.trim()) return null;
  try {
    return minor(text, currency);
  } catch {
    return text
      .trim()
      .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632)) === "0"
      ? 0
      : null;
  }
}

export function allLabels(state: State) {
  return [...new Set(state.transactions.flatMap((t) => t.labels))].sort(
    (a, b) => a.localeCompare(b),
  );
}

/**
 * The single filter used by the ledger, account registers and chart drill-downs.
 * Category "uncategorized" matches records in either Uncategorized tree; a parent matches its children.
 */
export function filterLedger(
  state: State,
  f: LedgerFilters,
  from: string,
  to: string,
  name: (categoryId?: string) => string = () => "",
): Transaction[] {
  const currency = state.preferences.currency;
  const min = bound(f.min, currency),
    max = bound(f.max, currency),
    q = f.q.trim().toLowerCase();
  const parent = new Map(state.categories.map((c) => [c.id, c.parentId]));
  const list = state.transactions.filter((x) => {
    if (f.status === "trash" ? !x.trashed : x.trashed) return false;
    if (x.date < from || x.date > to) return false;
    if (f.type !== "all" && x.type !== f.type) return false;
    if (
      f.account !== "all" &&
      x.accountId !== f.account &&
      x.toAccountId !== f.account
    )
      return false;
    if (f.category !== "all") {
      const ok =
        f.category === "uncategorized"
          ? ["expense", "income", "refund"].includes(x.type) &&
            (!x.categoryId || x.categoryId.startsWith("uncategorized"))
          : x.categoryId === f.category ||
            parent.get(x.categoryId || "") === f.category;
      if (!ok) return false;
    }
    if (
      f.method !== "all" &&
      (f.method === "none"
        ? !!x.paymentMethodId
        : x.paymentMethodId !== f.method)
    )
      return false;
    if (f.label !== "all" && !x.labels.includes(f.label)) return false;
    if (f.files === "with" && !x.attachments?.length) return false;
    if (!["all", "trash"].includes(f.status) && x.status !== f.status)
      return false;
    if (min !== null && x.amount < min) return false;
    if (max !== null && x.amount > max) return false;
    if (q) {
      const hay =
        `${x.payee} ${x.notes} ${name(x.categoryId)} ${x.labels.join(" ")} ${plainAmount(x.amount, currency)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const by = {
    "date-desc": (a: Transaction, b: Transaction) =>
      b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    "date-asc": (a: Transaction, b: Transaction) =>
      a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
    "amount-desc": (a: Transaction, b: Transaction) =>
      b.amount - a.amount || b.date.localeCompare(a.date),
    "amount-asc": (a: Transaction, b: Transaction) =>
      a.amount - b.amount || b.date.localeCompare(a.date),
  }[f.sort];
  return list.sort(by);
}
