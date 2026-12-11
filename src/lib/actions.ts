import {
  METHOD_TYPES,
  PALETTES,
  ATTACHMENT_TYPES,
  ATTACHMENT_LIMITS,
  type State,
  type Rule,
  type Transaction,
} from "./model";
import {
  makeTransaction,
  postOccurrence,
  occurrences,
  validDate,
  balance,
  SYSTEM_CATEGORIES,
  CURRENCY_CODES,
  changeCurrency,
  today,
} from "./finance";
import { z } from "zod";
const id = z.string().min(1).max(100),
  text = z.string().trim().min(1).max(100),
  amount = z.number().int().positive().max(1e12);
const attachment = z
  .object({
    id,
    name: z.string().trim().min(1).max(200),
    type: z.enum(ATTACHMENT_TYPES),
    size: z.number().int().positive().max(ATTACHMENT_LIMITS.fileBytes),
  })
  .strict();
const repeatInput = z
  .object({
    unit: z.enum(["day", "week", "month", "year"]),
    interval: z.number().int().min(1).max(365).default(1),
    end: z.string().optional(),
    auto: z.boolean().default(false),
  })
  .strict();
function withoutEmpty<T extends Record<string, unknown>>(o: T) {
  return Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && v !== ""),
  ) as T;
}
/**
 * REC-01: start a repeating rule from a record. The record itself is the first occurrence
 * (stored as posted under the rule's unique rule+due-date identity), so it is never posted twice.
 */
