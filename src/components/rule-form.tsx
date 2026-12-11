"use client";
import { useState } from "react";
import type { Rule, State } from "@/lib/model";
import { minor, today, plainAmount, dueDate, validDate } from "@/lib/finance";
import { Icon } from "./icon";
import { Callout } from "./callout";
import { FormShell } from "./manage-forms";

type T = (s: string) => string;
type Unit = Rule["unit"];

/** Human wording of a repeat schedule ("Every month", "Every 2 weeks"). */
export function scheduleText(t: T, rule: { unit: Unit; interval: number }) {
  const one = {
    day: "Every day",
    week: "Every week",
    month: "Every month",
    year: "Every year",
  }[rule.unit];
  const many = {
    day: "Every {n} days",
    week: "Every {n} weeks",
    month: "Every {n} months",
    year: "Every {n} years",
  }[rule.unit];
  return rule.interval === 1
    ? t(one)
    : t(many).replace("{n}", String(rule.interval));
}

/** The next `count` due dates of a schedule on or after `from`. */
export function nextDates(
  rule: Pick<
    Rule,
    "start" | "unit" | "interval" | "end" | "count" | "effectiveFrom"
  >,
  from: string,
  count = 3,
  resolved: string[] = [],
) {
  const out: string[] = [];
  if (!validDate(rule.start) || !validDate(from)) return out;
  for (let i = 0; i < (rule.count || 600) && out.length < count; i++) {
    const d = dueDate(
      {
        ...rule,
        id: "",
        name: "",
        amount: 1,
        type: "expense",
        accountId: "",
        categoryId: "",
        auto: false,
        paused: false,
      },
      i,
    );
    if (rule.end && d > rule.end) break;
    if (
      d >= from &&
      (!rule.effectiveFrom || d >= rule.effectiveFrom) &&
      !resolved.includes(d)
    )
      out.push(d);
  }
  return out;
}

/**
 * REC-01/02: create or edit a repeating expense or income. Editing changes upcoming dates only;
 * records already posted keep their amounts and dates.
 */
