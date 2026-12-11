import {
  PALETTES,
  ATTACHMENT_TYPES,
  ATTACHMENT_LIMITS,
  type AttachmentType,
  type State,
} from "./model";
import { z } from "zod";
import { validDate, CURRENCY_CODES, plainAmount } from "./finance";
import { sniffType } from "./attachment-types";
import { encryptArchive, decryptArchive } from "./archive-crypto";
/** File bytes of attachments, base64-encoded, carried inside the encrypted payload. */
export interface BackupFile {
  id: string;
  type: AttachmentType;
  data: string;
}
export async function encryptBackup(
  state: State,
  passphrase: string,
  files: BackupFile[] = [],
) {
  validateState(state);
  validateFiles(state, files);
  return encryptArchive(
    {
      manifest: {
        schema: 1,
        inventory: [
          "accounts",
          "methods",
          "categories",
          "transactions",
          "rules",
          "occurrences",
          "budgets",
          "preferences",
          ...(files.length ? ["attachments"] : []),
        ],
        counts: counts(state),
        ...(files.length ? { files: files.length } : {}),
      },
      state,
      ...(files.length ? { files } : {}),
    },
    passphrase,
  );
}
export async function decryptBackup(file: string, passphrase: string) {
  const archive = await decryptArchive(file, passphrase);
  const decoded = archive.payload;
  validateState(decoded.state);
  if (
    decoded.manifest?.schema !== 1 ||
    JSON.stringify(counts(decoded.state)) !==
      JSON.stringify(decoded.manifest.counts)
  )
    throw Error("Record counts do not match the manifest.");
  const files = validateFiles(decoded.state, decoded.files);
  return {
    state: decoded.state as State,
    files,
    created: archive.created,
    counts: { ...counts(decoded.state), attachments: files.length },
  };
}
/**
 * Every attachment named in the records must come with its bytes, of the stated type and size,
 * checked by content. Archives from before attachments existed simply carry none.
 */
export function validateFiles(state: State, raw: unknown): BackupFile[] {
  const list = z
    .array(
      z
        .object({
          id: z.string().min(1).max(100),
          type: z.enum(ATTACHMENT_TYPES),
          data: z
            .string()
            .max(Math.ceil((ATTACHMENT_LIMITS.fileBytes * 4) / 3) + 4),
        })
        .strict(),
    )
    .max(5000)
    .parse(raw ?? []);
  const byId = new Map(list.map((f) => [f.id, f]));
  if (byId.size !== list.length) throw Error("Duplicate attachment IDs.");
  const metas = state.transactions.flatMap((t) => t.attachments || []);
  let total = 0;
  for (const meta of metas) {
    const f = byId.get(meta.id);
    if (!f) throw Error("An attached file is missing from the backup.");
    const bytes = Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0));
    if (
      bytes.length !== meta.size ||
      sniffType(bytes) !== meta.type ||
      f.type !== meta.type
    )
      throw Error("An attached file in the backup is damaged.");
    total += bytes.length;
  }
  if (total > ATTACHMENT_LIMITS.workspaceBytes)
    throw Error("Attachments in the backup exceed the storage limit.");
  if (byId.size !== metas.length)
    throw Error("The backup contains files that no record uses.");
  return list;
}
export function counts(s: State) {
  return {
    accounts: s.accounts.length,
    methods: s.methods.length,
    categories: s.categories.length,
    transactions: s.transactions.length,
    rules: s.rules.length,
    occurrences: s.occurrences.length,
    budgets: s.budgets.length,
  };
}
const str = z.string().max(2000),
  ident = z.string().min(1).max(100),
  amt = z.number().int().safe(),
  date = z.string().refine(validDate);
