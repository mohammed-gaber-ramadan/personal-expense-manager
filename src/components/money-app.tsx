"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { State, Transaction, Kind, Attachment, Rule } from "@/lib/model";
import { demoState, restoreDemoState } from "@/lib/demo";
import {
  money,
  plainAmount,
  CURRENCY_CODES,
  totals,
  balance,
  categoryUsage,
  minor,
  occurrences,
  flowSeries,
  digits,
  monthEnd,
  today,
  priorRange,
  delta,
  pendingTotals,
  incomeSources,
  spendingByMethod,
  largestExpenses,
  SYSTEM_CATEGORIES,
} from "@/lib/finance";
import {
  filterLedger,
  readFilters,
  writeFilters,
  activeFilterCount,
  allLabels,
  NO_FILTERS,
  type LedgerFilters,
} from "@/lib/ledger";
import {
  AccountForm,
  AdjustForm,
  MethodForm,
  CategoryForm,
  ReassignForm,
} from "./manage-forms";
import { SecuritySettings } from "./security-settings";
import { MobileMenu } from "./mobile-menu";
import { Landing } from "./landing";
import { Appearance } from "./appearance";
import { FlowChart, DonutChart } from "./charts";
import { applyBrandIcon } from "@/lib/brand-icon";
import { Callout } from "./callout";
import { GuideContent } from "./guide";
import {
  AttachmentPicker,
  AttachmentGallery,
  AttachmentViewer,
} from "./attachments";
import { demoBackupFiles, demoRestoreFiles } from "@/lib/attachment-client";
import { RuleForm, scheduleText, nextDates } from "./rule-form";
import { timeZoneGroups, zoneLabel } from "@/lib/time-zones";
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
  | "settings"
  | "guide";