export function RuleForm({
  state,
  id,
  t,
  busy,
  submit,
  dateText,
}: {
  state: State;
  id?: string;
  t: T;
  busy: boolean;
  submit: (data: unknown) => Promise<boolean>;
  dateText: (d: string) => string;
}) {
  const rule = state.rules.find((r) => r.id === id);
  const currency = state.preferences.currency;
  const now = today(state.preferences.timezone);
  const [type, setType] = useState<"expense" | "income">(
    rule?.type || "expense",
  );
  const [account, setAccount] = useState(
    rule?.accountId || state.accounts.find((a) => !a.archived)?.id || "",
  );
  const [unit, setUnit] = useState<Unit>(rule?.unit || "month");
  const [interval, setInterval] = useState(rule?.interval || 1);
  const [start, setStart] = useState(rule?.start || now);
  const [end, setEnd] = useState(rule?.end || "");
  const name = (c: { name: string; nameAr: string }) =>
    state.preferences.language === "ar" ? c.nameAr || c.name : c.name;
  const cats = state.categories.filter(
    (c) => c.type === type && (!c.archived || c.id === rule?.categoryId),
  );
  const every = Math.max(1, Number(interval) || 1);
  const upcoming = nextDates(
    { start, unit, interval: every, end: end || undefined },
    rule ? now : start,
  );
  return (
    <FormShell
      className="rule-form"
      translateError={t}
      busy={busy}
      label={t(rule ? "Save changes" : "Create repeating record")}
      onSubmit={(f) => {
        const common = {
          type,
          name: f.get("name"),
          amount: minor(String(f.get("amount")), currency),
          accountId: account,
          categoryId: f.get("category"),
          paymentMethodId: String(f.get("method") || "") || undefined,
          unit,
          interval: every,
          auto: f.get("auto") === "on",
          end: end || undefined,
        };
        return submit(
          rule ? { id: rule.id, ...common } : { ...common, type, start },
        );
      }}
    >
      {rule && (
        <Callout tone="info" compact>
          {t(
            "Changes apply to upcoming dates. Records already posted keep their amount and date.",
          )}
        </Callout>
      )}
      <div className="entry-tabs" role="group" aria-label={t("Type")}>
        {(["expense", "income"] as const).map((v) => (
          <button
            type="button"
            key={v}
            className={type === v ? "active" : ""}
            aria-pressed={type === v}
            disabled={busy}
            onClick={() => setType(v)}
          >
            {t(v === "income" ? "Income" : "Expense")}
          </button>
        ))}
      </div>
      <label>
        {t("Name")}
        <input
          name="name"
          required
          maxLength={100}
          defaultValue={rule?.name}
          placeholder={t("For example: Rent, Gym, Salary")}
        />
      </label>
      <div className="form-grid">
        <label>
          {t("Amount")}
          <input
            name="amount"
            inputMode="decimal"
            required
            autoComplete="off"
            defaultValue={rule ? plainAmount(rule.amount, currency) : ""}
            placeholder="0.00"
          />
        </label>
        <label>
          {t("Category")}
          <select
            name="category"
            required
            defaultValue={rule?.type === type ? rule.categoryId : ""}
            key={type}
          >
            <option value="">{t("Choose category")}</option>
            {cats
              .filter((c) => !c.parentId)
              .map((p) => (
                <optgroup key={p.id} label={name(p)}>
                  <option value={p.id}>{name(p)}</option>
                  {cats
                    .filter((c) => c.parentId === p.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {name(p)} › {name(c)}
                      </option>
                    ))}
                </optgroup>
              ))}
          </select>
        </label>
        <label>
          {t("Account")}
          <select
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            required
          >
            {state.accounts
              .filter((a) => !a.archived || a.id === rule?.accountId)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t("Payment method")}
          <select
            name="method"
            key={account}
            defaultValue={rule?.paymentMethodId || ""}
          >
            <option value="">—</option>
            {state.methods
              .filter(
                (m) =>
                  m.accountId === account &&
                  (!m.archived || m.id === rule?.paymentMethodId),
              )
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t("Repeats")}
          <select
            name="unit"
            value={unit}
            onChange={(e) => setUnit(e.target.value as Unit)}
          >
            <option value="day">{t("Daily")}</option>
            <option value="week">{t("Weekly")}</option>
            <option value="month">{t("Monthly")}</option>
            <option value="year">{t("Yearly")}</option>
          </select>
        </label>
        <label>
          {t("Every")}
          <input
            name="interval"
            type="number"
            min={1}
            max={365}
            value={interval}
            onChange={(e) => setInterval(Number(e.target.value))}
            required
          />
        </label>
        <label>
          <span className="rule-date-label">{t("Starts")}</span>
          <input
            name="start"
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
            readOnly={!!rule}
          />
        </label>
        <label>
          <span className="rule-date-label">
            {t("Ends")} <small className="muted">{t("Optional")}</small>
          </span>
          <input
            name="end"
            type="date"
            min={start}
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
      </div>
      <label className="check-row">
        <input type="checkbox" name="auto" defaultChecked={rule?.auto} />
        <span>
          <strong>{t("Post automatically on the due date")}</strong>
          <small className="muted">
            {t("Off: each date waits in Plan for you to confirm or skip it.")}
          </small>
        </span>
      </label>
      <p className="schedule-preview" aria-live="polite">
        <Icon name="repeat" size={16} />
        <span>
          <strong>{scheduleText(t, { unit, interval: every })}</strong> ·{" "}
          {t("Next dates")}:{" "}
          {upcoming.length
            ? upcoming.map((d) => dateText(d)).join(" · ")
            : t("None (the schedule has ended)")}
          {unit === "month" && Number(start.slice(8)) > 28 && (
            <> · {t("In shorter months it falls on the last day.")}</>
          )}
          {unit === "year" && start.slice(5) === "02-29" && (
            <> · {t("In non-leap years, February 29 falls on February 28.")}</>
          )}
        </span>
      </p>
    </FormShell>
  );
}
