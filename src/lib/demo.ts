import type { State } from "./model";
import { makeTransaction, upgradeState } from "./finance";
export function emptyState(name = "Your workspace"): State {
  return upgradeState({
    version: 1,
    revision: 0,
    preferences: {
      name,
      language: "en",
      theme: "system",
      currency: "EGP",
      timezone: "Africa/Cairo",
      weekStart: "monday",
      onboarded: false,
    },
    accounts: [],
    methods: [],
    categories: [
      ["food", "Food & dining", "الطعام والمطاعم", "utensils", "#568e7c"],
      ["transport", "Transport", "المواصلات", "car", "#e8b467"],
      ["housing", "Housing", "السكن", "home", "#8c9ad6"],
      ["shopping", "Shopping", "التسوق", "shopping", "#d58d92"],
      ["health", "Health", "الصحة", "heart", "#88a99d"],
      ["utilities", "Utilities", "المرافق", "zap", "#c4a576"],
      ["entertainment", "Entertainment", "الترفيه", "play", "#a895bf"],
      ["uncategorized", "Uncategorized", "غير مصنف", "grid", "#8a9490"],
      ["salary", "Salary", "الراتب", "briefcase", "#568e7c"],
      ["freelance", "Freelance", "عمل حر", "laptop", "#8c9ad6"],
      ["gifts", "Gifts", "هدايا", "gift", "#e8b467"],
      ["other", "Other income", "دخل آخر", "plus", "#8a9490"],
    ]
      .map((c, i) => ({
        id: c[0],
        name: c[1],
        nameAr: c[2],
        icon: c[3],
        color: c[4],
        type: (i < 8 ? "expense" : "income") as "expense" | "income",
        parentId: null as string | null,
        archived: false,
      }))
      .concat(
        // Editable starter subcategories (one level under a main category).
        [
          ["groceries", "Groceries", "البقالة", "shopping", "#568e7c", "food"],
          ["dining-out", "Dining out", "المطاعم", "coffee", "#6fa592", "food"],
          ["fuel", "Fuel", "الوقود", "fuel", "#e8b467", "transport"],
          [
            "rides",
            "Rides & taxis",
            "التنقل والتاكسي",
            "car",
            "#d9a65a",
            "transport",
          ],
          [
            "internet",
            "Internet & phone",
            "الإنترنت والهاتف",
            "phone",
            "#c4a576",
            "utilities",
          ],
          [
            "electricity",
            "Electricity",
            "الكهرباء",
            "zap",
            "#b8995f",
            "utilities",
          ],
        ].map((c) => ({
          id: c[0],
          name: c[1],
          nameAr: c[2],
          icon: c[3],
          color: c[4],
          type: "expense" as const,
          parentId: c[5],
          archived: false,
        })),
      ),
    transactions: [],
    rules: [],
    occurrences: [],
    budgets: [],
    backupHistory: [],
  });
}
/** Upgrade saved demos once without replacing edits or resurrecting later deletions. */
export function restoreDemoState(
  raw: string | null,
  repeatsMigrated = false,
): State {
  if (!raw) return demoState();
  const saved = upgradeState(JSON.parse(raw));
  if (!repeatsMigrated) {
    const sample = demoState();
    for (const rule of sample.rules) {
      if (
        !saved.rules.some((r) => r.id === rule.id) &&
        saved.accounts.some((a) => a.id === rule.accountId && !a.archived) &&
        saved.categories.some((c) => c.id === rule.categoryId && !c.archived)
      )
        saved.rules.push(rule);
    }
    for (const occurrence of sample.occurrences) {
      if (
        saved.rules.some((r) => r.id === occurrence.ruleId) &&
        saved.transactions.some((t) => t.id === occurrence.transactionId) &&
        !saved.occurrences.some((o) => o.id === occurrence.id)
      )
        saved.occurrences.push(occurrence);
    }
  }
  return saved;
}