const shape = z
  .object({
    version: z.literal(1),
    revision: z.number().int().nonnegative(),
    preferences: z
      .object({
        name: str,
        language: z.enum(["en", "ar"]),
        theme: z.enum(["light", "dark", "system"]),
        palette: z.enum(PALETTES).optional(),
        currency: z.string().refine((c) => CURRENCY_CODES.includes(c)),
        timezone: str,
        weekStart: str,
        onboarded: z.boolean(),
      })
      .strict(),
    accounts: z.array(
      z
        .object({
          id: ident,
          name: str,
          type: z.enum(["cash", "bank", "credit", "wallet"]),
          color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
          icon: str,
          archived: z.boolean(),
          // Read archives produced by the older account form; opening entries hold the balance.
          opening: z.number().int().nonnegative().optional(),
        })
        .strict(),
    ),
    methods: z.array(
      z
        .object({
          id: ident,
          name: str,
          accountId: ident,
          type: str,
          archived: z.boolean().optional(),
        })
        .strict(),
    ),
    categories: z.array(
      z
        .object({
          id: ident,
          name: str,
          nameAr: str,
          type: z.enum(["expense", "income"]),
          parentId: ident.nullable(),
          color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
          icon: str,
          archived: z.boolean(),
        })
        .strict(),
    ),
    transactions: z.array(
      z
        .object({
          id: ident,
          type: z.enum([
            "expense",
            "income",
            "transfer",
            "refund",
            "opening",
            "adjustment",
          ]),
          status: z.enum(["posted", "pending"]),
          date,
          amount: amt.positive().max(1e12),
          currency: str,
          accountId: ident,
          toAccountId: ident.optional(),
          categoryId: ident.optional(),
          paymentMethodId: ident.optional(),
          payee: str,
          notes: str,
          labels: z.array(str),
          originalId: ident.optional(),
          direction: z.enum(["increase", "decrease"]).optional(),
          ruleId: ident.optional(),
          attachments: z
            .array(
              z
                .object({
                  id: ident,
                  name: z.string().min(1).max(200),
                  type: z.enum(ATTACHMENT_TYPES),
                  size: z
                    .number()
                    .int()
                    .positive()
                    .max(ATTACHMENT_LIMITS.fileBytes),
                })
                .strict(),
            )
            .max(ATTACHMENT_LIMITS.perRecord)
            .optional(),
          entries: z
            .array(z.object({ accountId: ident, amount: amt }).strict())
            .length(2),
          version: z.number().int().positive(),
          trashed: z.boolean(),
          createdAt: str,
          updatedAt: str,
        })
        .strict(),
    ),
    rules: z.array(
      z
        .object({
          id: ident,
          name: str,
          amount: amt.positive(),
          type: z.enum(["expense", "income"]),
          accountId: ident,
          categoryId: ident,
          start: date,
          unit: z.enum(["day", "week", "month", "year"]),
          interval: z.number().int().min(1).max(365),
          auto: z.boolean(),
          paused: z.boolean(),
          end: date.optional(),
          count: z.number().int().positive().max(600).optional(),
          paymentMethodId: ident.optional(),
          effectiveFrom: date.optional(),
        })
        .strict(),
    ),
    occurrences: z.array(
      z
        .object({
          id: ident,
          ruleId: ident,
          due: date,
          status: z.enum(["scheduled", "posted", "skipped"]),
          transactionId: ident.optional(),
          snoozedUntil: date.optional(),
        })
        .strict(),
    ),
    budgets: z.array(
      z
        .object({
          id: ident,
          categoryId: ident.nullable(),
          amount: amt.positive(),
          month: z.string().regex(/^\d{4}-\d{2}$/),
        })
        .strict(),
    ),
    backupHistory: z.array(
      z.object({ id: ident, date: str, name: str, status: str }).strict(),
    ),
  })
  .strict();
