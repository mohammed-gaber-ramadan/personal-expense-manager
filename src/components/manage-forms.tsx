"use client";
import { useState } from "react";
import type { State } from "@/lib/model";
import { METHOD_TYPES } from "@/lib/model";
import { balance, minor, today } from "@/lib/finance";
import { Icon, PICKER_ICONS } from "./icon";
import { Callout } from "./callout";

type T = (s: string) => string;
type Submit = (data: unknown) => Promise<boolean>;

/** Shared icon + colour picker: every account and category gets a clear icon and an accessible colour. */
export function LookPicker({
  t,
  color,
  icon,
}: {
  t: T;
  color: string;
  icon: string;
}) {
  const [chosen, setChosen] = useState(icon || "grid");
  return (
    <div className="look-picker">
      <label className="color-field">
        {t("Color")}
        <input name="color" type="color" defaultValue={color} />
      </label>
      <fieldset className="icon-picker">
        <legend>{t("Icon")}</legend>
        <input type="hidden" name="icon" value={chosen} />
        <div role="radiogroup" aria-label={t("Icon")}>
          {PICKER_ICONS.map((name) => (
            <button
              type="button"
              role="radio"
              aria-checked={chosen === name}
              aria-label={name}
              title={name}
              key={name}
              className={chosen === name ? "active" : ""}
              onClick={() => setChosen(name)}
            >
              <Icon name={name} size={18} />
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

export function FormShell({
  children,
  onSubmit,
  busy,
  label,
  danger,
  className,
  translateError,
}: {
  children: React.ReactNode;
  onSubmit: (f: FormData) => Promise<unknown>;
  busy: boolean;
  label: string;
  danger?: boolean;
  className?: string;
  translateError?: T;
}) {
  const [error, setError] = useState("");
  return (
    <form
      className={"entry-form" + (className ? " " + className : "")}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setError("");
        try {
          await onSubmit(new FormData(e.currentTarget));
        } catch (err) {
          setError((err as Error).message);
        }
      }}
    >
      {children}
      {error && (
        <Callout tone="error" compact>
          {translateError ? translateError(error) : error}
        </Callout>
      )}
      <button
        className={"button full " + (danger ? "danger" : "primary")}
        disabled={busy}
      >
        <Icon name="check" size={17} />
        {label}
      </button>
    </form>
  );
}

export function AccountForm({
  state,
  id,
  t,
  busy,
  submit,
}: {
  state: State;
  id?: string;
  t: T;
  busy: boolean;
  submit: Submit;
}) {
  const a = state.accounts.find((x) => x.id === id);
  return (
    <FormShell
      busy={busy}
      label={t(a ? "Save account" : "Create account")}
      onSubmit={(f) =>
        submit({
          id: a?.id,
          name: f.get("name"),
          type: a?.type || f.get("type"),
          color: f.get("color"),
          icon: f.get("icon"),
          opening:
            !a && String(f.get("opening") || "").trim()
              ? minor(String(f.get("opening")), state.preferences.currency)
              : 0,
        })
      }
    >
      <label>
        {t("Name")}
        <input
          name="name"
          required
          maxLength={100}
          autoFocus
          defaultValue={a?.name}
        />
      </label>
      <label>
        {t("Type")}
        <select name="type" defaultValue={a?.type || "cash"} disabled={!!a}>
          {[
            ["cash", "Cash"],
            ["bank", "Bank"],
            ["credit", "Credit card"],
            ["wallet", "E-wallet"],
          ].map(([v, l]) => (
            <option value={v} key={v}>
              {t(l)}
            </option>
          ))}
        </select>
        {a && (
          <small className="muted">
            {t("Account type cannot change after creation.")}
          </small>
        )}
      </label>
      {!a && (
        <label>
          {t("Opening balance")}
          <input
            name="opening"
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
          />
          <small className="muted">
            {t("For a credit card, enter the amount you currently owe.")}
          </small>
        </label>
      )}
      <LookPicker
        t={t}
        color={a?.color || "#568e7c"}
        icon={a?.icon || "wallet"}
      />
    </FormShell>
  );
}

export function AdjustForm({
  state,
  id,
  t,
  busy,
  submit,
  fmt,
}: {
  state: State;
  id: string;
  t: T;
  busy: boolean;
  submit: Submit;
  fmt: (n: number) => string;
}) {
  const a = state.accounts.find((x) => x.id === id)!;
  const current = a.type === "credit" ? -balance(state, a) : balance(state, a);
  return (
    <FormShell
      busy={busy}
      label={t("Record adjustment")}
      onSubmit={(f) => {
        const raw = String(f.get("target")).trim();
        const negative = raw.startsWith("-") || raw.startsWith("−");
        const cleaned = raw.replace(/^[-−]/, "");
        // A balance of zero is a valid target (for example a card paid off).
        const value = /^[0٠]*([.٫][0٠]*)?$/.test(cleaned)
          ? 0
          : minor(cleaned, state.preferences.currency);
        return submit({
          accountId: a.id,
          target: negative ? -value : value,
          date: f.get("date"),
          notes: f.get("notes"),
        });
      }}
    >
      <p className="muted">
        {t("Current recorded balance")}: <bdi>{fmt(current)}</bdi>.{" "}
        {t(
          "An adjustment records the difference without counting it as income or spending.",
        )}
      </p>
      <label className="amount-label">
        {t(a.type === "credit" ? "Amount owed now" : "Actual balance now")}
        <div className="amount-input">
          <span>{state.preferences.currency}</span>
          <input
            name="target"
            inputMode="decimal"
            required
            autoFocus
            autoComplete="off"
            placeholder="0.00"
          />
        </div>
      </label>
      <label>
        {t("Date")}
        <input
          name="date"
          type="date"
          required
          defaultValue={today(state.preferences.timezone)}
        />
      </label>
      <label>
        {t("Notes")}
        <input name="notes" maxLength={2000} placeholder={t("Optional")} />
      </label>
    </FormShell>
  );
}

export function MethodForm({
  state,
  id,
  accountId,
  t,
  busy,
  submit,
}: {
  state: State;
  id?: string;
  accountId?: string;
  t: T;
  busy: boolean;
  submit: Submit;
}) {
  const m = state.methods.find((x) => x.id === id);
  const [account, setAccount] = useState(m?.accountId || accountId || "");
  const type = state.accounts.find((a) => a.id === account)?.type;
  const allowed = METHOD_TYPES.filter((v) =>
    type === "credit"
      ? v === "credit"
      : v !== "credit" && (v !== "cash" || type === "cash"),
  );
  const labels: Record<string, string> = {
    cash: "Cash",
    debit: "Debit card",
    credit: "Credit card",
    transfer: "Bank transfer",
    wallet: "E-wallet",
    custom: "Custom",
  };
  return (
    <FormShell
      busy={busy}
      label={t(m ? "Save payment method" : "Add payment method")}
      onSubmit={(f) =>
        submit({
          id: m?.id,
          name: f.get("name"),
          accountId: account,
          type: f.get("type"),
        })
      }
    >
      <label>
        {t("Name")}
        <input
          name="name"
          required
          maxLength={100}
          autoFocus
          defaultValue={m?.name}
          placeholder="Visa •••• 4242"
        />
      </label>
      <label>
        {t("Account that changes balance")}
        <select
          value={account}
          onChange={(e) => setAccount(e.target.value)}
          required
        >
          <option value="">{t("Choose account")}</option>
          {state.accounts
            .filter((a) => !a.archived)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        {t("How you pay")}
        <select name="type" key={account} defaultValue={m?.type || allowed[0]}>
          {allowed.map((v) => (
            <option key={v} value={v}>
              {t(labels[v])}
            </option>
          ))}
        </select>
      </label>
      <p className="muted">
        {t(
          "A card purchase reduces only the account above, so it is never deducted twice.",
        )}
      </p>
    </FormShell>
  );
}

export function CategoryForm({
  state,
  id,
  type: initialType,
  t,
  busy,
  submit,
}: {
  state: State;
  id?: string;
  type: "expense" | "income";
  t: T;
  busy: boolean;
  submit: Submit;
}) {
  const c = state.categories.find((x) => x.id === id);
  const [type, setType] = useState<"expense" | "income">(
    c?.type || initialType,
  );
  const hasChildren = !!c && state.categories.some((o) => o.parentId === c.id);
  return (
    <FormShell
      busy={busy}
      label={t(c ? "Save category" : "Create category")}
      onSubmit={(f) =>
        submit({
          id: c?.id,
          name: f.get("name"),
          nameAr: f.get("nameAr") || "",
          type,
          parentId: f.get("parent") || null,
          color: f.get("color"),
          icon: f.get("icon"),
        })
      }
    >
      <label>
        {t("Type")}
        <select
          value={type}
          disabled={!!c}
          onChange={(e) => setType(e.target.value as "expense")}
        >
          <option value="expense">{t("Expense")}</option>
          <option value="income">{t("Income")}</option>
        </select>
      </label>
      <label>
        {t("Name")}
        <input
          name="name"
          required
          maxLength={100}
          autoFocus
          defaultValue={c?.name}
        />
      </label>
      <label>
        <span lang="ar" dir="rtl">
          الاسم بالعربية
        </span>{" "}
        · {t("Optional")}
        <input
          name="nameAr"
          maxLength={100}
          dir="auto"
          defaultValue={c?.nameAr}
        />
      </label>
      <label>
        {t("Parent category")}
        <select
          name="parent"
          defaultValue={c?.parentId || ""}
          disabled={hasChildren}
          key={type}
        >
          <option value="">{t("None (top level)")}</option>
          {state.categories
            .filter(
              (p) =>
                p.type === type && !p.parentId && !p.archived && p.id !== c?.id,
            )
            .map((p) => (
              <option key={p.id} value={p.id}>
                {state.preferences.language === "ar"
                  ? p.nameAr || p.name
                  : p.name}
              </option>
            ))}
        </select>
        {hasChildren && (
          <small className="muted">
            {t("Has subcategories, so it stays at the top level.")}
          </small>
        )}
      </label>
      <LookPicker
        t={t}
        color={c?.color || "#568e7c"}
        icon={c?.icon || "grid"}
      />
    </FormShell>
  );
}

export function ReassignForm({
  state,
  id,
  t,
  busy,
  submit,
}: {
  state: State;
  id: string;
  t: T;
  busy: boolean;
  submit: Submit;
}) {
  const c = state.categories.find((x) => x.id === id)!;
  const used = state.transactions.filter((x) => x.categoryId === id).length;
  const rules = state.rules.filter((r) => r.categoryId === id).length;
  const name = (x: { name: string; nameAr: string }) =>
    state.preferences.language === "ar" ? x.nameAr || x.name : x.name;
  return (
    <FormShell
      busy={busy}
      danger
      label={t("Move records and archive")}
      onSubmit={(f) => submit({ from: id, to: f.get("to") })}
    >
      <p>
        <strong>{name(c)}</strong> · {used} {t("records")} · {rules}{" "}
        {t("recurring rules")}
      </p>
      <p className="muted">
        {t(
          "Records, recurring rules and budgets move to the category you choose. Totals for every period stay the same. The archived category stays available for restore.",
        )}
      </p>
      <label>
        {t("Move to")}
        <select
          name="to"
          required
          defaultValue={
            c.type === "income" ? "uncategorized-income" : "uncategorized"
          }
        >
          {state.categories
            .filter((o) => o.type === c.type && !o.archived && o.id !== c.id)
            .map((o) => (
              <option key={o.id} value={o.id}>
                {o.parentId ? "↳ " : ""}
                {name(o)}
              </option>
            ))}
        </select>
      </label>
    </FormShell>
  );
}