export function demoState(): State {
  const s = emptyState("Alex");
  s.preferences.onboarded = true;
  s.accounts = [
    {
      id: "bank",
      name: "Everyday account",
      type: "bank",
      color: "#326e60",
      icon: "landmark",
      archived: false,
    },
    {
      id: "cash",
      name: "Cash wallet",
      type: "cash",
      color: "#b78b51",
      icon: "wallet",
      archived: false,
    },
    {
      id: "card",
      name: "Credit card",
      type: "credit",
      color: "#7e86b4",
      icon: "credit",
      archived: false,
    },
  ];
  s.methods = [
    { id: "debit", name: "Debit card", accountId: "bank", type: "debit" },
    { id: "cash-method", name: "Cash", accountId: "cash", type: "cash" },
    {
      id: "credit-method",
      name: "Credit card",
      accountId: "card",
      type: "credit",
    },
  ];
  const add = (
    type: Parameters<typeof makeTransaction>[1]["type"],
    amount: number,
    date: string,
    accountId: string,
    payee: string,
    categoryId?: string,
    toAccountId?: string,
  ) => {
    const t = makeTransaction(s, {
      type,
      amount: amount * 100,
      date,
      accountId,
      payee,
      categoryId,
      toAccountId,
      paymentMethodId:
        accountId === "bank"
          ? "debit"
          : accountId === "card"
            ? "credit-method"
            : "cash-method",
    });
    t.id = `demo-tx-${s.transactions.length + 1}`;
    t.createdAt = t.date + "T12:00:00.000Z";
    t.updatedAt = t.createdAt;
    s.transactions.push(t);
    return t;
  };
  add("opening", 56200, "2026-11-01", "bank", "Opening balance");
  add("opening", 2400, "2026-11-01", "cash", "Opening balance");
  add("income", 32000, "2026-12-01", "bank", "Monthly salary", "salary");
  add("income", 6000, "2026-12-04", "bank", "Website project", "freelance");
  add("expense", 6500, "2026-12-01", "bank", "December rent", "housing");
  add("expense", 1250, "2026-12-02", "bank", "Weekly groceries", "groceries");
  add("expense", 890, "2026-12-03", "card", "Winter essentials", "shopping");
  add("expense", 450, "2026-12-04", "bank", "Internet & phone", "internet");
  add("expense", 680, "2026-12-05", "bank", "Family dinner", "dining-out");
  add("expense", 350, "2026-12-06", "cash", "Fuel & parking", "fuel");
  add(
    "expense",
    299,
    "2026-12-06",
    "card",
    "Music subscription",
    "entertainment",
  );
  add("expense", 175, "2026-12-07", "cash", "Morning coffee", "food");
  add("expense", 420, "2026-12-07", "bank", "Pharmacy", "health");
  add("expense", 865, "2026-12-08", "bank", "Fresh market", "food");
  add("expense", 185, "2026-12-09", "bank", "Lunch at work", "food");
  add("expense", 86, "2026-12-09", "cash", "Ride home", "rides");
  add(
    "expense",
    12000,
    "2026-11-10",
    "bank",
    "Previous month spending",
    "housing",
  );
  s.budgets = [
    { id: "b1", categoryId: "food", amount: 500000, month: "2026-12" },
    { id: "b2", categoryId: "transport", amount: 180000, month: "2026-12" },
    { id: "b3", categoryId: "shopping", amount: 250000, month: "2026-12" },
    { id: "b4", categoryId: null, amount: 1800000, month: "2026-12" },
  ];
  s.rules = [
    {
      id: "rent",
      name: "Monthly rent",
      amount: 650000,
      type: "expense",
      accountId: "bank",
      categoryId: "housing",
      start: "2026-12-01",
      unit: "month",
      interval: 1,
      auto: false,
      paused: false,
    },
    {
      id: "internet",
      name: "Internet subscription",
      amount: 45000,
      type: "expense",
      accountId: "bank",
      categoryId: "utilities",
      start: "2026-12-15",
      unit: "month",
      interval: 1,
      auto: false,
      paused: false,
    },
    {
      id: "salary-rule",
      name: "Monthly salary",
      amount: 3200000,
      type: "income",
      accountId: "bank",
      categoryId: "salary",
      start: "2027-01-01",
      unit: "month",
      interval: 1,
      auto: false,
      paused: false,
    },
  ];
  s.occurrences = [
    {
      id: "rent:2026-12-01",
      ruleId: "rent",
      due: "2026-12-01",
      status: "posted",
      transactionId: s.transactions.find((t) => t.payee === "December rent")!
        .id,
    },
  ];
  return s;
}
