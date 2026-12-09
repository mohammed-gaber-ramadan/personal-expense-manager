"use client";
import { useEffect, useRef, useState } from "react";
import type { State, Transaction, Kind } from "@/lib/model";
import { demoState } from "@/lib/demo";
import {
  money,
  totals,
  balance,
  categoryUsage,
  minor,
  occurrences,
  timeSeries,
  monthEnd,
  today,
} from "@/lib/finance";
import { applyAction } from "@/lib/actions";
import { translate } from "@/lib/i18n";
import { encryptBackup, decryptBackup, csv } from "@/lib/backup";
import { Icon } from "./icon";
import { APP_NAME } from "@/lib/config";
type View =
  | "overview"
  | "transactions"
  | "plan"
  | "accounts"
  | "categories"
  | "reports"
  | "backups"
  | "settings";
const nav: View[] = [
  "overview",
  "transactions",
  "plan",
  "accounts",
  "categories",
  "reports",
  "backups",
  "settings",
];
const title = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);
function download(text: string, name: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function MoneyApp() {
  const [state, setState] = useState<State | null>(null),
    [mode, setMode] = useState<"loading" | "demo" | "server" | "guest">(
      "loading",
    ),
    [view, setView] = useState<View>("overview"),
    [period, setPeriod] = useState("month"),
    [month, setMonth] = useState("2026-12"),
    [range, setRange] = useState({ from: "2026-12-01", to: "2026-12-31" }),
    [modal, setModal] = useState<string | null>(null),
    [editing, setEditing] = useState<Transaction | undefined>(),
    [search, setSearch] = useState(""),
    [type, setType] = useState("all"),
    [accountFilter, setAccountFilter] = useState("all"),
    [categoryFilter, setCategoryFilter] = useState("all"),
    [status, setStatus] = useState("all"),
    [toast, setToast] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [more, setMore] = useState(false),
    [offline, setOffline] = useState(false),
    [limit, setLimit] = useState(20),
    [preview, setPreview] = useState<{
      created: string;
      counts: Record<string, number>;
      currency: string;
    } | null>(null),
    [backupFile, setBackupFile] = useState(""),
    [backupName, setBackupName] = useState(""),
    [pass, setPass] = useState(""),
    [restoreConfirm, setRestoreConfirm] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const v = params.get("view");
    if (nav.includes(v as View)) setView(v as View);
    if (params.get("category")) setCategoryFilter(params.get("category")!);
    if (params.get("type")) setType(params.get("type")!);
    if (params.get("month")) setMonth(params.get("month")!);
    const loadDemo = () => {
      try {
        const raw = localStorage.getItem("pem-demo-v1");
        setState(raw ? JSON.parse(raw) : demoState());
      } catch {
        setState(demoState());
      }
      setMode("demo");
    };
    if (params.get("demo") === "1" || location.pathname.includes("/preview"))
      loadDemo();
    else
      fetch("/api/workspace/", { cache: "no-store" })
        .then(async (r) => {
          const content = r.headers.get("content-type") || "";
          if (!content.includes("application/json")) return loadDemo();
          if (r.status === 401) {
            setMode("guest");
            return;
          }
          if (!r.ok) throw Error("Unable to load your workspace.");
          const body = await r.json();
          setState(body.state);
          setMonth(today(body.state.preferences.timezone).slice(0, 7));
          setMode("server");
          if (!body.state.preferences.onboarded) setModal("onboarding");
        })
        .catch(() => {
          if (location.port && location.port !== "3000") loadDemo();
          else {
            setMode("guest");
            setError(
              "The server could not be reached. Retry when you are connected.",
            );
          }
        });
    const on = () => setOffline(!navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  useEffect(() => {
    if (!state) return;
    const p = state.preferences;
    document.documentElement.lang = p.language;
    document.documentElement.dir = p.language === "ar" ? "rtl" : "ltr";
    const apply = () =>
      (document.documentElement.dataset.theme =
        p.theme === "system"
          ? matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light"
          : p.theme);
    apply();
    localStorage.setItem(
      "pem-display",
      JSON.stringify({ theme: p.theme, language: p.language }),
    );
    const m = matchMedia("(prefers-color-scheme: dark)");
    m.addEventListener("change", apply);
    return () => m.removeEventListener("change", apply);
  }, [state?.preferences.language, state?.preferences.theme]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setModal(null);
        setMore(false);
      }
      if (
        e.key === "n" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (e.target as HTMLElement)?.tagName,
        )
      ) {
        e.preventDefault();
        setEditing(undefined);
        setModal("transaction");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const lang = state?.preferences.language || "en",
    t = (s: string) => translate(s, lang),
    fmt = (n: number) => money(n, state?.preferences.currency || "EGP", lang),
    catName = (id?: string) => {
      const c = state?.categories.find((c) => c.id === id);
      return c
        ? lang === "ar"
          ? c.nameAr || c.name
          : c.name
        : t("Uncategorized");
    };
  async function act(action: string, data: unknown, close = true) {
    if (!state || lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      let next: State;
      if (mode === "demo") {
        next = applyAction(structuredClone(state), action, data);
        next.revision++;
        localStorage.setItem("pem-demo-v1", JSON.stringify(next));
      } else {
        const r = await fetch("/api/workspace/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            data,
            revision: state.revision,
            key: crypto.randomUUID(),
          }),
        });
        const body = await r.json();
        if (!r.ok) throw Error(body.error);
        next = body.state;
      }
      setState(next);
      if (close) setModal(null);
      setToast(t("Saved successfully"));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
      return false;
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  function go(
    v: View,
    filters?: { category?: string; type?: string; account?: string },
  ) {
    setView(v);
    setMore(false);
    setLimit(20);
    const p = new URLSearchParams({ view: v, month });
    if (mode === "demo") p.set("demo", "1");
    if (filters?.category) {
      setCategoryFilter(filters.category);
      p.set("category", filters.category);
    }
    if (filters?.type) {
      setType(filters.type);
      p.set("type", filters.type);
    }
    if (filters?.account) setAccountFilter(filters.account);
    history.replaceState(null, "", "?" + p);
  }
  function startDemo() {
    setState(demoState());
    setMode("demo");
    history.replaceState(null, "", "?demo=1");
  }
  if (mode === "loading")
    return (
      <div className="loading-screen">
        <span className="brand-mark">
          <Icon name="brand" size={28} />
        </span>
        <h2>{APP_NAME}</h2>
        <div className="loader" />
        <p>Getting your workspace ready…</p>
      </div>
    );
  if (mode === "guest" || !state)
    return (
      <main className="welcome">
        <div className="welcome-nav">
          <a href="/welcome/" className="brand">
            <span className="brand-mark">
              <Icon name="brand" />
            </span>
            {APP_NAME}
          </a>
          <a className="button" href="/signin/">
            Sign in <Icon name="arrow" size={16} />
          </a>
        </div>
        <section className="welcome-hero">
          <span className="eyebrow">A LITTLE CLARITY GOES A LONG WAY</span>
          <h1>
            Your money.
            <br />A calmer perspective.
          </h1>
          <p>
            Make sense of everyday spending, plan for what’s next, and give your
            money a place to call home.
          </p>
          <div className="hero-actions">
            <a href="/signup/" className="button primary">
              Create your free workspace <Icon name="arrow" size={17} />
            </a>
            <button className="button" onClick={startDemo}>
              Explore the demo
            </button>
          </div>
          {error && (
            <p role="alert">
              {error} <button onClick={() => location.reload()}>Retry</button>
            </p>
          )}
          <small>
            English & العربية · Light & dark · Your data, always yours
          </small>
        </section>
        <div className="welcome-features">
          {[
            [
              "wallet",
              "Everyday, effortless",
              "Capture a purchase while it’s still fresh.",
            ],
            [
              "plan",
              "A little further ahead",
              "Make space for bills, budgets, and your goals.",
            ],
            [
              "shield",
              "A safer money story",
              "Take an encrypted copy wherever life takes you.",
            ],
          ].map(([icon, name, sub]) => (
            <article className="panel" key={name}>
              <Icon name={icon} />
              <h3>{name}</h3>
              <p>{sub}</p>
            </article>
          ))}
        </div>
      </main>
    );
  const p = state.preferences;
  const current = today(p.timezone);
  let from = month + "-01",
    to = monthEnd(month);
  if (period === "last") {
    const d = new Date(month + "-01T12:00:00Z");
    d.setUTCMonth(d.getUTCMonth() - 1);
    from = d.toISOString().slice(0, 7) + "-01";
    to = monthEnd(d.toISOString().slice(0, 7));
  }
  if (period === "year") {
    from = month.slice(0, 4) + "-01-01";
    to = month.slice(0, 4) + "-12-31";
  }
  if (period === "today") from = to = current;
  if (period === "custom") {
    from = range.from;
    to = range.to;
  }
  const total = totals(state, from, to),
    activeAccounts = state.accounts.filter((a) => !a.archived),
    activeCats = state.categories.filter((c) => !c.archived),
    monthName = new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(month + "-01T12:00:00Z"));
  const transactions = state.transactions
    .filter(
      (x) =>
        (status === "trash" ? x.trashed : !x.trashed) &&
        x.date >= from &&
        x.date <= to &&
        (type === "all" || x.type === type) &&
        (accountFilter === "all" ||
          x.accountId === accountFilter ||
          x.toAccountId === accountFilter) &&
        (categoryFilter === "all" ||
          x.categoryId === categoryFilter ||
          state.categories.find((c) => c.id === x.categoryId)?.parentId ===
            categoryFilter) &&
        (["all", "trash"].includes(status) || x.status === status) &&
        `${x.payee} ${x.notes} ${catName(x.categoryId)} ${x.labels.join(" ")} ${x.amount / 100}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    );
  const breakdown = state.categories
    .filter((c) => c.type === "expense" && !c.parentId)
    .map((c) => ({ ...c, used: categoryUsage(state, c.id, from, to) }))
    .filter((c) => c.used > 0)
    .sort((a, b) => b.used - a.used);
  const upcoming = occurrences(
    state,
    new Date(new Date(current + "T12:00:00Z").getTime() + 30 * 86400000)
      .toISOString()
      .slice(0, 10),
  ).filter((o) => o.status === "scheduled");
  const overall = state.budgets.find((b) => !b.categoryId && b.month === month);
  const notification = () => {
    setEditing(undefined);
    setModal("transaction");
    setError("");
  };
  const row = (tx: Transaction) => (
    <button
      key={tx.id}
      className="transaction-row"
      onClick={() => {
        setEditing(tx);
        setModal("detail");
        setError("");
      }}
    >
      <span
        className="category-icon"
        style={
          {
            "--cat-color":
              state.categories.find((c) => c.id === tx.categoryId)?.color ||
              "#749c8c",
          } as React.CSSProperties
        }
      >
        <Icon
          name={
            state.categories.find((c) => c.id === tx.categoryId)?.icon ||
            tx.type
          }
        />
      </span>
      <span className="transaction-name">
        <strong>{tx.payee || t(title(tx.type))}</strong>
        <small>
          {catName(tx.categoryId)} <span>·</span>{" "}
          {state.accounts.find((a) => a.id === tx.accountId)?.name}
        </small>
      </span>
      <span className="transaction-date">
        {new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        }).format(new Date(tx.date + "T12:00:00Z"))}
      </span>
      <span
        className={
          "transaction-amount " +
          (["income", "refund"].includes(tx.type) ? "positive" : "")
        }
      >
        <bdi>
          {["income", "refund"].includes(tx.type)
            ? "+"
            : tx.type === "expense"
              ? "−"
              : ""}
          {fmt(tx.amount)}
        </bdi>
        <small>
          {tx.status === "pending" ? t("Pending") : t(title(tx.type))}
        </small>
      </span>
      <Icon name="right" size={15} />
    </button>
  );
  const budgetCard = (b: State["budgets"][number]) => {
    const used = categoryUsage(
        state,
        b.categoryId,
        month + "-01",
        month + "-31",
      ),
      percent = Math.round((used * 100) / b.amount),
      category = state.categories.find((c) => c.id === b.categoryId);
    return (
      <div className="budget-row" key={b.id}>
        <div className="budget-label">
          <span
            className="dot"
            style={{ background: category?.color || "var(--primary)" }}
          />
          <strong>
            {b.categoryId ? catName(b.categoryId) : t("Overall budget")}
          </strong>
          <span>{percent}%</span>
        </div>
        <div className={"progress " + (percent > 100 ? "over" : "")}>
          <i
            style={{
              width: Math.max(0, Math.min(100, percent)) + "%",
              background: category?.color,
            }}
          />
        </div>
        <div className="budget-caption">
          <span>
            <bdi>{fmt(used)}</bdi>{" "}
            <span className="muted">/ {fmt(b.amount)}</span>
          </span>
          <small>
            {fmt(b.amount - used)} {t("left to spend")}
          </small>
        </div>
      </div>
    );
  };
  const bins = timeSeries(state, from, to);
  const axis = Math.max(
    100,
    Math.ceil(
      Math.max(...bins.flatMap((b) => [b.income, b.expenses]), 0) / 100000,
    ) * 100000,
  );
  const sparkPath = (key: string) => {
    const values = bins.map((b) =>
      key === "Income" ? b.income : key === "Expenses" ? b.expenses : b.flow,
    );
    const low = Math.min(0, ...values),
      high = Math.max(1, ...values);
    return values
      .map(
        (v, i) =>
          (i ? "L" : "M") +
          (1 + (i * 98) / Math.max(1, values.length - 1)) +
          " " +
          (28 - ((v - low) / Math.max(1, high - low)) * 25),
      )
      .join(" ");
  };
  function openBin(bin: (typeof bins)[number], kind: string) {
    setPeriod("custom");
    setRange({ from: bin.from, to: bin.to });
    go("transactions", { type: kind });
  }
  const chart = (
    <div className="flow-chart">
      <div className="chart-y">
        {[4, 3, 2, 1, 0].map((n) => (
          <span key={n}>
            {new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en", {
              notation: "compact",
              maximumFractionDigits: 1,
            }).format((axis * n) / 400)}
          </span>
        ))}
      </div>
      <div className="chart-plot">
        <div className="grid-lines">
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n} />
          ))}
        </div>
        <div className="chart-bars">
          {bins.map((bin) => (
            <div className="bar-group" key={bin.from}>
              <div className="bar-pair">
                <button
                  aria-label={
                    t("Income") +
                    " " +
                    fmt(bin.income) +
                    " · " +
                    bin.from +
                    " – " +
                    bin.to
                  }
                  title={fmt(bin.income)}
                  className="bar income-bar"
                  style={{
                    height:
                      Math.max(bin.income ? 2 : 0, (bin.income / axis) * 100) +
                      "%",
                  }}
                  onClick={() => openBin(bin, "income")}
                />
                <button
                  aria-label={
                    t("Expenses") +
                    " " +
                    fmt(bin.expenses) +
                    " · " +
                    bin.from +
                    " – " +
                    bin.to
                  }
                  title={fmt(bin.expenses)}
                  className="bar expense-bar"
                  style={{
                    height:
                      Math.max(
                        bin.expenses ? 2 : 0,
                        (bin.expenses / axis) * 100,
                      ) + "%",
                  }}
                  onClick={() => openBin(bin, "expense")}
                />
              </div>
              <small>
                {new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                }).format(new Date(bin.from + "T12:00:00Z"))}
              </small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="app-shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <a className="brand" href="?view=overview" aria-label={APP_NAME}>
          <span className="brand-mark">
            <Icon name="brand" size={24} />
          </span>
          <span>{APP_NAME}</span>
        </a>
        <div className="workspace-select">
          <span className="workspace-icon">
            <Icon name="wallet" size={18} />
          </span>
          <div>
            <strong>{t("Personal workspace")}</strong>
            <small>{t("Your money, at a glance")}</small>
          </div>
          <Icon name="down" size={14} />
        </div>
        <div className="nav-label">
          {lang === "ar" ? "مساحتك" : "WORKSPACE"}
        </div>
        <nav aria-label="Main navigation">
          {nav.map((v, i) => (
            <button
              className={
                "nav-item " +
                (view === v ? "selected" : "") +
                (i === 6 ? " nav-separated" : "")
              }
              key={v}
              aria-label={t(title(v))}
              onClick={() => go(v)}
              aria-current={view === v ? "page" : undefined}
            >
              <Icon name={v} />
              <span>{t(title(v))}</span>
              {v === "plan" && upcoming.length > 0 && (
                <span className="nav-count">{upcoming.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <span className="privacy-icon">
              <Icon name="shield" />
            </span>
            <strong>
              {lang === "ar" ? "أموالك. قصتك." : "Your money. Your story."}
            </strong>
            <p>
              {lang === "ar"
                ? "بياناتك ملكك، في كل خطوة."
                : "Your data stays yours, every step of the way."}
            </p>
            <button onClick={() => go("backups")}>
              {t("Backups & restore")} <Icon name="arrow" size={15} />
            </button>
          </div>
          <button className="profile" onClick={() => go("settings")}>
            <span className="avatar">{p.name.slice(0, 1).toUpperCase()}</span>
            <span>
              <strong>{p.name}</strong>
              <small>
                {mode === "demo"
                  ? t("Synthetic demo")
                  : t("Personal workspace")}
              </small>
            </span>
            <Icon name="more" size={19} />
          </button>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb">
            <span>{t("Personal workspace")}</span>
            <Icon name="right" size={13} />
            <strong>{t(title(view))}</strong>
          </div>
          <div className="top-actions">
            {mode === "demo" && (
              <a className="demo-badge" href="/signin/">
                <span />
                {t("Synthetic demo")}
                <Icon name="external" size={11} />
              </a>
            )}
            <button
              className="icon-button lang-button"
              onClick={() =>
                act(
                  "preferences",
                  { ...p, language: lang === "en" ? "ar" : "en" },
                  false,
                )
              }
              aria-label="Change language"
            >
              {lang === "en" ? "ع" : "EN"}
            </button>
            <button
              className="icon-button"
              onClick={() =>
                act(
                  "preferences",
                  {
                    ...p,
                    theme:
                      document.documentElement.dataset.theme === "dark"
                        ? "light"
                        : "dark",
                  },
                  false,
                )
              }
              aria-label={t("Theme")}
            >
              <Icon
                name={
                  document.documentElement.dataset.theme === "dark"
                    ? "sun"
                    : "moon"
                }
                size={19}
              />
            </button>
            <span className="top-divider" />
            <button
              className="avatar small"
              onClick={() => go("settings")}
              aria-label={t("Settings")}
            >
              {p.name.slice(0, 1).toUpperCase()}
            </button>
          </div>
        </header>
        <main id="main" className="content">
          {offline && (
            <div className="notice">
              You’re offline.{" "}
              {mode === "demo"
                ? "Demo changes are saved on this browser."
                : "Reconnect before saving changes."}
            </div>
          )}
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {view === "overview"
                  ? t("Your money, at a glance")
                  : t("Personal workspace")}
              </div>
              <h1>
                {t(view === "backups" ? "Backups & restore" : title(view))}
                <span className="heading-dot">.</span>
              </h1>
              <p>
                {t(
                  {
                    overview: "A little clarity. A lot more peace of mind.",
                    transactions: "Track the things that matter.",
                    plan: "Plan ahead, worry less.",
                    accounts: "Make room for your goals.",
                    categories: "Make room for your goals.",
                    reports: "Your financial picture, in focus.",
                    backups: "Keep your money story safe.",
                    settings: "Manage your preferences.",
                  }[view],
                )}
              </p>
            </div>
            <div className="heading-actions">
              {["overview", "transactions", "reports"].includes(view) && (
                <div className="period-select">
                  <Icon name="plan" size={17} />
                  <select
                    aria-label="Reporting period"
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                  >
                    {[
                      ["month", "This month"],
                      ["last", "Last month"],
                      ["year", "This year"],
                      ["today", "Today"],
                      ["custom", "Custom range"],
                    ].map(([v, l]) => (
                      <option value={v} key={v}>
                        {t(l)}
                      </option>
                    ))}
                  </select>
                  <Icon name="down" size={14} />
                </div>
              )}
              <button
                className="button primary add-main"
                onClick={notification}
              >
                <Icon name="plus" size={18} />
                {t("Add transaction")}
              </button>
            </div>
          </div>
          {period === "custom" && (
            <div className="filters">
              <label>
                From
                <input
                  type="date"
                  value={range.from}
                  onChange={(e) => setRange({ ...range, from: e.target.value })}
                />
              </label>
              <label>
                To
                <input
                  type="date"
                  value={range.to}
                  onChange={(e) => setRange({ ...range, to: e.target.value })}
                />
              </label>
            </div>
          )}
          {view === "overview" && (
            <>
              <div className="summary-grid">
                {[
                  [
                    "Income",
                    total.income,
                    "income",
                    "Money coming in",
                    "spark-up",
                  ],
                  [
                    "Expenses",
                    total.expenses,
                    "expense",
                    "A mindful month so far",
                    "spark-down",
                  ],
                  [
                    "Net flow",
                    total.flow,
                    "transfer",
                    "Income minus net expenses",
                    "spark-flow",
                  ],
                ].map(([name, value, icon, caption, cls]) => (
                  <button
                    className={
                      "summary-card " + (name === "Net flow" ? "flow-card" : "")
                    }
                    key={name}
                    onClick={() =>
                      go(
                        "transactions",
                        name === "Net flow"
                          ? undefined
                          : { type: name === "Income" ? "income" : "expense" },
                      )
                    }
                  >
                    <div className="summary-label">
                      <span>{t(name as string)}</span>
                      <span className={"metric-icon " + icon}>
                        <Icon name={icon as string} size={18} />
                      </span>
                    </div>
                    <div className="metric-value">
                      <bdi>{fmt(value as number)}</bdi>
                    </div>
                    <div className="metric-bottom">
                      <small>
                        {lang === "ar"
                          ? name === "Net flow"
                            ? "الدخل ناقص صافي المصروفات"
                            : "معاملات مرحّلة فقط"
                          : caption}
                      </small>
                      <svg
                        className={"spark " + cls}
                        viewBox="0 0 100 32"
                        aria-hidden="true"
                      >
                        <path d={sparkPath(name as string)} />
                      </svg>
                    </div>
                  </button>
                ))}
              </div>
              <div className="dashboard-grid">
                <section className="panel flow-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>{t("Income & expenses")}</h2>
                      <p>
                        {lang === "ar"
                          ? "راقب تدفق أموالك خلال الشهر"
                          : "The bigger picture of your month"}
                      </p>
                    </div>
                    <span className="chart-month">{monthName}</span>
                  </div>
                  <div className="chart-legend">
                    <span>
                      <i className="dot green" />
                      {t("Income")}
                    </span>
                    <span>
                      <i className="dot sand" />
                      {t("Expenses")}
                    </span>
                  </div>
                  {chart}
                  <div className="chart-footer">
                    <Icon name="trend" size={16} />
                    <span>
                      {lang === "ar"
                        ? "كل خطوة صغيرة تصنع فرقًا."
                        : "Every little step adds up. Keep going."}
                    </span>
                    <button
                      className="text-button"
                      onClick={() => go("reports")}
                    >
                      {t("View report")}
                      <Icon name="arrow" size={14} />
                    </button>
                  </div>
                </section>
                <section className="panel category-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>{t("Spending by category")}</h2>
                      <p>{t("See where your money goes")}</p>
                    </div>
                    <button
                      className="icon-button"
                      aria-label={t("View report")}
                      onClick={() => go("reports")}
                    >
                      <Icon name="more" />
                    </button>
                  </div>
                  <div className="donut-wrap">
                    <button
                      className="donut"
                      aria-label={t("Go to transactions")}
                      onClick={() => go("transactions", { type: "expense" })}
                      style={{
                        background: breakdown.length
                          ? `conic-gradient(${breakdown
                              .map((c, i) => {
                                const all = breakdown.reduce(
                                  (s, c) => s + c.used,
                                  0,
                                );
                                const start =
                                  (breakdown
                                    .slice(0, i)
                                    .reduce((s, c) => s + c.used, 0) /
                                    all) *
                                  100;
                                return `${c.color} ${start}% ${start + (c.used / all) * 100}%`;
                              })
                              .join(",")})`
                          : "var(--border)",
                      }}
                    >
                      <span className="donut-center">
                        <small>{t("Total spending")}</small>
                        <strong>
                          <bdi>{fmt(total.expenses)}</bdi>
                        </strong>
                        <span>{monthName}</span>
                      </span>
                    </button>
                  </div>
                  <div className="category-legend">
                    {breakdown.slice(0, 4).map((c) => (
                      <button
                        key={c.id}
                        onClick={() => go("transactions", { category: c.id })}
                      >
                        <span className="dot" style={{ background: c.color }} />
                        <span>{catName(c.id)}</span>
                        <strong>{fmt(c.used)}</strong>
                        <small>
                          {Math.round((c.used / total.expenses) * 100)}%
                        </small>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
              <div className="accounts-heading">
                <h2>
                  {t("Your accounts")}
                  <span>{activeAccounts.length}</span>
                </h2>
                <button className="text-button" onClick={() => go("accounts")}>
                  {t("Manage accounts")}
                  <Icon name="arrow" size={15} />
                </button>
              </div>
              <div className="account-grid">
                {activeAccounts.length ? (
                  activeAccounts.map((a) => (
                    <button
                      className="account-card"
                      key={a.id}
                      onClick={() => go("transactions", { account: a.id })}
                    >
                      <span
                        className="account-card-icon"
                        style={{ color: a.color, background: a.color + "15" }}
                      >
                        <Icon name={a.icon} size={21} />
                      </span>
                      <div>
                        <small>{a.name}</small>
                        <strong>
                          <bdi>
                            {fmt(
                              a.type === "credit"
                                ? -balance(state, a)
                                : balance(state, a),
                            )}
                          </bdi>
                        </strong>
                      </div>
                      <span className="account-type">
                        {a.type === "credit"
                          ? t("Liabilities")
                          : t(title(a.type))}
                      </span>
                    </button>
                  ))
                ) : (
                  <button
                    className="account-card"
                    onClick={() => setModal("account")}
                  >
                    <Icon name="plus" />
                    {t("New account")}
                  </button>
                )}
              </div>
              <div className="dashboard-grid lower-grid">
                <section className="panel recent-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>{t("Recent transactions")}</h2>
                      <p>
                        {lang === "ar"
                          ? "التفاصيل الصغيرة في يومك"
                          : "The little things, all in one place"}
                      </p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => go("transactions")}
                    >
                      {t("View all")}
                      <Icon name="arrow" size={15} />
                    </button>
                  </div>
                  {transactions.slice(0, 5).map(row)}
                  {!transactions.length && (
                    <Empty
                      title={t("No transactions yet")}
                      text={t("Add your first transaction to get started.")}
                      action={notification}
                      button={t("Add transaction")}
                    />
                  )}
                </section>
                <section className="panel budgets-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>{t("Monthly budgets")}</h2>
                      <p>
                        {overall
                          ? `${Math.round((total.expenses / overall.amount) * 100)}% ${t("of your budget")}`
                          : t("Make room for your goals.")}
                      </p>
                    </div>
                    <button className="text-button" onClick={() => go("plan")}>
                      {t("View plan")}
                      <Icon name="arrow" size={14} />
                    </button>
                  </div>
                  {state.budgets
                    .filter((b) => b.categoryId && b.month === month)
                    .slice(0, 3)
                    .map(budgetCard)}
                  {!state.budgets.length && (
                    <Empty
                      title={t("Set a budget")}
                      text={t("Make room for your goals.")}
                      action={() => setModal("budget")}
                      button={t("New budget")}
                    />
                  )}
                  <div className="budget-foot">
                    <Icon name="shield" size={16} />
                    {t("Budget on track")}
                  </div>
                </section>
              </div>
            </>
          )}
          {view === "transactions" && (
            <>
              <div className="ledger-stats">
                <span>
                  {transactions.length} {t("Transactions")}
                </span>
                <strong>
                  {t("Income")}: {fmt(total.income)}
                </strong>
                <strong>
                  {t("Net expenses")}: {fmt(total.expenses)}
                </strong>
                <button
                  className="text-button"
                  onClick={() =>
                    download(
                      csv(state, transactions),
                      "transaction-report.csv",
                      "text/csv",
                    )
                  }
                >
                  <Icon name="download" size={16} />
                  {t("Report export")}
                </button>
              </div>
              <section className="panel ledger-panel">
                <div className="filters">
                  <div className="search-field">
                    <Icon name="search" size={18} />
                    <input
                      aria-label={t("Search")}
                      placeholder={
                        lang === "ar"
                          ? "ابحث في المعاملات…"
                          : "Search transactions…"
                      }
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <select
                    aria-label={t("Type")}
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                  >
                    <option value="all">{t("All types")}</option>
                    {[
                      "expense",
                      "income",
                      "transfer",
                      "refund",
                      "opening",
                      "adjustment",
                    ].map((v) => (
                      <option key={v} value={v}>
                        {t(title(v))}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t("Account")}
                    value={accountFilter}
                    onChange={(e) => setAccountFilter(e.target.value)}
                  >
                    <option value="all">{t("All accounts")}</option>
                    {state.accounts.map((a) => (
                      <option value={a.id} key={a.id}>
                        {a.name}
                        {a.archived ? " · " + t("Archived") : ""}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t("Category")}
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="all">{t("All categories")}</option>
                    {state.categories.map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.parentId ? "↳ " : ""}
                        {catName(c.id)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t("Status")}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {[
                      ["all", "All statuses"],
                      ["posted", "Posted"],
                      ["pending", "Pending"],
                      ["trash", "Trash"],
                    ].map(([v, n]) => (
                      <option key={v} value={v}>
                        {t(n)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ledger-header">
                  <span>{t("Transactions")}</span>
                  <span>{t("Date")}</span>
                  <span>{t("Amount")}</span>
                </div>
                {transactions.slice(0, limit).map(row)}
                {!transactions.length && (
                  <Empty
                    title={t("No matching transactions")}
                    text={t("Try another search or clear your filters.")}
                    action={() => {
                      setSearch("");
                      setType("all");
                      setAccountFilter("all");
                      setCategoryFilter("all");
                      setStatus("all");
                    }}
                    button={t("Clear filters")}
                  />
                )}
                <div className="ledger-footer">
                  <span>
                    {Math.min(limit, transactions.length)} /{" "}
                    {transactions.length}
                  </span>
                  {transactions.length > limit && (
                    <button
                      className="button"
                      onClick={() => setLimit(limit + 20)}
                    >
                      Load more
                    </button>
                  )}
                  <label>
                    {t("Month")}
                    <input
                      type="month"
                      value={month}
                      onChange={(e) => setMonth(e.target.value)}
                    />
                  </label>
                </div>
              </section>
            </>
          )}
          {view === "accounts" && (
            <>
              <div className="summary-grid">
                {[
                  ["Assets", total.assets],
                  ["Liabilities", total.liabilities],
                  ["Net worth", total.netWorth],
                ].map(([n, v]) => (
                  <div className="summary-card" key={n}>
                    <span className="muted">{t(n as string)}</span>
                    <div className="metric-value">{fmt(v as number)}</div>
                  </div>
                ))}
              </div>
              <div className="section-title">
                <h2>{t("Accounts & payment methods")}</h2>
                <button
                  className="button primary"
                  onClick={() => setModal("account")}
                >
                  <Icon name="plus" size={16} />
                  {t("New account")}
                </button>
              </div>
              <div className="entity-grid">
                {state.accounts.map((a) => (
                  <article className="panel entity-card" key={a.id}>
                    <div className="entity-title">
                      <span
                        className="category-icon"
                        style={{ color: a.color, background: a.color + "15" }}
                      >
                        <Icon name={a.icon} size={25} />
                      </span>
                      <span className="pill">
                        {t(a.archived ? "Archived" : title(a.type))}
                      </span>
                    </div>
                    <h2>{a.name}</h2>
                    <div className="metric-value">
                      {fmt(
                        a.type === "credit"
                          ? -balance(state, a)
                          : balance(state, a),
                      )}
                    </div>
                    <p className="muted">
                      {state.methods
                        .filter((m) => m.accountId === a.id)
                        .map((m) => m.name)
                        .join(" · ")}
                    </p>
                    <div className="card-actions">
                      <button
                        className="text-button"
                        onClick={() => go("transactions", { account: a.id })}
                      >
                        {t("Transactions")}
                        <Icon name="arrow" size={14} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={t("Archive")}
                        onClick={() =>
                          act("archiveAccount", { id: a.id }, false)
                        }
                      >
                        <Icon name="pause" size={16} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
          {view === "categories" && (
            <>
              <div className="section-title">
                <div className="tabs">
                  {["expense", "income"].map((v) => (
                    <button
                      className={type === v ? "active" : ""}
                      onClick={() => setType(v)}
                      key={v}
                    >
                      {t(v === "income" ? "Income" : "Expenses")}
                    </button>
                  ))}
                </div>
                <button
                  className="button primary"
                  onClick={() => setModal("category")}
                >
                  <Icon name="plus" size={16} />
                  {t("New category")}
                </button>
              </div>
              <div className="entity-grid">
                {state.categories
                  .filter(
                    (c) =>
                      c.type === (type === "income" ? "income" : "expense"),
                  )
                  .map((c) => (
                    <article
                      className={
                        "panel category-card " +
                        (c.parentId ? "child-category" : "")
                      }
                      key={c.id}
                    >
                      <span
                        className="category-icon"
                        style={{ color: c.color, background: c.color + "18" }}
                      >
                        <Icon name={c.icon} />
                      </span>
                      <div>
                        <h3>{catName(c.id)}</h3>
                        <small className="muted">
                          {c.parentId
                            ? catName(c.parentId)
                            : t(c.archived ? "Archived" : "Active")}
                        </small>
                      </div>
                      <button
                        className="icon-button"
                        aria-label={t("Archive")}
                        onClick={() =>
                          act("archiveCategory", { id: c.id }, false)
                        }
                      >
                        <Icon name="pause" size={16} />
                      </button>
                    </article>
                  ))}
              </div>
            </>
          )}
          {view === "plan" && (
            <>
              <div className="plan-summary">
                <div>
                  <span className="eyebrow">{t("30-day forecast")}</span>
                  <h2>
                    {fmt(
                      upcoming.reduce(
                        (sum, o) =>
                          sum +
                          (o.rule.type === "income"
                            ? o.rule.amount
                            : -o.rule.amount),
                        0,
                      ),
                    )}
                  </h2>
                  <p>
                    {t("Projected net flow")} ·{" "}
                    {lang === "ar"
                      ? "تقديرات منفصلة عن الأرصدة الفعلية"
                      : "Scheduled records only; separate from actual balances"}
                  </p>
                </div>
                <Icon name="plan" size={48} />
              </div>
              <div className="dashboard-grid">
                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>{t("Upcoming payments")}</h2>
                      <p>
                        {lang === "ar"
                          ? "راقب التزاماتك القادمة"
                          : "A little preparation goes a long way"}
                      </p>
                    </div>
                    <button
                      className="icon-button"
                      aria-label={t("New recurring record")}
                      onClick={() => setModal("rule")}
                    >
                      <Icon name="plus" />
                    </button>
                  </div>
                  {upcoming.slice(0, 15).map((o) => (
                    <div className="upcoming-row" key={o.id}>
                      <span className="due-date">
                        <strong>{Number(o.due.slice(-2))}</strong>
                        <small>
                          {new Intl.DateTimeFormat(
                            lang === "ar" ? "ar-EG" : "en-GB",
                            { month: "short" },
                          ).format(new Date(o.due + "T12:00:00Z"))}
                        </small>
                      </span>
                      <div>
                        <strong>{o.rule.name}</strong>
                        <small
                          className={o.due < current ? "danger-text" : "muted"}
                        >
                          {t(o.due < current ? "Overdue" : "Scheduled")} ·{" "}
                          {o.rule.auto
                            ? t("Automatic posting")
                            : t("Manual confirmation")}
                        </small>
                      </div>
                      <div className="upcoming-amount">
                        <strong>{fmt(o.rule.amount)}</strong>
                        <button
                          className="text-button"
                          disabled={busy}
                          onClick={() =>
                            act("postOccurrence", { id: o.id }, false)
                          }
                        >
                          {t(
                            o.rule.type === "income"
                              ? "Mark received"
                              : "Mark paid",
                          )}
                        </button>
                        <button
                          className="text-button muted"
                          disabled={busy}
                          onClick={() =>
                            act("skipOccurrence", { id: o.id }, false)
                          }
                        >
                          {t("Skip")}
                        </button>
                      </div>
                    </div>
                  ))}
                  {!upcoming.length && (
                    <Empty
                      title={t("No planned payments")}
                      text={t("Plan ahead, worry less.")}
                      action={() => setModal("rule")}
                      button={t("New recurring record")}
                    />
                  )}
                </section>
                <section className="panel">
                  <div className="panel-heading">
                    <h2>{t("Monthly budgets")}</h2>
                    <button
                      className="icon-button"
                      aria-label={t("New budget")}
                      onClick={() => setModal("budget")}
                    >
                      <Icon name="plus" />
                    </button>
                  </div>
                  {state.budgets
                    .filter((b) => b.month === month)
                    .map(budgetCard)}
                  <div className="panel-padding">
                    <input
                      aria-label="Budget month"
                      type="month"
                      value={month}
                      onChange={(e) => setMonth(e.target.value)}
                    />
                  </div>
                </section>
              </div>
              <section className="panel rules-panel">
                <div className="panel-heading">
                  <h2>{t("Recurring records")}</h2>
                  <button className="button" onClick={() => setModal("rule")}>
                    <Icon name="plus" size={16} />
                    {t("New recurring record")}
                  </button>
                </div>
                {state.rules.map((r) => (
                  <div className="rule-row" key={r.id}>
                    <Icon name="refresh" />
                    <strong>{r.name}</strong>
                    <span>
                      {t(title(r.unit) + "ly")} · {fmt(r.amount)}
                    </span>
                    <button
                      className="button"
                      onClick={() => act("pauseRule", { id: r.id }, false)}
                    >
                      {t(r.paused ? "Resume" : "Pause")}
                    </button>
                  </div>
                ))}
              </section>
            </>
          )}
          {view === "reports" && (
            <>
              <div className="summary-grid">
                {[
                  ["Gross spending", total.gross],
                  ["Refunds", total.refunds],
                  ["Net expenses", total.expenses],
                ].map(([n, v]) => (
                  <div className="summary-card" key={n}>
                    <span className="muted">{t(n as string)}</span>
                    <div className="metric-value">{fmt(v as number)}</div>
                  </div>
                ))}
              </div>
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>{t("Monthly overview")}</h2>
                    <p>
                      {monthName} · {t("Posted")}
                    </p>
                  </div>
                  <button
                    className="button"
                    onClick={() =>
                      download(
                        csv(state, transactions),
                        "financial-report.csv",
                        "text/csv",
                      )
                    }
                  >
                    <Icon name="download" size={16} />
                    {t("Export")} CSV
                  </button>
                </div>
                {chart}
                <div className="report-table-wrap">
                  <table>
                    <caption className="sr-only">
                      {t("Spending by category")}
                    </caption>
                    <thead>
                      <tr>
                        <th>{t("Category")}</th>
                        <th>{t("Net expenses")}</th>
                        <th>%</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {breakdown.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <span
                              className="dot"
                              style={{ background: c.color }}
                            />
                            {catName(c.id)}
                          </td>
                          <td>
                            <bdi>{fmt(c.used)}</bdi>
                          </td>
                          <td>
                            {Math.round((c.used / total.expenses) * 100)}%
                          </td>
                          <td>
                            <button
                              className="text-button"
                              onClick={() =>
                                go("transactions", { category: c.id })
                              }
                            >
                              {t("View all")}
                              <Icon name="arrow" size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th>{t("Net flow")}</th>
                        <td colSpan={3}>{fmt(total.flow)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            </>
          )}
          {view === "backups" && (
            <>
              <div className="recovery-banner">
                <span className="category-icon">
                  <Icon name="shield" size={25} />
                </span>
                <div>
                  <strong>{t("Your data, always yours")}</strong>
                  <p>
                    {lang === "ar"
                      ? "نسخة كاملة ومشفرة من سجلك المالي. احتفظ بعبارة الاسترداد في مكان آمن."
                      : "A complete, encrypted copy of your money story. Keep your recovery passphrase somewhere safe."}
                  </p>
                </div>
                <span className="pill">
                  <Icon name="lock" size={12} /> AES-256-GCM
                </span>
              </div>
              <div className="two-col">
                <section className="panel panel-padding">
                  <span className="feature-icon">
                    <Icon name="download" size={25} />
                  </span>
                  <h2>{t("Create encrypted backup")}</h2>
                  <p className="muted">
                    {lang === "ar"
                      ? "يشمل الحسابات والمعاملات والميزانيات والإعدادات، بدون كلمات المرور أو الجلسات."
                      : "Includes accounts, transactions, budgets, recurring records, and preferences. Passwords and sessions are excluded."}
                  </p>
                  <label>
                    {t("Recovery passphrase")}
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={pass}
                      onChange={(e) => setPass(e.target.value)}
                      placeholder={
                        lang === "ar"
                          ? "١٢ حرفًا على الأقل"
                          : "At least 12 characters"
                      }
                    />
                  </label>
                  <small className="help-text">
                    {lang === "ar"
                      ? "النسخ القديمة تحتاج عبارة الاسترداد الأصلية."
                      : "Older archives will still need their original recovery passphrase. We cannot recover a forgotten passphrase."}
                  </small>
                  <button
                    className="button primary full"
                    disabled={busy || pass.length < 12}
                    onClick={async () => {
                      setBusy(true);
                      setError("");
                      try {
                        let file;
                        if (mode === "demo")
                          file = await encryptBackup(state, pass);
                        else {
                          const r = await fetch("/api/backup/", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "export",
                              passphrase: pass,
                            }),
                          });
                          if (!r.ok) throw Error((await r.json()).error);
                          file = await r.text();
                        }
                        download(file, `expense-backup-${current}.pem`);
                        const next = {
                          ...state,
                          backupHistory: [
                            {
                              id: crypto.randomUUID(),
                              date: new Date().toISOString(),
                              name: `expense-backup-${current}.pem`,
                              status: "Downloaded",
                            },
                            ...state.backupHistory,
                          ],
                        };
                        if (mode === "demo") {
                          setState(next);
                          localStorage.setItem(
                            "pem-demo-v1",
                            JSON.stringify(next),
                          );
                        }
                        setToast(
                          "Encrypted backup downloaded. Keep your passphrase safe.",
                        );
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Icon name="download" size={17} />
                    {t("Download backup")}
                  </button>
                  <button
                    className="text-button csv-link"
                    onClick={() =>
                      download(csv(state), "transaction-report.csv", "text/csv")
                    }
                  >
                    <Icon name="csv" size={17} />
                    {t("Report export")} · CSV
                  </button>
                </section>
                <section className="panel panel-padding">
                  <span className="feature-icon">
                    <Icon name="upload" size={25} />
                  </span>
                  <h2>{t("Restore a backup")}</h2>
                  <p className="muted">
                    {lang === "ar"
                      ? "عاين النسخة قبل استبدال بيانات مساحة العمل. الحساب والجلسات تظل كما هي."
                      : "Preview an archive before replacing workspace records. Your sign-in identity and current sessions stay with you."}
                  </p>
                  <label className="upload-zone">
                    <Icon name="upload" size={24} />
                    <strong>{backupName || t("Choose backup file")}</strong>
                    <small>.pem · 20 MB maximum</small>
                    <input
                      type="file"
                      accept=".pem,.json"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        setPreview(null);
                        if (f) {
                          if (f.size > 20 * 1024 * 1024) {
                            setError("Backup exceeds 20 MB.");
                            return;
                          }
                          setBackupFile(await f.text());
                          setBackupName(f.name);
                        }
                      }}
                    />
                  </label>
                  <button
                    className="button full"
                    disabled={!backupFile || pass.length < 12 || busy}
                    onClick={async () => {
                      setBusy(true);
                      setError("");
                      try {
                        if (mode === "demo") {
                          const d = await decryptBackup(backupFile, pass);
                          setPreview({
                            created: d.created,
                            counts: d.counts,
                            currency: d.state.preferences.currency,
                          });
                        } else {
                          const r = await fetch("/api/backup/", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "preview",
                              file: backupFile,
                              passphrase: pass,
                            }),
                          });
                          const body = await r.json();
                          if (!r.ok) throw Error(body.error);
                          setPreview(body);
                        }
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {t("Preview restore")}
                    <Icon name="arrow" size={16} />
                  </button>
                  {preview && (
                    <div className="restore-preview">
                      <strong>
                        {new Date(preview.created).toLocaleString(lang)} ·{" "}
                        {preview.currency}
                      </strong>
                      <dl>
                        {Object.entries(preview.counts).map(([key, value]) => (
                          <div key={key}>
                            <dt>{t(title(key))}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <p>
                        This replaces all workspace records. A recovery snapshot
                        is saved first.
                      </p>
                      <label>
                        Type REPLACE to confirm
                        <input
                          value={restoreConfirm}
                          onChange={(e) => setRestoreConfirm(e.target.value)}
                        />
                      </label>
                      <button
                        className="button danger full"
                        disabled={restoreConfirm !== "REPLACE" || busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            if (mode === "demo") {
                              const d = await decryptBackup(backupFile, pass);
                              localStorage.setItem(
                                "pem-demo-before-restore",
                                JSON.stringify(state),
                              );
                              d.state.revision = state.revision + 1;
                              localStorage.setItem(
                                "pem-demo-v1",
                                JSON.stringify(d.state),
                              );
                              setState(d.state);
                            } else {
                              const r = await fetch("/api/backup/", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "restore",
                                  file: backupFile,
                                  passphrase: pass,
                                  confirm: restoreConfirm,
                                  revision: state.revision,
                                }),
                              });
                              const body = await r.json();
                              if (!r.ok) throw Error(body.error);
                              setState(body.state);
                            }
                            setPreview(null);
                            setToast("Backup restored successfully.");
                          } catch (e) {
                            setError((e as Error).message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        {t("Restore")}
                      </button>
                    </div>
                  )}
                </section>
              </div>
              <section className="panel drive-panel">
                <span className="drive-logo">
                  <svg viewBox="0 0 40 36" width="38" aria-hidden="true">
                    <path fill="#6d9c83" d="M13 1h13L13 25H0z" />
                    <path fill="#e4ba72" d="M26 1l14 24H27L13 1z" />
                    <path fill="#849dc5" d="M0 25h40l-7 11H7z" />
                  </svg>
                </span>
                <div>
                  <h2>{t("Google Drive")}</h2>
                  <p>
                    {t("Not connected")} ·{" "}
                    {lang === "ar"
                      ? "الإعداد الخارجي مطلوب"
                      : "Provider setup required for scheduled cloud backups"}
                  </p>
                </div>
                <button className="button" onClick={() => setModal("drive")}>
                  {t("Connect an account")}
                  <Icon name="external" size={14} />
                </button>
              </section>
              <section className="panel">
                <div className="panel-heading">
                  <h2>{t("Backup history")}</h2>
                  <span className="pill">
                    {mode === "demo" ? t("Local demo only") : "Local downloads"}
                  </span>
                </div>
                {state.backupHistory.length ? (
                  state.backupHistory.map((h) => (
                    <div className="rule-row" key={h.id}>
                      <Icon name="shield" />
                      <strong>{h.name}</strong>
                      <span>{new Date(h.date).toLocaleDateString(lang)}</span>
                      <span className="positive">{h.status}</span>
                    </div>
                  ))
                ) : (
                  <Empty
                    title={t("No backups yet")}
                    text={
                      lang === "ar"
                        ? "ابدأ بتنزيل نسخة مشفرة."
                        : "Your next good habit starts with a backup."
                    }
                  />
                )}
              </section>
            </>
          )}
          {view === "settings" && (
            <section className="panel settings-panel">
              <div className="panel-heading">
                <h2>{t("Profile & preferences")}</h2>
                <span className="pill">
                  {mode === "demo"
                    ? t("Synthetic demo")
                    : t("Personal workspace")}
                </span>
              </div>
              <Preferences
                state={state}
                t={t}
                busy={busy}
                submit={(data) => act("preferences", data)}
              />
              <div className="settings-security">
                <h3>{t("Security & portability")}</h3>
                <p className="muted">
                  {mode === "demo"
                    ? "This is isolated synthetic data stored in this browser. Sign in to use your own persistent workspace."
                    : "Your workspace is scoped to your account. Reauthentication is required for backups and replacement."}
                </p>
                <div className="card-actions">
                  <button className="button" onClick={() => go("backups")}>
                    <Icon name="download" size={17} />
                    {t("Backups & restore")}
                  </button>
                  {mode === "demo" ? (
                    <a className="button" href="/signin/">
                      {t("Sign in")}
                    </a>
                  ) : (
                    <button
                      className="button"
                      onClick={async () => {
                        await fetch("/api/auth/sign-out", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: "{}",
                        });
                        location.assign("/signin/");
                      }}
                    >
                      <Icon name="logout" size={17} />
                      {t("Sign out")}
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}
          <footer className="app-footer">
            <span>
              <Icon name="lock" size={12} />
              {mode === "demo"
                ? lang === "ar"
                  ? "عرض تجريبي · بيانات وهمية معزولة في هذا المتصفح"
                  : "Demo workspace · Synthetic data saved on this browser"
                : t("Personal workspace")}
            </span>
            <span>
              {lang === "ar"
                ? "مساحة صغيرة لراحة بال أكبر."
                : "A little more clarity, every day."}
            </span>
          </footer>
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {["overview", "transactions", "plan", "more"].map((v) => (
          <button
            className={view === v ? "active" : ""}
            key={v}
            onClick={() => (v === "more" ? setMore(!more) : go(v as View))}
          >
            <Icon name={v} size={21} />
            <span>{t(title(v))}</span>
          </button>
        ))}
      </nav>
      <button
        className="mobile-add"
        aria-label={t("Add transaction")}
        onClick={notification}
      >
        <Icon name="plus" size={26} />
      </button>
      {more && (
        <div className="more-menu">
          {nav.slice(3).map((v) => (
            <button onClick={() => go(v)} key={v}>
              <Icon name={v} />
              {t(title(v))}
            </button>
          ))}
        </div>
      )}
      {toast && (
        <div role="status" className="toast">
          <Icon name="check" size={18} />
          {toast}
        </div>
      )}
      {error && !modal && (
        <div role="alert" className="error-banner">
          {error}
          <button
            className="icon-button"
            onClick={() => setError("")}
            aria-label={t("Close")}
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      )}
      {modal && (
        <Modal
          title={t(
            modal === "transaction"
              ? editing
                ? "Edit transaction"
                : "Add transaction"
              : modal === "detail"
                ? "Transaction details"
                : modal === "account"
                  ? "New account"
                  : modal === "category"
                    ? "New category"
                    : modal === "budget"
                      ? "New budget"
                      : modal === "rule"
                        ? "New recurring record"
                        : modal === "onboarding"
                          ? "Welcome to your workspace"
                          : "Google Drive",
          )}
          onClose={() => setModal(null)}
        >
          <>
            {modal === "transaction" && (
              <TransactionForm
                state={state}
                existing={editing}
                t={t}
                busy={busy}
                submit={(data) => act("transaction", data)}
              />
            )}{" "}
            {modal === "detail" && editing && (
              <div className="transaction-detail">
                <span className="detail-icon">
                  <Icon name={editing.type} size={30} />
                </span>
                <div className="metric-value">{fmt(editing.amount)}</div>
                <h3>{editing.payee || t(title(editing.type))}</h3>
                <dl>
                  {[
                    [t("Date"), editing.date],
                    [t("Type"), t(title(editing.type))],
                    [
                      t("Account"),
                      state.accounts.find((a) => a.id === editing.accountId)
                        ?.name,
                    ],
                    [t("Category"), catName(editing.categoryId)],
                    [t("Status"), t(title(editing.status))],
                    [t("Notes"), editing.notes || "—"],
                    [t("Labels"), editing.labels.join(", ") || "—"],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="detail-actions">
                  {!editing.trashed && (
                    <>
                      <button
                        className="button"
                        onClick={() => setModal("transaction")}
                      >
                        <Icon name="edit" size={17} />
                        {t("Edit")}
                      </button>
                      <button
                        className="button"
                        onClick={() => {
                          setEditing({ ...editing, id: "", version: 1 });
                          setModal("transaction");
                        }}
                      >
                        <Icon name="copy" size={17} />
                        {t("Duplicate")}
                      </button>
                    </>
                  )}
                  <button
                    className="button danger"
                    disabled={busy}
                    onClick={() =>
                      act(editing.trashed ? "restoreTransaction" : "trash", {
                        id: editing.id,
                      })
                    }
                  >
                    <Icon name="trash" size={17} />
                    {t(editing.trashed ? "Restore" : "Delete")}
                  </button>
                </div>
              </div>
            )}
            {["account", "category", "budget", "rule"].includes(modal) && (
              <EntityForm
                kind={modal}
                state={state}
                t={t}
                busy={busy}
                submit={(data) => act(modal, data)}
              />
            )}{" "}
            {modal === "onboarding" && (
              <>
                <p className="muted">
                  Choose your preferences, then add your first account. You can
                  edit your starter categories any time.
                </p>
                <Preferences
                  state={state}
                  t={t}
                  busy={busy}
                  submit={async (data) => {
                    if (
                      await act(
                        "preferences",
                        { ...data, onboarded: true },
                        false,
                      )
                    )
                      setModal("account");
                  }}
                />
              </>
            )}{" "}
            {modal === "drive" && (
              <div className="drive-info">
                <Icon name="info" size={28} />
                <h3>Cloud backups are not connected yet</h3>
                <p>
                  Google consent and a durable server worker must be configured
                  before Drive can be used. This preview does not upload
                  financial data.
                </p>
                <p>
                  You can download and restore an encrypted local backup now.
                  Google sign-in and Drive backup consent are separate
                  connections.
                </p>
                <button
                  className="button primary"
                  onClick={() => setModal(null)}
                >
                  {t("Done")}
                </button>
              </div>
            )}
            {error && (
              <div role="alert" className="form-error">
                {error}
              </div>
            )}
          </>
        </Modal>
      )}
    </div>
  );
}
function Empty({
  title,
  text,
  action,
  button,
}: {
  title: string;
  text: string;
  action?: () => void;
  button?: string;
}) {
  return (
    <div className="empty">
      <Icon name="transactions" size={28} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button className="button" onClick={action}>
          {button}
        </button>
      )}
    </div>
  );
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const d = ref.current;
    d?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-heading">
        <h2>{title}</h2>
        <button className="icon-button" onClick={onClose} aria-label="Close">
          <Icon name="close" />
        </button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
function TransactionForm({
  state,
  existing,
  t,
  busy,
  submit,
}: {
  state: State;
  existing?: Transaction;
  t: (s: string) => string;
  busy: boolean;
  submit: (data: unknown) => Promise<boolean>;
}) {
  const [type, setType] = useState<Kind>(
      existing?.type === "opening" ? "adjustment" : existing?.type || "expense",
    ),
    [account, setAccount] = useState(
      existing?.accountId || state.accounts.find((a) => !a.archived)?.id || "",
    ),
    [category, setCategory] = useState(existing?.categoryId || ""),
    [original, setOriginal] = useState(existing?.originalId || ""),
    [formError, setFormError] = useState("");
  const cats = state.categories.filter(
    (c) => !c.archived && c.type === (type === "income" ? "income" : "expense"),
  );
  return (
    <form
      className="entry-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setFormError("");
        const f = new FormData(e.currentTarget);
        try {
          const amount = minor(String(f.get("amount")));
          const source =
            type === "refund"
              ? state.transactions.find((t) => t.id === original)
              : null;
          await submit({
            ...existing,
            id: existing?.id || undefined,
            version: existing?.version,
            type,
            amount,
            accountId: source?.accountId || account,
            categoryId:
              source?.categoryId ||
              String(f.get("category") || "") ||
              undefined,
            date: String(f.get("date")),
            toAccountId:
              type === "transfer" ? String(f.get("toAccount")) : undefined,
            paymentMethodId: source
              ? undefined
              : String(f.get("method") || "") || undefined,
            payee: String(f.get("payee")),
            notes: String(f.get("notes")),
            labels: String(f.get("labels"))
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
            originalId: type === "refund" ? original : undefined,
            status: String(f.get("status")),
          });
        } catch (e) {
          setFormError((e as Error).message);
        }
      }}
    >
      <div className="entry-tabs">
        {["expense", "income", "transfer", "refund"].map((v) => (
          <button
            type="button"
            className={type === v ? "active" : ""}
            key={v}
            onClick={() => {
              setType(v as Kind);
              setCategory("");
            }}
          >
            {t(title(v))}
          </button>
        ))}
      </div>
      <label className="amount-label">
        {t("Amount")}
        <div className="amount-input">
          <span>{state.preferences.currency}</span>
          <input
            name="amount"
            inputMode="decimal"
            autoFocus
            required
            placeholder="0.00"
            defaultValue={existing ? (existing.amount / 100).toFixed(2) : ""}
            autoComplete="off"
          />
        </div>
      </label>
      {type === "refund" && (
        <label>
          {t("Original expense")}
          <select
            required
            name="original"
            aria-label={t("Original expense")}
            value={original}
            onChange={(e) => setOriginal(e.target.value)}
          >
            <option value="">Choose a purchase</option>
            {state.transactions
              .filter(
                (t) =>
                  t.type === "expense" && !t.trashed && t.status === "posted",
              )
              .map((x) => (
                <option value={x.id} key={x.id}>
                  {x.payee} · {money(x.amount, state.preferences.currency)}
                </option>
              ))}
          </select>
        </label>
      )}
      <div className="form-grid">
        <label>
          {t("Account")}
          <select
            name="account"
            required
            value={account}
            onChange={(e) => setAccount(e.target.value)}
          >
            <option value="">Choose account</option>
            {state.accounts
              .filter((a) => !a.archived)
              .map((a) => (
                <option value={a.id} key={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t("Date")}
          <input
            name="date"
            type="date"
            required
            defaultValue={existing?.date || today(state.preferences.timezone)}
          />
        </label>
      </div>
      {type === "transfer" ? (
        <label>
          {t("To account")}
          <select
            name="toAccount"
            required
            defaultValue={existing?.toAccountId}
          >
            {state.accounts
              .filter((a) => !a.archived && a.id !== account)
              .map((a) => (
                <option value={a.id} key={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
        </label>
      ) : (
        type !== "refund" && (
          <label>
            {t("Category")}
            <select
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            >
              <option value="">{t("Choose category")}</option>
              {cats.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.parentId ? "↳ " : ""}
                  {state.preferences.language === "ar"
                    ? c.nameAr || c.name
                    : c.name}
                </option>
              ))}
            </select>
            <div className="category-shortcuts">
              {cats
                .filter((c) => !c.parentId)
                .slice(0, 5)
                .map((c) => (
                  <button
                    className={category === c.id ? "active" : ""}
                    type="button"
                    key={c.id}
                    onClick={() => setCategory(c.id)}
                  >
                    <Icon name={c.icon} size={15} />
                    {state.preferences.language === "ar"
                      ? c.nameAr || c.name
                      : c.name.split(" &")[0]}
                  </button>
                ))}
            </div>
          </label>
        )
      )}
      <div className="form-grid">
        <label>
          {t("Payment method")}
          <select
            name="method"
            key={account}
            defaultValue={existing?.paymentMethodId || ""}
          >
            <option value="">—</option>
            {state.methods
              .filter((m) => m.accountId === account)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t("Status")}
          <select name="status" defaultValue={existing?.status || "posted"}>
            <option value="posted">{t("Posted")}</option>
            <option value="pending">{t("Pending")}</option>
          </select>
        </label>
      </div>
      <label>
        {t(type === "income" ? "Source" : "Payee")}
        <input
          name="payee"
          maxLength={100}
          defaultValue={existing?.payee}
          placeholder={t("Optional")}
        />
      </label>
      <label>
        {t("Notes")}
        <textarea
          name="notes"
          maxLength={2000}
          rows={2}
          defaultValue={existing?.notes}
          placeholder={t("Optional")}
        />
      </label>
      <label>
        {t("Labels")}
        <input
          name="labels"
          maxLength={500}
          defaultValue={existing?.labels.join(", ")}
          placeholder="personal, work…"
        />
      </label>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <button
        type="submit"
        className="button primary full save-button"
        disabled={busy || !state.accounts.length}
      >
        <Icon name="check" size={18} />
        {busy ? t("Saving…") : t("Save transaction")}
      </button>
      {!state.accounts.length && (
        <p role="alert">Create an account first from Accounts.</p>
      )}
    </form>
  );
}
function Preferences({
  state,
  t,
  busy,
  submit,
}: {
  state: State;
  t: (s: string) => string;
  busy: boolean;
  submit: (data: State["preferences"]) => unknown;
}) {
  const p = state.preferences;
  return (
    <form
      className="preferences-form"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        submit({
          ...p,
          name: String(f.get("name")),
          language: f.get("language") as "en" | "ar",
          theme: f.get("theme") as typeof p.theme,
          timezone: String(f.get("timezone")),
          currency: String(f.get("currency")),
          weekStart: String(f.get("weekStart")),
        });
      }}
    >
      <label>
        {t("Name")}
        <input name="name" required maxLength={100} defaultValue={p.name} />
      </label>
      <div className="form-grid">
        <label>
          {t("Language")}
          <select name="language" defaultValue={p.language}>
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
        </label>
        <label>
          {t("Theme")}
          <select name="theme" defaultValue={p.theme}>
            <option value="light">{t("Light")}</option>
            <option value="dark">{t("Dark")}</option>
            <option value="system">{t("System")}</option>
          </select>
        </label>
        <label>
          {t("Currency")}
          <select
            name="currency"
            defaultValue={p.currency}
            disabled={state.transactions.length > 0}
          >
            {["EGP", "USD", "SAR", "AED", "EUR"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {state.transactions.length > 0 && (
            <input type="hidden" name="currency" value={p.currency} />
          )}
        </label>
        <label>
          {t("Time zone")}
          <input
            name="timezone"
            defaultValue={p.timezone}
            required
            list="timezones"
          />
          <datalist id="timezones">
            {[
              "Africa/Cairo",
              "Asia/Riyadh",
              "Asia/Dubai",
              "Europe/London",
              "Europe/Paris",
              "America/New_York",
              "UTC",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </datalist>
        </label>
        <label>
          {t("Start of week")}
          <select name="weekStart" defaultValue={p.weekStart}>
            <option value="monday">Monday</option>
            <option value="saturday">Saturday</option>
            <option value="sunday">Sunday</option>
          </select>
        </label>
      </div>
      <button className="button primary" disabled={busy}>
        <Icon name="check" size={17} />
        {t("Save preferences")}
      </button>
    </form>
  );
}
function EntityForm({
  kind,
  state,
  t,
  busy,
  submit,
}: {
  kind: string;
  state: State;
  t: (s: string) => string;
  busy: boolean;
  submit: (data: unknown) => Promise<boolean>;
}) {
  const [type, setType] = useState("expense"),
    [error, setError] = useState("");
  return (
    <form
      className="entry-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          let data: unknown;
          if (kind === "account")
            data = {
              name: f.get("name"),
              type: f.get("type"),
              color: f.get("color"),
              icon: f.get("icon"),
              opening: String(f.get("opening")).trim()
                ? minor(String(f.get("opening")))
                : 0,
            };
          if (kind === "category")
            data = {
              name: f.get("name"),
              nameAr: f.get("nameAr"),
              type,
              parentId: f.get("parent") || null,
              color: f.get("color"),
              icon: f.get("icon"),
            };
          if (kind === "budget")
            data = {
              amount: minor(String(f.get("amount"))),
              categoryId: f.get("category") || null,
              month: f.get("month"),
            };
          if (kind === "rule")
            data = {
              name: f.get("name"),
              amount: minor(String(f.get("amount"))),
              type,
              accountId: f.get("account"),
              categoryId: f.get("category"),
              start: f.get("date"),
              unit: f.get("unit"),
              interval: Number(f.get("interval")),
              auto: f.get("auto") === "on",
            };
          await submit(data);
        } catch (e) {
          setError((e as Error).message);
        }
      }}
    >
      {kind !== "budget" && (
        <label>
          {t("Name")}
          <input name="name" autoFocus required maxLength={100} />
        </label>
      )}
      {kind === "account" && (
        <>
          <label>
            {t("Type")}
            <select name="type">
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
          </label>
          <label>
            {t("Opening balance")}
            <input name="opening" inputMode="decimal" placeholder="0.00" />
          </label>
        </>
      )}
      {["category", "rule"].includes(kind) && (
        <label>
          {t("Type")}
          <select
            name="type"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="expense">{t("Expense")}</option>
            <option value="income">{t("Income")}</option>
          </select>
        </label>
      )}
      {kind === "category" && (
        <>
          <label>
            الاسم بالعربية · {t("Optional")}
            <input name="nameAr" maxLength={100} />
          </label>
          <label>
            {t("Parent category")}
            <select name="parent">
              <option value="">—</option>
              {state.categories
                .filter((c) => c.type === type && !c.parentId && !c.archived)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
        </>
      )}
      {["account", "category"].includes(kind) && (
        <div className="form-grid">
          <label>
            {t("Color")}
            <input name="color" type="color" defaultValue="#568e7c" />
          </label>
          <label>
            {t("Icon")}
            <select name="icon">
              {[
                "wallet",
                "landmark",
                "credit",
                "utensils",
                "car",
                "home",
                "shopping",
                "heart",
                "play",
                "zap",
                "briefcase",
                "laptop",
                "gift",
                "grid",
              ].map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      {["rule", "budget"].includes(kind) && (
        <>
          <label>
            {t("Amount")}
            <input
              required
              name="amount"
              inputMode="decimal"
              placeholder="0.00"
            />
          </label>
          <label>
            {t("Category")}
            <select name="category">
              <option value="">
                {kind === "budget" ? t("Overall budget") : t("Choose category")}
              </option>
              {state.categories
                .filter(
                  (c) =>
                    !c.archived &&
                    c.type === (kind === "budget" ? "expense" : type),
                )
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
        </>
      )}
      {kind === "budget" && (
        <label>
          {t("Month")}
          <input
            type="month"
            name="month"
            required
            defaultValue={today(state.preferences.timezone).slice(0, 7)}
          />
        </label>
      )}
      {kind === "rule" && (
        <>
          <label>
            {t("Account")}
            <select name="account" required>
              {state.accounts
                .filter((a) => !a.archived)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
          <div className="form-grid">
            <label>
              {t("Start date")}
              <input
                type="date"
                name="date"
                required
                defaultValue={today(state.preferences.timezone)}
              />
            </label>
            <label>
              {t("Frequency")}
              <select name="unit">
                <option value="month">{t("Monthly")}</option>
                <option value="week">{t("Weekly")}</option>
                <option value="year">{t("Yearly")}</option>
                <option value="day">{t("Daily")}</option>
              </select>
            </label>
          </div>
          <label>
            {t("Interval")}
            <input
              type="number"
              name="interval"
              min="1"
              max="365"
              defaultValue="1"
              required
            />
          </label>
          <label className="checkbox-label">
            <input type="checkbox" name="auto" />
            {t("Automatic posting")}
          </label>
          <p className="help-text">
            Manual confirmation is the default. Monthly rules use the last day
            in short months, then return to the original day. February 29
            returns in leap years.
          </p>
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary full" disabled={busy}>
        <Icon name="check" size={17} />
        {t("Save")}
      </button>
    </form>
  );
}