function startRuleFrom(
  s: State,
  record: Transaction,
  repeat: z.infer<typeof repeatInput>,
) {
  if (record.type !== "expense" && record.type !== "income")
    throw Error("Only expenses and income can repeat.");
  if (repeat.end && (!validDate(repeat.end) || repeat.end < record.date))
    throw Error("The end date must be on or after the record's date.");
  const category = s.categories.find((c) => c.id === record.categoryId);
  const rule: Rule = withoutEmpty({
    id: crypto.randomUUID(),
    name: (record.payee || category?.name || "Repeating record").slice(0, 100),
    amount: record.amount,
    type: record.type,
    accountId: record.accountId,
    categoryId: record.categoryId!,
    paymentMethodId: record.paymentMethodId,
    start: record.date,
    unit: repeat.unit,
    interval: repeat.interval,
    auto: repeat.auto,
    paused: false,
    end: repeat.end,
  });
  s.rules.push(rule);
  record.ruleId = rule.id;
  s.occurrences.push({
    id: `${rule.id}:${record.date}`,
    ruleId: rule.id,
    due: record.date,
    status: "posted",
    transactionId: record.id,
  });
}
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
        direction: z.enum(["increase", "decrease"]).optional(),
        status: z.enum(["posted", "pending"]),
        attachments: z
          .array(attachment)
          .max(ATTACHMENT_LIMITS.perRecord)
          .optional(),
        /** REC-01: also start a repeating rule from this record (expense or income only). */
        repeat: repeatInput.optional(),
      })
      .parse(raw);
    const { repeat, ...fields } = t;
    if (repeat && !["expense", "income"].includes(t.type))
      throw Error("Only expenses and income can repeat.");
    if (repeat?.end && (!validDate(repeat.end) || repeat.end < t.date))
      throw Error("The end date must be on or after the record's date.");
    if (t.type === "adjustment" && t.status !== "posted")
      throw Error("Balance adjustments are always posted.");
    if (
      fields.attachments &&
      new Set(fields.attachments.map((a) => a.id)).size !==
        fields.attachments.length
    )
      throw Error("The same file is attached twice.");
    if (
      fields.attachments?.length &&
      !["expense", "income", "refund"].includes(t.type)
    )
      throw Error("Files can be attached to expenses, income and refunds.");
    const old = s.transactions.find((o) => o.id === t.id);
    if (t.id && !old) throw Error("Transaction not found.");
    if (old && old.version !== t.version)
      throw Error("CONFLICT: This transaction changed.");
    if (old?.ruleId && old.type !== t.type)
      throw Error(
        "A repeating record cannot change type. Create a separate record instead.",
      );
    if (
      old &&
      s.transactions.some((r) => !r.trashed && r.originalId === old.id)
    )
      throw Error(
        "Restore or resolve linked refunds before editing this expense.",
      );
    const record = makeTransaction(s, fields);
    if (!record.attachments?.length) delete record.attachments;
    if (old) {
      record.version = old.version + 1;
      record.createdAt = old.createdAt;
      if (old.ruleId) record.ruleId = old.ruleId;
      s.transactions = s.transactions.map((o) =>
        o.id === old.id ? record : o,
      );
    } else s.transactions.push(record);
    if (repeat && !record.ruleId) startRuleFrom(s, record, repeat);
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
      const { opening: _opening, ...account } = a;
      s.accounts.push({ ...account, id: newId, archived: false });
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
  } else if (action === "moveAccount") {
    const m = z
      .object({ id, direction: z.union([z.literal(-1), z.literal(1)]) })
      .parse(raw);
    move(s.accounts, m.id, m.direction, (o) => !o.archived);
  } else if (action === "adjustBalance") {
    const a = z
      .object({
        accountId: id,
        target: z.number().int().min(-1e12).max(1e12),
        date: z.string(),
        notes: z.string().max(2000).default(""),
      })
      .parse(raw);
    const account = s.accounts.find((x) => x.id === a.accountId);
    if (!account || account.archived) throw Error("Select an active account.");
    // For card liabilities the user enters the amount owed; the ledger stores it as a negative balance.
    const wanted = account.type === "credit" ? -a.target : a.target;
    const diff = wanted - balance(s, account);
    if (diff === 0)
      throw Error("The balance already matches. Nothing to adjust.");
    s.transactions.push(
      makeTransaction(s, {
        type: "adjustment",
        direction: diff > 0 ? "increase" : "decrease",
        amount: Math.abs(diff),
        accountId: account.id,
        date: a.date,
        payee: "Balance adjustment",
        notes: a.notes,
      }),
    );
  } else if (action === "method") {
    const m = z
      .object({
        id: id.optional(),
        name: text,
        accountId: id,
        type: z.enum(METHOD_TYPES),
      })
      .parse(raw);
    const account = s.accounts.find((a) => a.id === m.accountId && !a.archived);
    if (!account) throw Error("Choose an active account for this method.");
    if ((m.type === "credit") !== (account.type === "credit"))
      throw Error(
        m.type === "credit"
          ? "A credit card method must belong to a credit card account, so the purchase is deducted once."
          : "Credit card accounts take credit card methods only.",
      );
    if (m.type === "cash" && account.type !== "cash")
      throw Error("Cash methods belong to cash accounts.");
    if (m.id) {
      const old = s.methods.find((o) => o.id === m.id);
      if (!old) throw Error("Payment method not found.");
      if (
        old.accountId !== m.accountId &&
        s.transactions.some((t) => t.paymentMethodId === old.id)
      )
        throw Error(
          "This method has records. Archive it and create a new one for the other account.",
        );
      Object.assign(old, m);
    } else s.methods.push({ ...m, id: crypto.randomUUID(), archived: false });
  } else if (action === "archiveMethod") {
    const target = id.parse((raw as { id: string }).id);
    const m = s.methods.find((o) => o.id === target);
    if (!m) throw Error("Payment method not found.");
    m.archived = !m.archived;
  } else if (action === "moveCategory") {
    const m = z
      .object({ id, direction: z.union([z.literal(-1), z.literal(1)]) })
      .parse(raw);
    const c = s.categories.find((o) => o.id === m.id);
    if (!c) throw Error("Category not found.");
    move(
      s.categories,
      m.id,
      m.direction,
      (o) => o.type === c.type && o.parentId === c.parentId,
    );
  } else if (action === "reassignCategory") {
    const r = z.object({ from: id, to: id }).parse(raw);
    const from = s.categories.find((c) => c.id === r.from);
    const to = s.categories.find((c) => c.id === r.to);
    if (!from || !to) throw Error("Category not found.");
    if (from.id === to.id) throw Error("Choose a different category.");
    if (from.type !== to.type)
      throw Error("Records can only move to a category of the same type.");
    if (to.archived) throw Error("Choose an active category.");
    if (SYSTEM_CATEGORIES.includes(from.id))
      throw Error("Uncategorized cannot be archived.");
    if (s.categories.some((c) => c.parentId === from.id && !c.archived))
      throw Error("Move or archive its subcategories first.");
    const now = new Date().toISOString();
    for (const t of s.transactions)
      if (t.categoryId === from.id) {
        t.categoryId = to.id;
        t.version++;
        t.updatedAt = now;
      }
    for (const rule of s.rules)
      if (rule.categoryId === from.id) rule.categoryId = to.id;
    for (const b of s.budgets.filter((b) => b.categoryId === from.id)) {
      if (s.budgets.some((o) => o.categoryId === to.id && o.month === b.month))
        s.budgets = s.budgets.filter((o) => o !== b);
      else b.categoryId = to.id;
    }
    from.archived = true;
  } else if (action === "archiveAccount" || action === "archiveCategory") {
    const target = id.parse((raw as { id: string }).id);
    if (action === "archiveCategory") {
      const c = s.categories.find((o) => o.id === target);
      if (c && SYSTEM_CATEGORIES.includes(c.id))
        throw Error("Uncategorized cannot be archived.");
      if (
        c?.archived &&
        c.parentId &&
        s.categories.find((p) => p.id === c.parentId)?.archived
      )
        throw Error("Restore the parent category first.");
    }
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
        paymentMethodId: id.optional(),
      })
      .parse(raw);
    if (
      !validDate(r.start) ||
      (r.end && (!validDate(r.end) || r.end < r.start))
    )
      throw Error("Invalid recurrence dates.");
    makeTransaction(s, { ...r, date: r.start, payee: r.name });
    s.rules.push({
      ...withoutEmpty(r),
      id: crypto.randomUUID(),
      paused: false,
    });
  } else if (action === "editRule") {
    // REC-02: edits apply to future occurrences; posted records keep their history.
    const r = z
      .object({
        id,
        type: z.enum(["expense", "income"]).optional(),
        name: text,
        amount,
        accountId: id,
        categoryId: id,
        unit: z.enum(["day", "week", "month", "year"]),
        interval: z.number().int().min(1).max(365),
        auto: z.boolean(),
        end: z.string().optional(),
        paymentMethodId: id.optional(),
      })
      .parse(raw);
    const rule = s.rules.find((x) => x.id === r.id);
    if (!rule) throw Error("Rule not found.");
    if (r.end && (!validDate(r.end) || r.end < rule.start))
      throw Error("The end date must be on or after the start date.");
    makeTransaction(s, {
      ...r,
      type: r.type || rule.type,
      date: rule.start,
      payee: r.name,
      id: undefined,
    });
    const { id: _id, ...changes } = r;
    Object.assign(rule, withoutEmpty(changes));
    if (!r.end) delete rule.end;
    if (!r.paymentMethodId) delete rule.paymentMethodId;
    rule.effectiveFrom = today(s.preferences.timezone);
  } else if (action === "deleteRule") {
    // Stops future occurrences. Records already posted stay in the ledger, reports and backups.
    const target = id.parse((raw as { id: string }).id);
    if (!s.rules.some((r) => r.id === target)) throw Error("Rule not found.");
    s.rules = s.rules.filter((r) => r.id !== target);
    s.occurrences = s.occurrences.filter((o) => o.ruleId !== target);
    for (const t of s.transactions) if (t.ruleId === target) delete t.ruleId;
  } else if (action === "pauseRule") {
    const r = s.rules.find((r) => r.id === (raw as { id: string }).id);
    if (!r) throw Error("Rule not found.");
    if (r.paused) makeTransaction(s, { ...r, date: r.start, payee: r.name });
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
        palette: z.enum(PALETTES).default("evergreen"),
        currency: z
          .string()
          .refine((c) => CURRENCY_CODES.includes(c), "Unsupported currency."),
        timezone: z.string(),
        weekStart: z.enum(["monday", "saturday", "sunday"]),
        onboarded: z.boolean(),
        /** Required when records exist and the currency changes: amounts keep their face value. */
        confirmCurrencyChange: z.boolean().optional(),
      })
      .parse(raw);
    try {
      new Intl.DateTimeFormat("en", { timeZone: p.timezone });
    } catch {
      throw Error("Invalid time zone.");
    }
    const { confirmCurrencyChange, ...preferences } = p;
    if (p.currency !== s.preferences.currency) {
      const used = s.transactions.length + s.rules.length + s.budgets.length;
      if (used && !confirmCurrencyChange)
        throw Error(
          "Confirm the currency change: existing amounts keep their numbers and are not converted.",
        );
      changeCurrency(s, p.currency);
    }
    s.preferences = preferences;
  } else throw Error("Unsupported action.");
  return s;
}

/** Swap an item with its previous/next sibling (as decided by `same`) to change display order. */
function move<T extends { id: string }>(
  list: T[],
  target: string,
  direction: -1 | 1,
  same: (o: T) => boolean,
) {
  const i = list.findIndex((o) => o.id === target);
  if (i < 0) throw Error("Item not found.");
  let j = i + direction;
  while (j >= 0 && j < list.length && !same(list[j])) j += direction;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
}
