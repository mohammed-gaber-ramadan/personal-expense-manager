export type Kind =
  "expense" | "income" | "transfer" | "refund" | "opening" | "adjustment";
export interface Account {
  id: string;
  name: string;
  type: "cash" | "bank" | "credit" | "wallet";
  color: string;
  icon: string;
  archived: boolean;
}
export interface Category {
  id: string;
  name: string;
  nameAr: string;
  type: "expense" | "income";
  parentId: string | null;
  color: string;
  icon: string;
  archived: boolean;
}
export const METHOD_TYPES = [
  "cash",
  "debit",
  "credit",
  "transfer",
  "wallet",
  "custom",
] as const;
export interface PaymentMethod {
  id: string;
  name: string;
  accountId: string;
  type: string;
  archived?: boolean;
}
export interface Entry {
  accountId: string;
  amount: number;
}
export interface Transaction {
  id: string;
  type: Kind;
  status: "posted" | "pending";
  date: string;
  amount: number;
  currency: string;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  paymentMethodId?: string;
  payee: string;
  notes: string;
  labels: string[];
  originalId?: string;
  /** Balance adjustments only: whether the account balance goes up or down. */
  direction?: "increase" | "decrease";
  entries: Entry[];
  version: number;
  trashed: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface Rule {
  id: string;
  name: string;
  amount: number;
  type: "expense" | "income";
  accountId: string;
  categoryId: string;
  start: string;
  unit: "day" | "week" | "month" | "year";
  interval: number;
  auto: boolean;
  paused: boolean;
  end?: string;
  count?: number;
}
export interface Occurrence {
  id: string;
  ruleId: string;
  due: string;
  status: "scheduled" | "posted" | "skipped";
  transactionId?: string;
  snoozedUntil?: string;
}
export interface Budget {
  id: string;
  categoryId: string | null;
  amount: number;
  month: string;
}
export interface Preferences {
  name: string;
  language: "en" | "ar";
  theme: "light" | "dark" | "system";
  /** Colour theme saved with the profile; missing means "evergreen". */
  palette?: Palette;
  currency: string;
  timezone: string;
  weekStart: string;
  onboarded: boolean;
}
export interface State {
  version: 1;
  revision: number;
  preferences: Preferences;
  accounts: Account[];
  methods: PaymentMethod[];
  categories: Category[];
  transactions: Transaction[];
  rules: Rule[];
  occurrences: Occurrence[];
  budgets: Budget[];
  backupHistory: { id: string; date: string; name: string; status: string }[];
}
export { CURRENCY_CODES as CURRENCIES } from "./finance";
/** Colour themes; each has a light and a dark layout. Evergreen is the default. */
export const PALETTES = [
  "evergreen",
  "ocean",
  "indigo",
  "amber",
  "graphite",
  "rose",
] as const;
export type Palette = (typeof PALETTES)[number];