export function validateState(raw: unknown): asserts raw is State {
  const s = shape.parse(raw);
  for (const account of (raw as State).accounts)
    delete (account as typeof account & { opening?: number }).opening;
  new Intl.DateTimeFormat("en", { timeZone: s.preferences.timezone });
  for (const list of [
    s.accounts,
    s.methods,
    s.categories,
    s.transactions,
    s.rules,
    s.occurrences,
    s.budgets,
  ])
    if (new Set(list.map((x) => x.id)).size !== list.length)
      throw Error("Duplicate record IDs.");
  const accounts = new Set(s.accounts.map((a) => a.id)),
    cats = new Map(s.categories.map((c) => [c.id, c]));
  for (const c of s.categories)
    if (c.parentId) {
      const p = cats.get(c.parentId);
      if (!p || p.parentId || p.id === c.id || p.type !== c.type)
        throw Error("Invalid category hierarchy.");
    }
  for (const m of s.methods)
    if (!accounts.has(m.accountId))
      throw Error("Payment method account is missing.");
  for (const t of s.transactions) {
    if (!accounts.has(t.accountId) || t.currency !== s.preferences.currency)
      throw Error(
        "Transaction references a missing account or invalid currency.",
      );
    const sign =
      ["expense", "transfer"].includes(t.type) ||
      (t.type === "adjustment" && t.direction === "decrease")
        ? -1
        : 1;
    const creditOpening =
      t.type === "opening" &&
      s.accounts.find((a) => a.id === t.accountId)?.type === "credit";
    const expected = t.amount * (creditOpening ? -1 : sign);
    if (
      t.entries[0].accountId !== t.accountId ||
      t.entries[0].amount !== expected ||
      t.entries[1].amount !== -expected ||
      t.entries[1].accountId !==
        (t.type === "transfer" ? t.toAccountId : `system:${t.type}`)
    )
      throw Error("Financial entries do not match the transaction.");
    if (
      t.type === "transfer" &&
      (!accounts.has(t.toAccountId || "") || t.toAccountId === t.accountId)
    )
      throw Error("Invalid transfer.");
    if (
      ["expense", "income", "refund"].includes(t.type) &&
      cats.get(t.categoryId || "")?.type !==
        (t.type === "income" ? "income" : "expense")
    )
      throw Error("Invalid transaction category.");
    if (
      t.paymentMethodId &&
      !s.methods.some(
        (m) => m.id === t.paymentMethodId && m.accountId === t.accountId,
      )
    )
      throw Error("Invalid payment method.");
    if (t.type === "refund") {
      const o = s.transactions.find(
        (o) => o.id === t.originalId && o.type === "expense",
      );
      if (
        !o ||
        o.categoryId !== t.categoryId ||
        o.accountId !== t.accountId ||
        (!t.trashed && o.trashed)
      )
        throw Error("Invalid refund linkage.");
      const total = s.transactions
        .filter(
          (r) => r.type === "refund" && !r.trashed && r.originalId === o.id,
        )
        .reduce((v, r) => v + r.amount, 0);
      if (total > o.amount)
        throw Error("Refunds exceed the original purchase.");
    }
  }
  for (const r of s.rules)
    if (
      !accounts.has(r.accountId) ||
      cats.get(r.categoryId)?.type !== r.type ||
      (r.paymentMethodId &&
        !s.methods.some(
          (m) => m.id === r.paymentMethodId && m.accountId === r.accountId,
        ))
    )
      throw Error("Invalid recurring rule.");
  const fileIds = new Set<string>();
  for (const t of s.transactions) {
    if (t.ruleId && !s.rules.some((r) => r.id === t.ruleId)) delete t.ruleId;
    for (const a of t.attachments || []) {
      if (fileIds.has(a.id)) throw Error("Duplicate attachment IDs.");
      fileIds.add(a.id);
    }
  }
  const slots = new Set();
  for (const o of s.occurrences) {
    const slot = o.ruleId + o.due;
    if (
      slots.has(slot) ||
      !s.rules.some((r) => r.id === o.ruleId) ||
      (o.transactionId && !s.transactions.some((t) => t.id === o.transactionId))
    )
      throw Error("Invalid occurrence.");
    slots.add(slot);
  }
  for (const b of s.budgets)
    if (b.categoryId && cats.get(b.categoryId)?.type !== "expense")
      throw Error("Invalid budget.");
}
export function csv(state: State, transactions = state.transactions) {
  const safe = (s: unknown) => {
    let v = String(s ?? "");
    if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  };
  return (
    "\uFEFF" +
    [
      [
        "Date",
        "Type",
        "Amount",
        "Currency",
        "Account",
        "Category",
        "Payee",
        "Notes",
        "Status",
        "Attachments",
      ],
      ...transactions
        .filter((t) => !t.trashed)
        .map((t) => [
          t.date,
          t.type,
          plainAmount(t.amount, t.currency),
          t.currency,
          state.accounts.find((a) => a.id === t.accountId)?.name,
          state.categories.find((c) => c.id === t.categoryId)?.name,
          t.payee,
          t.notes,
          t.status,
          (t.attachments || []).map((a) => a.name).join("; "),
        ]),
    ]
      .map((r) => r.map(safe).join(","))
      .join("\r\n")
  );
}