type NavView = Exclude<View, "guide">;
const nav: NavView[] = [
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
/** Page name shown in the heading and breadcrumb (English key for t()). */
const pageName = (v: View) =>
  v === "backups"
    ? "Backups & restore"
    : v === "guide"
      ? "Guide & what's new"
      : title(v);
const MENU_HINTS: Record<NavView, string> = {
  overview: "Totals, trends and balances",
  transactions: "Every record, searchable",
  plan: "Bills, recurring and budgets",
  accounts: "Cash, bank, cards and wallets",
  categories: "Expense and income trees",
  reports: "Breakdowns and exports",
  backups: "Encrypted copies and restore",
  settings: "Profile, language and security",
};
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
    [filters, setFilters] = useState<LedgerFilters>(NO_FILTERS),
    [catTab, setCatTab] = useState<"expense" | "income">("expense"),
    [target, setTarget] = useState(""),
    [google, setGoogle] = useState(false),
    [undo, setUndo] = useState<{ action: string; id: string } | null>(null),
    [toast, setToast] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [more, setMore] = useState(false),
    [shownTheme, setShownTheme] = useState<"light" | "dark">("light"),
    [viewer, setViewer] = useState<{
      items: Attachment[];
      index: number;
      title?: string;
    } | null>(null),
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
    // The guide is a page of the app too, so ?view=guide opens it inside the app layout.
    if (nav.includes(v as NavView) || v === "guide") setView(v as View);
    setFilters(readFilters(params));
    const linkedMonth = /^\d{4}-\d{2}$/.test(params.get("month") || "")
      ? params.get("month")!
      : "";
    if (linkedMonth) setMonth(linkedMonth);
    if (
      ["month", "last", "year", "today", "custom"].includes(
        params.get("period") || "",
      )
    )
      setPeriod(params.get("period")!);
    const dateOk = (s: string | null) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
    if (dateOk(params.get("from")) && dateOk(params.get("to")))
      setRange({ from: params.get("from")!, to: params.get("to")! });
    const loadDemo = () => {
      let next: State;
      try {
        const raw = localStorage.getItem("pem-demo-v1");
        next = restoreDemoState(
          raw,
          localStorage.getItem("pem-demo-repeats-v1") === "1",
        );
      } catch {
        next = demoState();
      }
      setState(next);
      try {
        localStorage.setItem("pem-demo-v1", JSON.stringify(next));
        localStorage.setItem("pem-demo-repeats-v1", "1");
      } catch {}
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
          setGoogle(!!body.providers?.google);
          if (!linkedMonth)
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
    // The sun/moon icon follows this resolved value, so it always matches what is on screen,
    // including when "Follow system" flips with the device.
    const apply = () => {
      const resolved =
        p.theme === "system"
          ? matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light"
          : p.theme;
      document.documentElement.dataset.theme = resolved;
      setShownTheme(resolved);
      applyBrandIcon();
    };
    // The colour theme comes from the saved profile, so it follows the user to any device.
    document.documentElement.dataset.palette = p.palette || "evergreen";
    apply();
    localStorage.setItem(
      "pem-display",
      JSON.stringify({
        theme: p.theme,
        language: p.language,
        palette: p.palette || "evergreen",
      }),
    );
    const m = matchMedia("(prefers-color-scheme: dark)");
    m.addEventListener("change", apply);
    return () => m.removeEventListener("change", apply);
  }, [
    state?.preferences.language,
    state?.preferences.theme,
    state?.preferences.palette,
  ]);
  useEffect(() => {
    if (!modal) setTarget("");
  }, [modal]);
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
  const friendly = (msg: string) =>
    t(
      msg
        .replace(/^CONFLICT:\s*/, "")
        .replace(/^UNAUTHORIZED$/, "Your session ended. Please sign in again."),
    );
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
      const reversible: Record<string, string> = {
        trash: "restoreTransaction",
        restoreTransaction: "trash",
        archiveAccount: "archiveAccount",
        archiveCategory: "archiveCategory",
        archiveMethod: "archiveMethod",
      };
      const itemId = (data as { id?: string })?.id;
      setUndo(
        reversible[action] && itemId
          ? { action: reversible[action], id: itemId }
          : null,
      );
      setToast(
        t(
          action === "trash"
            ? "Moved to trash"
            : action.startsWith("archive")
              ? "Archive status changed"
              : "Saved successfully",
        ),
      );
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
      return false;
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  /** Navigate; passing filters starts a fresh, exact drill-down that keeps the current period. */
  function go(v: View, drill?: Partial<LedgerFilters>) {
    setView(v);
    setMore(false);
    setLimit(20);
    if (drill) setFilters({ ...NO_FILTERS, ...drill });
    if (v === "categories" && drill?.type)
      setCatTab(drill.type === "income" ? "income" : "expense");
  }
  // LED-02: the address bar always mirrors view, period and every ledger filter, so links reopen the same records.
  useEffect(() => {
    if (mode === "loading" || mode === "guest") return;
    const p = new URLSearchParams({ view });
    if (mode === "demo") p.set("demo", "1");
    if (period !== "month") p.set("period", period);
    if (period === "custom") {
      p.set("from", range.from);
      p.set("to", range.to);
    } else p.set("month", month);
    if (view === "transactions") writeFilters(filters, p);
    const next = "?" + p;
    if (location.search !== next) history.replaceState(null, "", next);
  }, [mode, view, period, range, month, filters]);
  const setFilter = (patch: Partial<LedgerFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setLimit(20);
  };
  function startDemo() {
    let next: State;
    try {
      next = restoreDemoState(
        localStorage.getItem("pem-demo-v1"),
        localStorage.getItem("pem-demo-repeats-v1") === "1",
      );
      localStorage.setItem("pem-demo-v1", JSON.stringify(next));
      localStorage.setItem("pem-demo-repeats-v1", "1");
    } catch {
      next = demoState();
    }
    setState(next);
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
  if (mode === "guest" || !state) return <Landing error={error} />;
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
  const transactions = filterLedger(state, filters, from, to, catName);
  const recent = filterLedger(state, NO_FILTERS, from, to, catName);
  const prior = priorRange(from, to),
    previous = totals(state, prior.from, prior.to),
    pending = pendingTotals(state, from, to),
    sources = incomeSources(state, from, to),
    methods = spendingByMethod(state, from, to),
    largest = largestExpenses(state, from, to, 5),
    methodName = (id: string) =>
      id === "none"
        ? t("No payment method")
        : state.methods.find((m) => m.id === id)?.name || t("Unknown"),
    accountName = (id?: string) =>
      state.accounts.find((a) => a.id === id)?.name || "—",
    dateText = (d: string) =>
      new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(d + "T12:00:00Z")),
    labels = allLabels(state),
    filterCount = activeFilterCount(filters);
  const change = (now: number, before: number, goodWhenUp: boolean) => {
    const d = delta(now, before);
    if (d === null)
      return <small className="delta neutral">{t("No prior data")}</small>;
    const up = d > 0,
      good = d === 0 || up === goodWhenUp;
    return (
      <small
        className={"delta " + (good ? "good" : "bad")}
        title={`${t("Previous period")}: ${dateText(prior.from)} – ${dateText(prior.to)}`}
      >
        <bdi>
          {up ? "▲" : d < 0 ? "▼" : "•"}{" "}
          {new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en", {
            maximumFractionDigits: 1,
          }).format(Math.abs(d))}
          %
        </bdi>{" "}
        {t("vs previous period")}
      </small>
    );
  };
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
        <strong>
          <bdi>{tx.payee || t(title(tx.type))}</bdi>
          {tx.ruleId && (
            <span className="row-badge" title={t("Repeating")}>
              <Icon name="repeat" size={12} />
              <span className="sr-only">{t("Repeating")}</span>
            </span>
          )}
          {!!tx.attachments?.length && (
            <span className="row-badge" title={t("Attachments")}>
              <Icon name="paperclip" size={12} />
              {tx.attachments.length}
              <span className="sr-only"> {t("Attachments")}</span>
            </span>
          )}
        </strong>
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
  // DASH-01 charts: one calendar-aware series shared by the cards, overview and reports.
  const series = flowSeries(state, from, to);
  const bins = series.points;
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
  const binLabel = (b: (typeof bins)[number]) =>
    b.from === b.to
      ? dateText(b.from)
      : series.unit === "month"
        ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(b.from + "T12:00:00Z"))
        : dateText(b.from) + " – " + dateText(b.to);
  function openBin(bin: (typeof bins)[number], kind?: string) {
    setPeriod("custom");
    setRange({ from: bin.from, to: bin.to });
    go("transactions", kind ? { type: kind } : {});
  }
  const chart = (
    <FlowChart
      points={bins}
      unit={series.unit}
      fmt={fmt}
      lang={lang}
      t={t}
      label={binLabel}
      unitScale={10 ** digits(p.currency)}
      onOpen={(b, kind) => openBin(b, kind)}
    />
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
          <button
            className={
              "nav-item nav-separated" + (view === "guide" ? " selected" : "")
            }
            onClick={() => go("guide")}
            aria-label={t("Guide & what's new")}
            title={t("Guide & what's new")}
            aria-current={view === "guide" ? "page" : undefined}
          >
            <Icon name="book" />
            <span>{t("Guide & what's new")}</span>
          </button>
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
          <button
            className="icon-button menu-button"
            aria-label={t("Open main menu")}
            aria-haspopup="dialog"
            aria-expanded={more}
            onClick={() => setMore(true)}
          >
            <Icon name="menu" size={21} />
          </button>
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
              className="icon-button theme-toggle"
              onClick={() =>
                act(
                  "preferences",
                  { ...p, theme: shownTheme === "dark" ? "light" : "dark" },
                  false,
                )
              }
              aria-label={t("Dark theme")}
              aria-pressed={shownTheme === "dark"}
              title={t(
                shownTheme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme",
              )}
            >
              <Icon name={shownTheme === "dark" ? "sun" : "moon"} size={19} />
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
            <Callout
              tone="warning"
              compact
              icon="globe"
              title={t("You’re offline")}
            >
              {t(
                mode === "demo"
                  ? "Demo changes are saved on this browser."
                  : "Reconnect before saving changes.",
              )}
            </Callout>
          )}
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {view === "overview"
                  ? t("Your money, at a glance")
                  : t("Personal workspace")}
              </div>
              <h1>
                {t(pageName(view))}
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
                    guide: "Learn the essentials in ten minutes.",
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
                    {name === "Income"
                      ? change(total.income, previous.income, true)
                      : name === "Expenses"
                        ? change(total.expenses, previous.expenses, false)
                        : change(total.flow, previous.flow, true)}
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
              {pending.count > 0 && (
                <button
                  className="notice pending-notice"
                  onClick={() => go("transactions", { status: "pending" })}
                >
                  <Icon name="pending" size={18} />
                  <span>
                    <strong>
                      {pending.count} {t("pending records")}
                    </strong>{" "}
                    · {t("Income")} <bdi>{fmt(pending.income)}</bdi> ·{" "}
                    {t("Net expenses")} <bdi>{fmt(pending.expenses)}</bdi> —{" "}
                    {t("not included in the totals above until posted.")}
                  </span>
                  <Icon name="arrow" size={15} />
                </button>
              )}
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
                  <DonutChart
                    items={breakdown.map((c) => ({
                      id: c.id,
                      label: catName(c.id),
                      amount: c.used,
                      color: c.color,
                    }))}
                    fmt={fmt}
                    t={t}
                    lang={lang}
                    title={t("Total spending")}
                    subtitle={dateText(from) + " – " + dateText(to)}
                    onOpen={(id) => go("transactions", { category: id })}
                  />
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
              <div className="insight-grid">
                {(
                  [
                    [
                      "Income sources",
                      sources.map((x) => ({
                        key: x.id,
                        label: catName(x.id),
                        amount: x.amount,
                        color: state.categories.find((c) => c.id === x.id)
                          ?.color,
                        open: () =>
                          go("transactions", {
                            type: "income",
                            category: x.id,
                          }),
                      })),
                      total.income,
                    ],
                    [
                      "Spending by payment method",
                      methods.map((x) => ({
                        key: x.id,
                        label: methodName(x.id),
                        amount: x.amount,
                        color: undefined,
                        open: () => go("transactions", { method: x.id }),
                      })),
                      total.expenses,
                    ],
                  ] as const
                ).map(([heading, items, whole]) => (
                  <section className="panel insight-panel" key={heading}>
                    <h2>{t(heading)}</h2>
                    {items.length ? (
                      <ul className="bar-list">
                        {items.map((x) => (
                          <li key={x.key}>
                            <button onClick={x.open}>
                              <span className="bar-label">
                                <span>{x.label}</span>
                                <strong>
                                  <bdi>{fmt(x.amount)}</bdi>
                                </strong>
                              </span>
                              <span className="meter" aria-hidden="true">
                                <i
                                  style={{
                                    inlineSize:
                                      Math.max(
                                        2,
                                        Math.min(
                                          100,
                                          whole > 0
                                            ? (x.amount * 100) / whole
                                            : 0,
                                        ),
                                      ) + "%",
                                    background: x.color,
                                  }}
                                />
                              </span>
                              <small className="muted">
                                {whole > 0
                                  ? Math.round((x.amount * 100) / whole)
                                  : 0}
                                %
                              </small>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="muted">
                        {t("Nothing posted in this period.")}
                      </p>
                    )}
                  </section>
                ))}
                <section className="panel insight-panel">
                  <h2>{t("Largest expenses")}</h2>
                  {largest.length ? (
                    <ol className="bar-list">
                      {largest.map((x) => (
                        <li key={x.id}>
                          <button
                            onClick={() => {
                              setEditing(x);
                              setModal("detail");
                            }}
                          >
                            <span className="bar-label">
                              <span>
                                {x.payee || catName(x.categoryId)}
                                <small className="muted">
                                  {" "}
                                  · {catName(x.categoryId)} · {dateText(x.date)}
                                </small>
                              </span>
                              <strong>
                                <bdi>{fmt(x.amount)}</bdi>
                              </strong>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="muted">
                      {t("Nothing posted in this period.")}
                    </p>
                  )}
                </section>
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
                  {recent.slice(0, 5).map(row)}
                  {!recent.length && (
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
                      value={filters.q}
                      onChange={(e) => setFilter({ q: e.target.value })}
                    />
                  </div>
                  <select
                    aria-label={t("Type")}
                    value={filters.type}
                    onChange={(e) => setFilter({ type: e.target.value })}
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
                    value={filters.account}
                    onChange={(e) => setFilter({ account: e.target.value })}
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
                    value={filters.category}
                    onChange={(e) => setFilter({ category: e.target.value })}
                  >
                    <option value="all">{t("All categories")}</option>
                    <option value="uncategorized">
                      {t("Uncategorized (both trees)")}
                    </option>
                    {(["expense", "income"] as const).map((kind) => (
                      <optgroup
                        key={kind}
                        label={t(kind === "income" ? "Income" : "Expenses")}
                      >
                        {state.categories
                          .filter((c) => c.type === kind && !c.parentId)
                          .flatMap((c) => [
                            c,
                            ...state.categories.filter(
                              (x) => x.parentId === c.id,
                            ),
                          ])
                          .map((c) => (
                            <option value={c.id} key={c.id}>
                              {c.parentId ? "  ↳ " : ""}
                              {catName(c.id)}
                              {c.archived ? " · " + t("Archived") : ""}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                  <select
                    aria-label={t("Payment method")}
                    value={filters.method}
                    onChange={(e) => setFilter({ method: e.target.value })}
                  >
                    <option value="all">{t("All payment methods")}</option>
                    <option value="none">{t("No payment method")}</option>
                    {state.methods.map((m) => (
                      <option value={m.id} key={m.id}>
                        {m.name} · {accountName(m.accountId)}
                        {m.archived ? " · " + t("Archived") : ""}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t("Label")}
                    value={filters.label}
                    onChange={(e) => setFilter({ label: e.target.value })}
                  >
                    <option value="all">{t("All labels")}</option>
                    {labels.map((l) => (
                      <option value={l} key={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t("Attachments")}
                    value={filters.files}
                    onChange={(e) => setFilter({ files: e.target.value })}
                  >
                    <option value="all">{t("With or without files")}</option>
                    <option value="with">{t("With receipts or files")}</option>
                  </select>
                  <select
                    aria-label={t("Status")}
                    value={filters.status}
                    onChange={(e) => setFilter({ status: e.target.value })}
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
                  <label className="range-field">
                    {t("Min amount")}
                    <input
                      inputMode="decimal"
                      value={filters.min}
                      onChange={(e) => setFilter({ min: e.target.value })}
                      placeholder="0.00"
                    />
                  </label>
                  <label className="range-field">
                    {t("Max amount")}
                    <input
                      inputMode="decimal"
                      value={filters.max}
                      onChange={(e) => setFilter({ max: e.target.value })}
                      placeholder="0.00"
                    />
                  </label>
                  <select
                    aria-label={t("Sort")}
                    value={filters.sort}
                    onChange={(e) =>
                      setFilter({
                        sort: e.target.value as LedgerFilters["sort"],
                      })
                    }
                  >
                    {[
                      ["date-desc", "Newest first"],
                      ["date-asc", "Oldest first"],
                      ["amount-desc", "Largest amount"],
                      ["amount-asc", "Smallest amount"],
                    ].map(([v, n]) => (
                      <option key={v} value={v}>
                        {t(n)}
                      </option>
                    ))}
                  </select>
                  {filterCount > 0 && (
                    <button
                      className="text-button"
                      onClick={() =>
                        setFilters({ ...NO_FILTERS, sort: filters.sort })
                      }
                    >
                      <Icon name="close" size={14} />
                      {t("Clear filters")} ({filterCount})
                    </button>
                  )}
                </div>
                <p className="muted range-caption">
                  <Icon name="filter" size={14} /> {dateText(from)} –{" "}
                  {dateText(to)}
                  {filters.status === "trash" && " · " + t("Showing trash")}
                </p>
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
                      setFilters(NO_FILTERS);
                      if (period !== "year") setPeriod("year");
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
                <div className="card-actions">
                  <button
                    className="button"
                    onClick={() => {
                      setTarget("");
                      setModal("method");
                    }}
                    disabled={!activeAccounts.length}
                  >
                    <Icon name="card" size={16} />
                    {t("Add payment method")}
                  </button>
                  <button
                    className="button primary"
                    onClick={() => {
                      setTarget("");
                      setModal("account");
                    }}
                  >
                    <Icon name="plus" size={16} />
                    {t("New account")}
                  </button>
                </div>
              </div>
              {!state.accounts.length && (
                <Empty
                  title={t("No accounts yet")}
                  text={t(
                    "Add the cash, bank, card or e-wallet accounts you use.",
                  )}
                  action={() => setModal("account")}
                  button={t("New account")}
                />
              )}
              <div className="entity-grid">
                {[
                  ...activeAccounts,
                  ...state.accounts.filter((a) => a.archived),
                ].map((a, index) => {
                  const own = state.methods.filter((m) => m.accountId === a.id);
                  return (
                    <article
                      className={
                        "panel entity-card" + (a.archived ? " is-archived" : "")
                      }
                      key={a.id}
                    >
                      <div className="entity-title">
                        <span
                          className="category-icon"
                          style={{ color: a.color, background: a.color + "15" }}
                        >
                          <Icon name={a.icon} size={25} />
                        </span>
                        <span className="pill">
                          {a.archived
                            ? t("Archived")
                            : a.type === "credit"
                              ? t("Liability")
                              : t("Asset") + " · " + t(title(a.type))}
                        </span>
                      </div>
                      <h2>{a.name}</h2>
                      <div className="metric-value">
                        <bdi>
                          {fmt(
                            a.type === "credit"
                              ? -balance(state, a)
                              : balance(state, a),
                          )}
                        </bdi>
                      </div>
                      <small className="muted">
                        {a.type === "credit"
                          ? t("Amount owed")
                          : t("Current balance")}
                      </small>
                      <ul
                        className="method-list"
                        aria-label={t("Payment methods")}
                      >
                        {own.map((m) => (
                          <li
                            key={m.id}
                            className={m.archived ? "is-archived" : ""}
                          >
                            <Icon
                              name={
                                m.type === "cash"
                                  ? "cash"
                                  : m.type === "wallet"
                                    ? "phone"
                                    : "card"
                              }
                              size={15}
                            />
                            <span>
                              {m.name}
                              {m.archived && (
                                <small className="muted">
                                  {" "}
                                  · {t("Archived")}
                                </small>
                              )}
                            </span>
                            <button
                              className="icon-button small"
                              aria-label={t("Edit") + " " + m.name}
                              onClick={() => {
                                setTarget(m.id);
                                setModal("method");
                              }}
                            >
                              <Icon name="edit" size={14} />
                            </button>
                            <button
                              className="icon-button small"
                              aria-label={
                                t(m.archived ? "Restore" : "Archive") +
                                " " +
                                m.name
                              }
                              onClick={() =>
                                act("archiveMethod", { id: m.id }, false)
                              }
                            >
                              <Icon
                                name={m.archived ? "restore" : "archive"}
                                size={14}
                              />
                            </button>
                          </li>
                        ))}
                        {!own.length && (
                          <li className="muted">{t("No payment methods")}</li>
                        )}
                      </ul>
                      <div className="card-actions wrap">
                        <button
                          className="text-button"
                          onClick={() => go("transactions", { account: a.id })}
                        >
                          {t("Register")}
                          <Icon name="arrow" size={14} />
                        </button>
                        {!a.archived && (
                          <>
                            <button
                              className="icon-button"
                              aria-label={t("Adjust balance") + " " + a.name}
                              title={t("Adjust balance")}
                              onClick={() => {
                                setTarget(a.id);
                                setModal("adjust");
                              }}
                            >
                              <Icon name="adjustment" size={16} />
                            </button>
                            <button
                              className="icon-button"
                              aria-label={t("Edit") + " " + a.name}
                              title={t("Edit")}
                              onClick={() => {
                                setTarget(a.id);
                                setModal("account");
                              }}
                            >
                              <Icon name="edit" size={16} />
                            </button>
                            <button
                              className="icon-button"
                              aria-label={t("Move up") + " " + a.name}
                              title={t("Move up")}
                              disabled={index === 0}
                              onClick={() =>
                                act(
                                  "moveAccount",
                                  { id: a.id, direction: -1 },
                                  false,
                                )
                              }
                            >
                              <Icon name="up" size={16} />
                            </button>
                            <button
                              className="icon-button"
                              aria-label={t("Move down") + " " + a.name}
                              title={t("Move down")}
                              disabled={index === activeAccounts.length - 1}
                              onClick={() =>
                                act(
                                  "moveAccount",
                                  { id: a.id, direction: 1 },
                                  false,
                                )
                              }
                            >
                              <Icon name="down" size={16} />
                            </button>
                          </>
                        )}
                        <button
                          className="icon-button"
                          aria-label={
                            t(a.archived ? "Restore" : "Archive") + " " + a.name
                          }
                          title={t(a.archived ? "Restore" : "Archive")}
                          onClick={() =>
                            act("archiveAccount", { id: a.id }, false)
                          }
                        >
                          <Icon
                            name={a.archived ? "restore" : "archive"}
                            size={16}
                          />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
          {view === "categories" && (
            <>
              <div className="section-title">
                <div className="tabs" role="tablist">
                  {(["expense", "income"] as const).map((v) => (
                    <button
                      role="tab"
                      aria-selected={catTab === v}
                      className={catTab === v ? "active" : ""}
                      onClick={() => setCatTab(v)}
                      key={v}
                    >
                      {t(v === "income" ? "Income" : "Expenses")}
                    </button>
                  ))}
                </div>
                <button
                  className="button primary"
                  onClick={() => {
                    setTarget("");
                    setModal("category");
                  }}
                >
                  <Icon name="plus" size={16} />
                  {t("New category")}
                </button>
              </div>
              <ul
                className="category-tree"
                aria-label={t(catTab === "income" ? "Income" : "Expenses")}
              >
                {state.categories
                  .filter((c) => c.type === catTab && !c.parentId)
                  .flatMap((p) => [
                    p,
                    ...state.categories.filter((c) => c.parentId === p.id),
                  ])
                  .map((c) => {
                    const siblings = state.categories.filter(
                      (o) => o.type === c.type && o.parentId === c.parentId,
                    );
                    const pos = siblings.findIndex((o) => o.id === c.id);
                    const system = SYSTEM_CATEGORIES.includes(c.id);
                    const ruleUse = state.rules.filter(
                      (r) => r.categoryId === c.id && !r.paused,
                    ).length;
                    const records = state.transactions.filter(
                      (x) => x.categoryId === c.id,
                    ).length;
                    return (
                      <li
                        className={
                          "panel category-card" +
                          (c.parentId ? " child-category" : "") +
                          (c.archived ? " is-archived" : "")
                        }
                        key={c.id}
                      >
                        <span
                          className="category-icon"
                          style={{ color: c.color, background: c.color + "18" }}
                        >
                          <Icon name={c.icon} />
                        </span>
                        <div className="category-text">
                          <h3>
                            <bdi>{catName(c.id)}</bdi>
                          </h3>
                          <small className="muted">
                            {c.archived ? t("Archived") + " · " : ""}
                            {records} {t("records")}
                            {ruleUse > 0 &&
                              ` · ${ruleUse} ${t("active recurring rules")}`}
                            {system && " · " + t("Always available")}
                          </small>
                        </div>
                        <div className="row-actions">
                          <button
                            className="icon-button"
                            aria-label={t("Show records") + " " + catName(c.id)}
                            title={t("Show records")}
                            onClick={() =>
                              go("transactions", { category: c.id })
                            }
                          >
                            <Icon name="transactions" size={16} />
                          </button>
                          {!c.archived && (
                            <>
                              <button
                                className="icon-button"
                                aria-label={t("Edit") + " " + catName(c.id)}
                                title={t("Edit")}
                                onClick={() => {
                                  setTarget(c.id);
                                  setModal("category");
                                }}
                              >
                                <Icon name="edit" size={16} />
                              </button>
                              <button
                                className="icon-button"
                                aria-label={t("Move up") + " " + catName(c.id)}
                                title={t("Move up")}
                                disabled={pos === 0}
                                onClick={() =>
                                  act(
                                    "moveCategory",
                                    { id: c.id, direction: -1 },
                                    false,
                                  )
                                }
                              >
                                <Icon name="up" size={16} />
                              </button>
                              <button
                                className="icon-button"
                                aria-label={
                                  t("Move down") + " " + catName(c.id)
                                }
                                title={t("Move down")}
                                disabled={pos === siblings.length - 1}
                                onClick={() =>
                                  act(
                                    "moveCategory",
                                    { id: c.id, direction: 1 },
                                    false,
                                  )
                                }
                              >
                                <Icon name="down" size={16} />
                              </button>
                            </>
                          )}
                          {!system && (
                            <>
                              {!c.archived && records > 0 && (
                                <button
                                  className="icon-button"
                                  aria-label={
                                    t("Move records and archive") +
                                    " " +
                                    catName(c.id)
                                  }
                                  title={t("Move records and archive")}
                                  onClick={() => {
                                    setTarget(c.id);
                                    setModal("reassign");
                                  }}
                                >
                                  <Icon name="transfer" size={16} />
                                </button>
                              )}
                              <button
                                className="icon-button"
                                aria-label={
                                  t(c.archived ? "Restore" : "Archive") +
                                  " " +
                                  catName(c.id)
                                }
                                title={
                                  ruleUse && !c.archived
                                    ? t("Pause its recurring rules first")
                                    : t(c.archived ? "Restore" : "Archive")
                                }
                                onClick={() =>
                                  act("archiveCategory", { id: c.id }, false)
                                }
                              >
                                <Icon
                                  name={c.archived ? "restore" : "archive"}
                                  size={16}
                                />
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
              </ul>
              <p className="muted">
                {t(
                  "Archived categories stay in reports and past records, but can no longer be chosen for new ones.",
                )}
              </p>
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
                      onClick={() => {
                        setTarget("");
                        setModal("rule");
                      }}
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
                      action={() => {
                        setTarget("");
                        setModal("rule");
                      }}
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
              <section
                className="panel rules-panel"
                id="recurring"
                aria-labelledby="recurring-title"
              >
                <div className="panel-heading">
                  <div>
                    <h2 id="recurring-title">{t("Repeating records")}</h2>
                    <p>
                      {t(
                        "Expenses and income that repeat every day, week, month or year.",
                      )}
                    </p>
                  </div>
                  <button
                    className="button primary"
                    onClick={() => {
                      setTarget("");
                      setModal("rule");
                    }}
                  >
                    <Icon name="plus" size={16} />
                    {t("New repeating record")}
                  </button>
                </div>
                {!state.rules.length && (
                  <Empty
                    title={t("Nothing repeats yet")}
                    text={t(
                      "Choose “Repeat” when you add an expense, or create a repeating record here.",
                    )}
                    action={() => {
                      setTarget("");
                      setModal("rule");
                    }}
                    button={t("New repeating record")}
                  />
                )}
                <ul className="rule-list">
                  {state.rules.map((r) => {
                    const next = nextDates(
                      r,
                      current,
                      1,
                      state.occurrences
                        .filter(
                          (o) => o.ruleId === r.id && o.status !== "scheduled",
                        )
                        .map((o) => o.due),
                    )[0];
                    const ended = !next;
                    const status = r.paused
                      ? "Paused"
                      : ended
                        ? "Ended"
                        : "Active";
                    const posted = state.transactions.filter(
                      (x) => x.ruleId === r.id && !x.trashed,
                    ).length;
                    return (
                      <li className="rule-card" key={r.id}>
                        <span className={"rule-icon " + r.type}>
                          <Icon
                            name={r.type === "income" ? "income" : "repeat"}
                            size={18}
                          />
                        </span>
                        <div className="rule-main">
                          <strong>
                            <bdi>{r.name}</bdi>
                          </strong>
                          <small className="muted">
                            {scheduleText(t, r)} · {catName(r.categoryId)} ·{" "}
                            {accountName(r.accountId)}
                            {r.auto ? " · " + t("Automatic posting") : ""}
                          </small>
                          <small className="muted">
                            {ended
                              ? t("No more dates")
                              : `${t("Next")}: ${dateText(next)}`}
                            {r.end ? ` · ${t("Ends")} ${dateText(r.end)}` : ""}
                            {posted ? ` · ${posted} ${t("posted")}` : ""}
                          </small>
                        </div>
                        <div className="rule-side">
                          <strong
                            className={r.type === "income" ? "positive" : ""}
                          >
                            <bdi>{fmt(r.amount)}</bdi>
                          </strong>
                          <span
                            className={"status-pill " + status.toLowerCase()}
                          >
                            {t(status)}
                          </span>
                        </div>
                        <div className="row-actions">
                          <button
                            className="icon-button"
                            aria-label={t("Edit") + " " + r.name}
                            title={t("Edit")}
                            onClick={() => {
                              setTarget(r.id);
                              setModal("rule");
                            }}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            className="icon-button"
                            aria-label={
                              t(r.paused ? "Resume" : "Pause") + " " + r.name
                            }
                            title={t(r.paused ? "Resume" : "Pause")}
                            onClick={() =>
                              act("pauseRule", { id: r.id }, false)
                            }
                          >
                            <Icon
                              name={r.paused ? "play" : "pause"}
                              size={16}
                            />
                          </button>
                          <button
                            className="icon-button"
                            aria-label={
                              t("Delete repeating record") + " " + r.name
                            }
                            title={t("Delete repeating record")}
                            onClick={() => {
                              setTarget(r.id);
                              setModal("deleteRule");
                            }}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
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
              {(() => {
                const withFiles = recent.filter((x) => x.attachments?.length);
                return (
                  <section
                    className="panel receipts-panel"
                    aria-labelledby="receipts-title"
                  >
                    <div className="panel-heading">
                      <div>
                        <h2 id="receipts-title">
                          <Icon name="paperclip" size={17} />{" "}
                          {t("Receipts and files")}
                        </h2>
                        <p>
                          {dateText(from)} – {dateText(to)} · {withFiles.length}{" "}
                          {t("records")}
                        </p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => go("transactions", { files: "with" })}
                      >
                        {t("Show in Transactions")}
                        <Icon name="arrow" size={14} />
                      </button>
                    </div>
                    {withFiles.length ? (
                      <div className="report-table-wrap">
                        <table className="receipts-table">
                          <caption className="sr-only">
                            {t("Receipts and files")}
                          </caption>
                          <thead>
                            <tr>
                              <th>{t("Date")}</th>
                              <th>{t("Record")}</th>
                              <th>{t("Amount")}</th>
                              <th>{t("Files")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {withFiles.map((x) => (
                              <tr key={x.id}>
                                <td>{dateText(x.date)}</td>
                                <td>
                                  <button
                                    className="text-button"
                                    onClick={() => {
                                      setEditing(x);
                                      setModal("detail");
                                    }}
                                  >
                                    <bdi>
                                      {x.payee || catName(x.categoryId)}
                                    </bdi>
                                  </button>
                                  <small className="muted">
                                    {" "}
                                    · {catName(x.categoryId)}
                                  </small>
                                </td>
                                <td>
                                  <bdi>{fmt(x.amount)}</bdi>
                                </td>
                                <td>
                                  <AttachmentGallery
                                    compact
                                    mode={mode === "server" ? "server" : "demo"}
                                    items={x.attachments!}
                                    t={t}
                                    lang={lang}
                                    onOpen={(index) =>
                                      setViewer({
                                        items: x.attachments!,
                                        index,
                                        title: x.payee || catName(x.categoryId),
                                      })
                                    }
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <Empty
                        title={t("No receipts in this period")}
                        text={t(
                          "Attach a photo or PDF when you add or edit an expense.",
                        )}
                      />
                    )}
                  </section>
                );
              })()}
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
                          file = await encryptBackup(
                            state,
                            pass,
                            await demoBackupFiles(
                              state.transactions.flatMap(
                                (x) => x.attachments || [],
                              ),
                            ),
                          );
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
                          if (f.size > 48 * 1024 * 1024) {
                            setError("Backup exceeds 48 MB.");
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
                              await demoRestoreFiles(d.files);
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
              <Appearance
                current={p.palette || "evergreen"}
                t={t}
                busy={busy}
                onPick={(palette) =>
                  act("preferences", { ...p, palette }, false)
                }
              />
              <section
                className="appearance settings-link-card"
                aria-labelledby="settings-recurring"
              >
                <div>
                  <h3 id="settings-recurring">
                    <Icon name="repeat" size={17} /> {t("Repeating records")}
                  </h3>
                  <p>
                    {state.rules.length
                      ? t("{active} active · {paused} paused")
                          .replace(
                            "{active}",
                            String(state.rules.filter((r) => !r.paused).length),
                          )
                          .replace(
                            "{paused}",
                            String(state.rules.filter((r) => r.paused).length),
                          )
                      : t("Nothing repeats yet")}
                  </p>
                </div>
                <div className="card-actions">
                  <button
                    className="button"
                    onClick={() => {
                      setTarget("");
                      setModal("rule");
                    }}
                  >
                    <Icon name="plus" size={16} />
                    {t("New repeating record")}
                  </button>
                  <button
                    className="button primary"
                    onClick={() => {
                      go("plan");
                      setTimeout(
                        () =>
                          document
                            .getElementById("recurring")
                            ?.scrollIntoView({ block: "start" }),
                        50,
                      );
                    }}
                  >
                    {t("Manage repeating records")}
                  </button>
                </div>
              </section>
              <div className="settings-security">
                <h3>{t("Security & portability")}</h3>
                <p className="muted">
                  {t(
                    mode === "demo"
                      ? "This is isolated synthetic data stored in this browser. Sign in to use your own persistent workspace."
                      : "Your workspace is scoped to your account. Reauthentication is required for backups and replacement.",
                  )}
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
              {mode === "server" ? (
                <SecuritySettings t={t} lang={lang} google={google} />
              ) : (
                <div className="security-preview">
                  <div className="security-preview-head">
                    <span className="privacy-icon">
                      <Icon name="lock" size={20} />
                    </span>
                    <div>
                      <h3>{t("Account security")}</h3>
                      <p className="muted">
                        {t(
                          "These controls protect a real, signed-in workspace. The demo has no account, so they are switched off here.",
                        )}
                      </p>
                    </div>
                  </div>
                  <ul className="security-preview-list">
                    {[
                      [
                        "key",
                        "Password",
                        "Change it any time; other devices are signed out.",
                      ],
                      [
                        "monitor",
                        "Signed-in devices",
                        "See where you are signed in and sign out remotely.",
                      ],
                      [
                        "link",
                        "Sign-in methods",
                        "Use email and password, Google, or both.",
                      ],
                      [
                        "trash",
                        "Delete account and data",
                        "Remove everything from the server in one step.",
                      ],
                    ].map(([icon, name, text]) => (
                      <li key={name}>
                        <Icon name={icon} size={18} />
                        <span>
                          <strong>{t(name)}</strong>
                          <small>{t(text)}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="card-actions">
                    <a className="button primary" href="/signup/">
                      {t("Create your free workspace")}
                    </a>
                    <a className="button" href="/signin/">
                      {t("Sign in")}
                    </a>
                  </div>
                </div>
              )}
            </section>
          )}
          {view === "guide" && (
            <div className="guide-app">
              <GuideContent
                lang={lang}
                onOpen={(target) =>
                  target === "add" ? notification() : go(target)
                }
              />
            </div>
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
            onClick={() => (v === "more" ? setMore(true) : go(v as View))}
            aria-haspopup={v === "more" ? "dialog" : undefined}
            aria-current={view === v ? "page" : undefined}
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
        <MobileMenu
          open={more}
          onClose={() => setMore(false)}
          t={t}
          current={view}
          name={p.name}
          subtitle={
            mode === "demo" ? t("Synthetic demo") : t("Personal workspace")
          }
          language={lang}
          theme={shownTheme}
          onLanguage={() =>
            act(
              "preferences",
              { ...p, language: lang === "en" ? "ar" : "en" },
              false,
            )
          }
          onTheme={() =>
            act(
              "preferences",
              { ...p, theme: shownTheme === "dark" ? "light" : "dark" },
              false,
            )
          }
          onSelect={(id) => go(id as View)}
          items={[
            nav.slice(0, 3).map((v) => ({
              id: v,
              label: t(title(v)),
              hint: t(MENU_HINTS[v]),
              icon: v,
              badge: v === "plan" ? upcoming.length : undefined,
            })),
            nav.slice(3).map((v) => ({
              id: v,
              label: t(pageName(v)),
              hint: t(MENU_HINTS[v]),
              icon: v,
            })),
            [
              {
                id: "guide",
                label: t("Guide & what's new"),
                hint: t("Learn the app step by step"),
                icon: "book",
              },
            ],
          ]}
          footer={
            mode === "demo" ? (
              <div className="mobile-menu-foot">
                <a className="button primary full" href="/signup/">
                  {t("Create your free workspace")}
                </a>
                <a className="button full" href="/welcome/">
                  {t("Back to home")}
                </a>
              </div>
            ) : null
          }
        />
      )}
      {viewer && (
        <AttachmentViewer
          mode={mode === "server" ? "server" : "demo"}
          items={viewer.items}
          start={viewer.index}
          title={viewer.title}
          t={t}
          lang={lang}
          onClose={() => setViewer(null)}
        />
      )}
      {toast && (
        <div role="status" className="toast">
          <Icon name="check" size={18} />
          {toast}
          {undo && (
            <button
              className="toast-action"
              onClick={() => {
                const u = undo;
                setUndo(null);
                setToast("");
                act(u.action, { id: u.id }, false);
              }}
            >
              <Icon name="undo" size={15} />
              {t("Undo")}
            </button>
          )}
        </div>
      )}
      {error && !modal && (
        <Callout
          tone="error"
          className="callout-floating"
          title={t("That didn’t work")}
          onDismiss={() => setError("")}
          dismissLabel={t("Close")}
        >
          {friendly(error)}
        </Callout>
      )}
      {modal && (
        <Modal
          closeLabel={t("Close")}
          title={t(
            modal === "transaction"
              ? editing
                ? "Edit transaction"
                : "Add transaction"
              : modal === "detail"
                ? "Transaction details"
                : modal === "account"
                  ? target
                    ? "Edit account"
                    : "New account"
                  : modal === "category"
                    ? target
                      ? "Edit category"
                      : "New category"
                    : modal === "method"
                      ? target
                        ? "Edit payment method"
                        : "Add payment method"
                      : modal === "adjust"
                        ? "Adjust balance"
                        : modal === "reassign"
                          ? "Move records and archive"
                          : modal === "budget"
                            ? "New budget"
                            : modal === "rule"
                              ? target
                                ? "Edit repeating record"
                                : "New repeating record"
                              : modal === "deleteRule"
                                ? "Delete repeating record"
                                : modal === "onboarding"
                                  ? "Welcome to your workspace"
                                  : "Google Drive",
          )}
          onClose={() => setModal(null)}
          wide={["onboarding", "account", "category", "rule"].includes(modal)}
        >
          <>
            {modal === "transaction" && (
              <TransactionForm
                state={state}
                existing={editing}
                t={t}
                busy={busy}
                mode={mode === "server" ? "server" : "demo"}
                dateText={dateText}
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
                    ...(editing.type === "transfer"
                      ? [[t("To account"), accountName(editing.toAccountId)]]
                      : editing.type === "adjustment" ||
                          editing.type === "opening"
                        ? [
                            [
                              t("Balance change"),
                              t(
                                editing.type === "opening"
                                  ? "Opening balance"
                                  : editing.direction === "decrease"
                                    ? "Decrease"
                                    : "Increase",
                              ),
                            ],
                          ]
                        : [[t("Category"), catName(editing.categoryId)]]),
                    [
                      t("Payment method"),
                      editing.paymentMethodId
                        ? methodName(editing.paymentMethodId)
                        : "—",
                    ],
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
                {(() => {
                  const rule = state.rules.find((r) => r.id === editing.ruleId);
                  return rule ? (
                    <Callout
                      tone="info"
                      compact
                      icon="repeat"
                      title={scheduleText(t, rule)}
                      actions={
                        <button
                          className="button"
                          onClick={() => {
                            setModal(null);
                            go("plan");
                            setTimeout(
                              () =>
                                document
                                  .getElementById("recurring")
                                  ?.scrollIntoView({ block: "start" }),
                              50,
                            );
                          }}
                        >
                          {t("Manage repeating records")}
                        </button>
                      }
                    >
                      {rule.name} ·{" "}
                      {rule.paused
                        ? t("Paused")
                        : (() => {
                            const n = nextDates(rule, current, 1)[0];
                            return n
                              ? `${t("Next")}: ${dateText(n)}`
                              : t("Ended");
                          })()}
                    </Callout>
                  ) : null;
                })()}
                {!!editing.attachments?.length && (
                  <section
                    className="detail-attachments"
                    aria-label={t("Attachments")}
                  >
                    <h4>
                      <Icon name="paperclip" size={15} /> {t("Attachments")}
                    </h4>
                    <AttachmentGallery
                      mode={mode === "server" ? "server" : "demo"}
                      items={editing.attachments}
                      t={t}
                      lang={lang}
                      onOpen={(index) =>
                        setViewer({
                          items: editing.attachments!,
                          index,
                          title: editing.payee || catName(editing.categoryId),
                        })
                      }
                    />
                  </section>
                )}
                <div className="detail-actions">
                  {["opening", "adjustment"].includes(editing.type) && (
                    <p className="muted">
                      {t(
                        "Balance corrections are not edited in place. Move this one to trash and record a new adjustment from Accounts.",
                      )}
                    </p>
                  )}
                  {!editing.trashed &&
                    !["opening", "adjustment"].includes(editing.type) && (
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
                            setEditing({
                              ...editing,
                              id: "",
                              version: 1,
                              ruleId: undefined,
                              attachments: [],
                            });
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
            {modal === "account" && !target && !state.accounts.length && (
              <p className="onboarding-step">
                <span className="pill">{t("Step 2 of 2")}</span>
                {t(
                  "Add the account you use most, such as your cash wallet or bank account, with what is in it today. You can add more later.",
                )}
              </p>
            )}
            {modal === "account" && (
              <AccountForm
                key={target}
                state={state}
                id={target || undefined}
                t={t}
                busy={busy}
                submit={(data) => act("account", data)}
              />
            )}
            {modal === "category" && (
              <CategoryForm
                key={target}
                state={state}
                id={target || undefined}
                type={catTab}
                t={t}
                busy={busy}
                submit={(data) => act("category", data)}
              />
            )}
            {modal === "method" && (
              <MethodForm
                key={target}
                state={state}
                id={target || undefined}
                accountId={activeAccounts[0]?.id}
                t={t}
                busy={busy}
                submit={(data) => act("method", data)}
              />
            )}
            {modal === "adjust" && target && (
              <AdjustForm
                state={state}
                id={target}
                t={t}
                fmt={fmt}
                busy={busy}
                submit={(data) => act("adjustBalance", data)}
              />
            )}
            {modal === "reassign" && target && (
              <ReassignForm
                state={state}
                id={target}
                t={t}
                busy={busy}
                submit={(data) => act("reassignCategory", data)}
              />
            )}
            {modal === "rule" && (
              <RuleForm
                key={target}
                state={state}
                id={target || undefined}
                t={t}
                busy={busy}
                dateText={dateText}
                submit={(data) => act(target ? "editRule" : "rule", data)}
              />
            )}
            {modal === "deleteRule" &&
              target &&
              (() => {
                const rule = state.rules.find((r) => r.id === target);
                if (!rule) return null;
                const posted = state.transactions.filter(
                  (x) => x.ruleId === rule.id,
                ).length;
                return (
                  <div className="entry-form">
                    <Callout tone="warning" title={rule.name}>
                      <p>
                        {t(
                          "Future dates of this schedule will no longer appear or be posted.",
                        )}{" "}
                        {posted > 0 &&
                          t(
                            "The {n} records already posted stay in your history, reports and backups.",
                          ).replace("{n}", String(posted))}
                      </p>
                    </Callout>
                    <div className="card-actions">
                      <button className="button" onClick={() => setModal(null)}>
                        {t("Keep it")}
                      </button>
                      <button
                        className="button danger"
                        disabled={busy}
                        onClick={() => act("deleteRule", { id: rule.id })}
                      >
                        <Icon name="trash" size={16} />
                        {t("Delete repeating record")}
                      </button>
                    </div>
                  </div>
                );
              })()}
            {["budget"].includes(modal) && (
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
                <p className="onboarding-step">
                  <span className="pill">{t("Step 1 of 2")}</span>
                  {t(
                    "Choose your preferences, then add your first account. You can edit your starter categories any time.",
                  )}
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
              <Callout
                tone="error"
                compact
                title={t("That didn’t work")}
                onDismiss={() => setError("")}
                dismissLabel={t("Close")}
              >
                {friendly(error)}
              </Callout>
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
  wide = false,
  closeLabel,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  /** Wider dialog for two-column forms (onboarding preferences, account and category look). */
  wide?: boolean;
  closeLabel: string;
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
      className={"modal" + (wide ? " modal-wide" : "")}
      aria-label={title}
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
        <button
          className="icon-button"
          onClick={onClose}
          aria-label={closeLabel}
        >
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
  mode,
  dateText,
}: {
  state: State;
  existing?: Transaction;
  t: (s: string) => string;
  busy: boolean;
  submit: (data: unknown) => Promise<boolean>;
  mode: "demo" | "server";
  dateText: (d: string) => string;
}) {
  // Newest records first: used for last-used defaults and recent category shortcuts.
  const latest = state.transactions
    .filter((x) => !x.trashed)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const activeAccount = (id?: string) =>
    state.accounts.some((a) => a.id === id && !a.archived) ? id : undefined;
  const [type, setType] = useState<Kind>(
      existing?.type === "opening" ? "adjustment" : existing?.type || "expense",
    ),
    [account, setAccount] = useState(
      existing?.accountId ||
        activeAccount(latest[0]?.accountId) ||
        state.accounts.find((a) => !a.archived)?.id ||
        "",
    ),
    [category, setCategory] = useState(existing?.categoryId || ""),
    [original, setOriginal] = useState(existing?.originalId || ""),
    [formError, setFormError] = useState(""),
    // Duplicates start without files: a file belongs to exactly one record.
    [files, setFiles] = useState<Attachment[]>(
      existing?.id ? existing.attachments || [] : [],
    ),
    [uploading, setUploading] = useState(false),
    // REC-01: a new record does not repeat unless the person chooses a frequency.
    [repeat, setRepeat] = useState<"none" | Rule["unit"]>("none"),
    [repeatEnd, setRepeatEnd] = useState(""),
    [date, setDate] = useState(
      existing?.date || today(state.preferences.timezone),
    );
  const canRepeat =
    (type === "expense" || type === "income") && !existing?.ruleId;
  const canAttach =
    type === "expense" || type === "income" || type === "refund";
  const kind = type === "income" ? "income" : "expense";
  const cats = state.categories.filter((c) => !c.archived && c.type === kind);
  const name = (c: { name: string; nameAr: string }) =>
    state.preferences.language === "ar" ? c.nameAr || c.name : c.name;
  const selected = cats.find((c) => c.id === category);
  const parentId = selected ? selected.parentId || selected.id : "";
  const children = cats.filter((c) => parentId && c.parentId === parentId);
  const catLabel = (c: (typeof cats)[number]) => {
    const parent = c.parentId ? cats.find((p) => p.id === c.parentId) : null;
    return parent ? `${name(parent)} › ${name(c)}` : name(c);
  };
  // The five categories (main or sub) most recently used for this kind of record,
  // topped up with the first main categories for a new workspace.
  const recent: typeof cats = [];
  for (const x of latest)
    if (
      x.type === kind &&
      x.categoryId &&
      !recent.some((c) => c.id === x.categoryId)
    ) {
      const c = cats.find((c) => c.id === x.categoryId);
      if (c) recent.push(c);
      if (recent.length === 5) break;
    }
  for (const c of cats)
    if (
      recent.length < 5 &&
      !c.parentId &&
      !c.id.startsWith("uncategorized") &&
      !recent.includes(c)
    )
      recent.push(c);
  return (
    <form
      className="entry-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || uploading) return;
        setFormError("");
        const f = new FormData(e.currentTarget);
        try {
          const amount = minor(
            String(f.get("amount")),
            state.preferences.currency,
          );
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
              String(f.get("subcategory") || "") ||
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
            attachments: canAttach ? files : [],
            repeat:
              canRepeat && repeat !== "none"
                ? {
                    unit: repeat,
                    interval: 1,
                    end: repeatEnd || undefined,
                    auto: f.get("repeatAuto") === "on",
                  }
                : undefined,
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
            defaultValue={
              existing
                ? plainAmount(existing.amount, state.preferences.currency)
                : ""
            }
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
      {type !== "transfer" && type !== "refund" && (
        <fieldset className="category-field">
          <legend>{t("Category")}</legend>
          {recent.length > 0 && (
            <div className="category-shortcuts" aria-label={t("Recently used")}>
              <span className="shortcut-caption">{t("Recently used")}</span>
              {recent.map((c) => (
                <button
                  className={category === c.id ? "active" : ""}
                  aria-pressed={category === c.id}
                  type="button"
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  style={{ "--cat-color": c.color } as React.CSSProperties}
                >
                  <Icon name={c.icon} size={15} />
                  <bdi>{catLabel(c)}</bdi>
                </button>
              ))}
            </div>
          )}
          <div className="form-grid">
            <label>
              {t("Main category")}
              <select
                name="category"
                value={parentId}
                onChange={(e) => setCategory(e.target.value)}
                required
              >
                <option value="">{t("Choose category")}</option>
                {cats
                  .filter((c) => !c.parentId)
                  .map((c) => (
                    <option value={c.id} key={c.id}>
                      {name(c)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              {t("Subcategory")}
              <select
                name="subcategory"
                value={parentId && category !== parentId ? category : ""}
                onChange={(e) => setCategory(e.target.value || parentId)}
                disabled={!children.length}
              >
                <option value="">
                  {children.length
                    ? t("None (use main category)")
                    : t("No subcategories")}
                </option>
                {children.map((c) => (
                  <option value={c.id} key={c.id}>
                    {name(c)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>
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
            value={date}
            onChange={(e) => setDate(e.target.value)}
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
      ) : null}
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
              .filter(
                (m) =>
                  m.accountId === account &&
                  (!m.archived || m.id === existing?.paymentMethodId),
              )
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
      {canRepeat && (
        <fieldset className="repeat-field">
          <legend>
            <Icon name="repeat" size={16} /> {t("Repeat")}
          </legend>
          <div className="form-grid">
            <label>
              {t("How often")}
              <select
                name="repeat"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value as typeof repeat)}
              >
                <option value="none">{t("Does not repeat")}</option>
                <option value="day">{t("Every day")}</option>
                <option value="week">{t("Every week")}</option>
                <option value="month">{t("Every month")}</option>
                <option value="year">{t("Every year")}</option>
              </select>
            </label>
            {repeat !== "none" && (
              <label>
                {t("Ends")} <small className="muted">· {t("Optional")}</small>
                <input
                  name="repeatEnd"
                  type="date"
                  min={date}
                  value={repeatEnd}
                  onChange={(e) => setRepeatEnd(e.target.value)}
                />
              </label>
            )}
          </div>
          {repeat !== "none" && (
            <>
              <label className="check-row">
                <input type="checkbox" name="repeatAuto" />
                <span>
                  <strong>{t("Post automatically on the due date")}</strong>
                  <small className="muted">
                    {t(
                      "Off: each date waits in Plan for you to confirm or skip it.",
                    )}
                  </small>
                </span>
              </label>
              <p className="schedule-preview" aria-live="polite">
                <Icon name="repeat" size={16} />
                <span>
                  {t("This record is the first one. Next dates")}:{" "}
                  {nextDates(
                    {
                      start: date,
                      unit: repeat,
                      interval: 1,
                      end: repeatEnd || undefined,
                    },
                    date,
                    4,
                  )
                    .slice(1)
                    .map((d) => dateText(d))
                    .join(" · ") || t("None (the schedule has ended)")}
                  {repeat === "month" && Number(date.slice(8)) > 28 && (
                    <> · {t("In shorter months it falls on the last day.")}</>
                  )}
                  {repeat === "year" && date.slice(5) === "02-29" && (
                    <>
                      {" "}
                      ·{" "}
                      {t(
                        "In non-leap years, February 29 falls on February 28.",
                      )}
                    </>
                  )}
                  {" · "}
                  {t("Manage it later in Plan → Repeating records.")}
                </span>
              </p>
            </>
          )}
        </fieldset>
      )}
      {existing?.ruleId && (
        <Callout tone="info" compact icon="repeat">
          {t(
            "This record belongs to a repeating schedule. Edit the schedule in Plan → Repeating records.",
          )}
        </Callout>
      )}
      {canAttach && (
        <AttachmentPicker
          mode={mode}
          value={files}
          onChange={setFiles}
          onBusy={setUploading}
          t={t}
          lang={state.preferences.language}
        />
      )}
      {formError && (
        <Callout tone="error" compact title={t("Please check this")}>
          {t(formError)}
        </Callout>
      )}
      <button
        type="submit"
        className="button primary full save-button"
        disabled={busy || uploading || !state.accounts.length}
      >
        <Icon name="check" size={18} />
        {busy ? t("Saving…") : t("Save transaction")}
      </button>
      {!state.accounts.length && (
        <Callout tone="info" compact>
          {t("Create an account first from Accounts.")}
        </Callout>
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
  const [currency, setCurrency] = useState(p.currency);
  const [confirm, setConfirm] = useState(false);
  const hasRecords =
    state.transactions.length + state.rules.length + state.budgets.length > 0;
  const currencyName = (code: string) => {
    try {
      return (
        new Intl.DisplayNames([p.language], { type: "currency" }).of(code) ||
        code
      );
    } catch {
      return code;
    }
  };
  const changing = currency !== p.currency && hasRecords;
  const [zone, setZone] = useState(p.timezone);
  const zoneGroups = useMemo(() => timeZoneGroups(p.timezone), [p.timezone]);
  const [deviceZone, setDeviceZone] = useState("");
  useEffect(() => {
    try {
      setDeviceZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "");
    } catch {}
  }, []);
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
          currency,
          weekStart: String(f.get("weekStart")),
          ...(changing ? { confirmCurrencyChange: confirm } : {}),
        } as State["preferences"]);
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
          {t("Light or dark")}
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
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              setConfirm(false);
            }}
          >
            {CURRENCY_CODES.map((c) => (
              <option key={c} value={c}>
                {c} · {currencyName(c)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Time zone")}
          <select
            name="timezone"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            required
          >
            {zoneGroups.map(([region, zones]) => (
              <optgroup key={region} label={t(region)}>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {deviceZone && deviceZone !== zone && (
            <button
              type="button"
              className="text-button field-hint"
              onClick={() => setZone(deviceZone)}
            >
              {t("Use this device's time zone")}:{" "}
              <bdi>{zoneLabel(deviceZone)}</bdi>
            </button>
          )}
        </label>
        <label>
          {t("Start of week")}
          <select name="weekStart" defaultValue={p.weekStart}>
            <option value="monday">{t("Monday")}</option>
            <option value="saturday">{t("Saturday")}</option>
            <option value="sunday">{t("Sunday")}</option>
          </select>
        </label>
      </div>
      {changing && (
        <Callout
          tone="warning"
          role="note"
          title={
            <>
              {t("Changing currency from")} <bdi>{p.currency}</bdi> {t("to")}{" "}
              <bdi>{currency}</bdi>
            </>
          }
        >
          <div className="currency-warning-body">
            <p>
              {t(
                "Your existing amounts keep their numbers and are shown in the new currency. Nothing is converted at an exchange rate, so 100 stays 100. Download a backup first if you may want to go back.",
              )}
            </p>
            <label className="check">
              <input
                type="checkbox"
                checked={confirm}
                onChange={(e) => setConfirm(e.target.checked)}
                required
              />
              {t("I understand that amounts are not converted.")}
            </label>
          </div>
        </Callout>
      )}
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
                ? minor(String(f.get("opening")), state.preferences.currency)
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
              amount: minor(
                String(f.get("amount")),
                state.preferences.currency,
              ),
              categoryId: f.get("category") || null,
              month: f.get("month"),
            };
          if (kind === "rule")
            data = {
              name: f.get("name"),
              amount: minor(
                String(f.get("amount")),
                state.preferences.currency,
              ),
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
        <Callout tone="error" compact title={t("Please check this")}>
          {t(error)}
        </Callout>
      )}
      <button className="button primary full" disabled={busy}>
        <Icon name="check" size={17} />
        {t("Save")}
      </button>
    </form>
  );
}
