import type { State, Transaction, Rule } from "./model";
import {
  makeTransaction,
  postOccurrence,
  occurrences,
  validDate,
} from "./finance";
import { z } from "zod";
const id = z.string().min(1).max(100),
  text = z.string().trim().min(1).max(100),
  amount = z.number().int().positive().max(1e12);
export function applyAction(s: State, action: string, raw: unknown) {
  if (action === "transaction") {
    const t = z
      .object({
        id: id.optional(),
        version: z.number().optional(),
        type: z.enum(["expense", "income", "transfer", "refund", "adjustment"]),
        amount,
        date: z.string(),
        accountId: id,
        toAccountId: id.optional(),
        categoryId: id.optional(),
        paymentMethodId: id.optional(),
        payee: z.string().max(100),
        notes: z.string().max(2000),
        labels: z.array(z.string().max(50)).max(20),
        originalId: id.optional(),
        status: z.enum(["posted", "pending"]),
      })
      .parse(raw);
    const old = s.transactions.find((o) => o.id === t.id);
    if (t.id && !old) throw Error("Transaction not found.");
    if (old && old.version !== t.version)
      throw Error("CONFLICT: This transaction changed.");
    if (
      old &&
      s.transactions.some((r) => !r.trashed && r.originalId === old.id)
    )
      throw Error(
        "Restore or resolve linked refunds before editing this expense.",
      );
    const record = makeTransaction(s, t);
    if (old) {
      record.version = old.version + 1;
      record.createdAt = old.createdAt;
      s.transactions = s.transactions.map((o) =>
        o.id === old.id ? record : o,
      );
    } else s.transactions.push(record);
  } else if (action === "trash" || action === "restoreTransaction") {
    const t = s.transactions.find(
      (t) => t.id === id.parse((raw as { id: string }).id),
    );
    if (!t) throw Error("Transaction not found.");
    if (s.transactions.some((r) => !r.trashed && r.originalId === t.id))
      throw Error("Resolve linked refunds first.");
    t.trashed = action === "trash";
    t.version++;
    if (!t.trashed && t.type === "refund") {
      const other = s.transactions.filter((o) => o.id !== t.id);
      makeTransaction({ ...s, transactions: other }, t);
    }
  } else if (action === "account") {
    const a = z
      .object({
        id: id.optional(),
        name: text,
        type: z.enum(["cash", "bank", "credit", "wallet"]),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        icon: z.string().max(30),
        opening: z.number().int().min(0).max(1e12).default(0),
      })
      .parse(raw);
    if (a.id) {
      const old = s.accounts.find((o) => o.id === a.id);
      if (!old) throw Error("Account not found.");
      Object.assign(old, { name: a.name, color: a.color, icon: a.icon });
    } else {
      const newId = crypto.randomUUID();
      s.accounts.push({ ...a, id: newId, archived: false });
      s.methods.push({
        id: crypto.randomUUID(),
        accountId: newId,
        name:
          a.type === "cash"
            ? "Cash"
            : a.type === "credit"
              ? "Credit card"
              : a.type === "wallet"
                ? "E-wallet"
                : "Debit card",
        type: a.type,
      });
      if (a.opening) {
        const t = makeTransaction(s, {
          type: "opening",
          amount: a.opening,
          date: new Date().toISOString().slice(0, 10),
          accountId: newId,
        });
        s.transactions.push(t);
      }
    }
  } else if (action === "category") {
    const c = z
      .object({
        id: id.optional(),
        name: text,
        nameAr: z.string().max(100),
        type: z.enum(["income", "expense"]),
        parentId: z.string().nullable(),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        icon: z.string().max(30),
      })
      .parse(raw);
    if (
      c.parentId &&
      !s.categories.some(
        (p) =>
          p.id === c.parentId &&
          !p.parentId &&
          !p.archived &&
          p.type === c.type &&
          p.id !== c.id,
      )
    )
      throw Error("Choose a parent of the same type.");
    if (c.id) {
      const old = s.categories.find((o) => o.id === c.id);
      if (!old) throw Error("Category not found.");
      if (c.parentId && s.categories.some((o) => o.parentId === c.id))
        throw Error("Move children first.");
      if (old.type !== c.type) throw Error("Category type cannot change.");
      Object.assign(old, c);
    } else
      s.categories.push({ ...c, id: crypto.randomUUID(), archived: false });
  } else if (action === "archiveAccount" || action === "archiveCategory") {
    const target = id.parse((raw as { id: string }).id);
    if (
      s.rules.some(
        (r) =>
          !r.paused &&
          (action === "archiveAccount" ? r.accountId : r.categoryId) === target,
      )
    )
      throw Error("Pause recurring rules using this item first.");
    if (
      action === "archiveCategory" &&
      s.categories.some((c) => c.parentId === target && !c.archived)
    )
      throw Error("Archive or move children first.");
    const obj = (action === "archiveAccount" ? s.accounts : s.categories).find(
      (o) => o.id === target,
    );
    if (!obj) throw Error("Item not found.");
    obj.archived = !obj.archived;
  } else if (action === "budget") {
    const b = z
      .object({
        categoryId: z.string().nullable(),
        amount,
        month: z.string().regex(/^\d{4}-\d{2}$/),
      })
      .parse(raw);
    if (
      b.categoryId &&
      !s.categories.some((c) => c.id === b.categoryId && c.type === "expense")
    )
      throw Error("Invalid budget category.");
    s.budgets = s.budgets.filter(
      (o) => !(o.month === b.month && o.categoryId === b.categoryId),
    );
    s.budgets.push({ ...b, id: crypto.randomUUID() });
  } else if (action === "rule") {
    const r = z
      .object({
        name: text,
        amount,
        type: z.enum(["expense", "income"]),
        accountId: id,
        categoryId: id,
        start: z.string(),
        unit: z.enum(["day", "week", "month", "year"]),
        interval: z.number().int().min(1).max(365),
        auto: z.boolean(),
        end: z.string().optional(),
        count: z.number().int().positive().max(600).optional(),
      })
      .parse(raw);
    if (
      !validDate(r.start) ||
      (r.end && (!validDate(r.end) || r.end < r.start))
    )
      throw Error("Invalid recurrence dates.");
    makeTransaction(s, { ...r, date: r.start, payee: r.name });
    s.rules.push({ ...r, id: crypto.randomUUID(), paused: false });
  } else if (action === "pauseRule") {
    const r = s.rules.find((r) => r.id === (raw as { id: string }).id);
    if (!r) throw Error("Rule not found.");
    r.paused = !r.paused;
  } else if (action === "postOccurrence")
    postOccurrence(s, id.parse((raw as { id: string }).id));
  else if (action === "skipOccurrence") {
    const target = id.parse((raw as { id: string }).id);
    const o = occurrences(s, "2100-01-01").find((o) => o.id === target);
    if (!o || o.status !== "scheduled")
      throw Error("Occurrence is already resolved.");
    s.occurrences = s.occurrences.filter((o) => o.id !== target);
    s.occurrences.push({
      id: target,
      ruleId: o.ruleId,
      due: o.due,
      status: "skipped",
    });
  } else if (action === "preferences") {
    const p = z
      .object({
        name: text,
        language: z.enum(["en", "ar"]),
        theme: z.enum(["light", "dark", "system"]),
        currency: z.enum(["EGP", "USD", "SAR", "AED", "EUR"]),
        timezone: z.string(),
        weekStart: z.enum(["monday", "saturday", "sunday"]),
        onboarded: z.boolean(),
      })
      .parse(raw);
    try {
      new Intl.DateTimeFormat("en", { timeZone: p.timezone });
    } catch {
      throw Error("Invalid time zone.");
    }
    if (s.transactions.length && p.currency !== s.preferences.currency)
      throw Error(
        "Historical currency cannot change. Create a new empty workspace instead.",
      );
    s.preferences = p;
  } else throw Error("Unsupported action.");
  return s;
}
