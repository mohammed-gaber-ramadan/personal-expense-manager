"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { FlowPoint } from "@/lib/finance";
import { Icon } from "./icon";

type T = (s: string) => string;
type Series = "income" | "expenses" | "flow";

function useWidth<E extends HTMLElement>() {
  const ref = useRef<E>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () =>
      setWidth(Math.max(240, Math.round(el.getBoundingClientRect().width)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** "Nice" axis ticks covering [min, max]. Values are minor units. */
function ticks(min: number, max: number, count = 4) {
  const span = Math.max(1, max - min);
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const lo = Math.floor(min / step) * step,
    hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v));
  return out;
}

/** Smooth path through points (monotone-ish cubic), used for lines and areas. */
function smooth(pts: [number, number][]) {
  if (!pts.length) return "";
  if (pts.length === 1) return `M${pts[0][0]},${pts[0][1]}`;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1],
      [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

/**
 * DASH-01 cash-flow chart: income and net expenses per day, week or month with the net-flow line.
 * Hover, touch or arrow keys show a tooltip; Enter or a click opens the matching records; legend
 * buttons hide or show a series; "Table" gives the same numbers as text.
 */
export function FlowChart({
  points,
  unit,
  fmt,
  lang,
  t,
  label,
  onOpen,
  unitScale = 100,
}: {
  /** Minor units per major unit of the workspace currency (100 for EGP, 1000 for KWD). */
  unitScale?: number;
  points: FlowPoint[];
  unit: "day" | "week" | "month";
  fmt: (n: number) => string;
  lang: string;
  t: T;
  label: (p: FlowPoint) => string;
  onOpen: (p: FlowPoint, kind?: "income" | "expense") => void;
}) {
  const [wrap, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const [mode, setMode] = useState<"bars" | "area">("bars");
  const [hidden, setHidden] = useState<Series[]>([]);
  const [table, setTable] = useState(false);
  const id = useId().replace(/:/g, "");
  const rtl = lang === "ar";
  const height = width < 480 ? 230 : 280;
  const m = { top: 14, bottom: 30, side: width < 480 ? 44 : 56, end: 10 };
  const plotW = width - m.side - m.end,
    plotH = height - m.top - m.bottom;
  const show = (s: Series) => !hidden.includes(s);
  const values = points.flatMap((p) => [
    ...(show("income") ? [p.income] : []),
    ...(show("expenses") ? [p.expenses] : []),
    ...(show("flow") ? [p.flow] : []),
  ]);
  const axis = ticks(Math.min(0, ...values), Math.max(unitScale, ...values));
  const lo = axis[0],
    hi = axis[axis.length - 1];
  const y = (v: number) => m.top + plotH - ((v - lo) / (hi - lo || 1)) * plotH;
  const n = Math.max(1, points.length);
  const band = plotW / n;
  const xStart = rtl ? m.end : m.side;
  const cx = (i: number) => xStart + (rtl ? n - 1 - i : i) * band + band / 2;
  const barW = Math.max(2, Math.min(18, band * 0.32));
  const compact = useMemo(
    () =>
      new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en", {
        notation: "compact",
        maximumFractionDigits: 1,
      }),
    [lang],
  );
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 64))));
  const dateFmt = new Intl.DateTimeFormat(
    lang === "ar" ? "ar-EG" : "en-GB",
    unit === "month"
      ? { month: "short", timeZone: "UTC" }
      : { day: "numeric", month: "short", timeZone: "UTC" },
  );
  const tick = (p: FlowPoint) =>
    dateFmt.format(new Date(p.from + "T12:00:00Z"));
  const zero = y(0);
  const line = (key: "income" | "expenses" | "flow") =>
    points.map((p, i) => [cx(i), y(p[key])] as [number, number]);
  const area = (key: "income" | "expenses") => {
    const pts = line(key);
    if (!pts.length) return "";
    return `${smooth(pts)} L${pts[pts.length - 1][0]},${zero} L${pts[0][0]},${zero} Z`;
  };
  const sum = points.reduce(
    (a, p) => ({
      income: a.income + p.income,
      expenses: a.expenses + p.expenses,
    }),
    { income: 0, expenses: 0 },
  );
  const toggle = (s: Series) =>
    setHidden((h) => (h.includes(s) ? h.filter((x) => x !== s) : [...h, s]));
  const current = active !== null ? points[active] : null;
  const tipLeft =
    active !== null ? Math.min(Math.max(cx(active), 90), width - 90) : 0;

  return (
    <div className="chart-card">
      <div className="chart-toolbar">
        <div
          className="chart-legend-buttons"
          role="group"
          aria-label={t("Show or hide series")}
        >
          {(
            [
              ["income", "Income", "var(--chart-income)"],
              ["expenses", "Expenses", "var(--chart-expense)"],
              ["flow", "Net flow", "var(--chart-flow)"],
            ] as const
          ).map(([s, name, color]) => (
            <button
              key={s}
              type="button"
              aria-pressed={show(s)}
              onClick={() => toggle(s)}
              className={show(s) ? "" : "off"}
            >
              <i
                style={{ background: color }}
                className={s === "flow" ? "line" : ""}
              />
              {t(name)}
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label={t("Chart style")}>
          {(["bars", "area"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={mode === v}
              onClick={() => setMode(v)}
            >
              {t(v === "bars" ? "Bars" : "Area")}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={table}
            onClick={() => setTable(!table)}
          >
            {t("Table")}
          </button>
        </div>
      </div>
      {table ? (
        <div className="report-table-wrap chart-table">
          <table>
            <caption className="sr-only">{t("Income & expenses")}</caption>
            <thead>
              <tr>
                <th>{t("Period")}</th>
                <th>{t("Income")}</th>
                <th>{t("Net expenses")}</th>
                <th>{t("Net flow")}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.from}>
                  <td>
                    <button className="text-button" onClick={() => onOpen(p)}>
                      {label(p)}
                    </button>
                  </td>
                  <td>
                    <bdi>{fmt(p.income)}</bdi>
                  </td>
                  <td>
                    <bdi>{fmt(p.expenses)}</bdi>
                  </td>
                  <td>
                    <bdi>{fmt(p.flow)}</bdi>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          ref={wrap}
          className="flow-chart-v2"
          tabIndex={0}
          role="group"
          aria-roledescription={t("chart")}
          aria-label={`${t("Income & expenses")}: ${t("Income")} ${fmt(sum.income)}, ${t("Net expenses")} ${fmt(sum.expenses)}. ${t("Use arrow keys to move between periods and Enter to open the records.")}`}
          onKeyDown={(e) => {
            const back = rtl ? "ArrowRight" : "ArrowLeft",
              fwd = rtl ? "ArrowLeft" : "ArrowRight";
            if (e.key === fwd || e.key === back) {
              e.preventDefault();
              const step = e.key === fwd ? 1 : -1;
              setActive((a) =>
                a === null
                  ? step > 0
                    ? 0
                    : n - 1
                  : Math.max(0, Math.min(n - 1, a + step)),
              );
            } else if (e.key === "Home") setActive(0);
            else if (e.key === "End") setActive(n - 1);
            else if (e.key === "Enter" && active !== null)
              onOpen(points[active]);
            else if (e.key === "Escape") setActive(null);
          }}
          onBlur={() => setActive(null)}
          onPointerLeave={() => setActive(null)}
        >
          <svg
            width={width}
            height={height}
            aria-hidden="true"
            className={"mode-" + mode}
          >
            <defs>
              {(["income", "expense"] as const).map((k) => (
                <linearGradient
                  key={k}
                  id={`${id}-${k}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0"
                    style={{
                      stopColor: `var(--chart-${k})`,
                      stopOpacity: 0.45,
                    }}
                  />
                  <stop
                    offset="1"
                    style={{
                      stopColor: `var(--chart-${k})`,
                      stopOpacity: 0.02,
                    }}
                  />
                </linearGradient>
              ))}
            </defs>
            {axis.map((v) => (
              <g key={v} className="chart-grid">
                <line
                  x1={m.side * (rtl ? 0 : 1) + (rtl ? m.end : 0)}
                  x2={rtl ? width - m.side : width - m.end}
                  y1={y(v)}
                  y2={y(v)}
                  className={v === 0 ? "zero" : ""}
                />
                <text
                  x={rtl ? width - m.side + 8 : m.side - 8}
                  y={y(v)}
                  dy="0.32em"
                  textAnchor={rtl ? "start" : "end"}
                >
                  {compact.format(v / unitScale)}
                </text>
              </g>
            ))}
            {active !== null && (
              <rect
                className="chart-hover"
                x={cx(active) - band / 2}
                y={m.top}
                width={band}
                height={plotH}
                rx={8}
              />
            )}
            {mode === "bars" ? (
              points.map((p, i) => {
                const pair = show("income") && show("expenses");
                const bars: ["income" | "expenses", number][] = [];
                if (show("income"))
                  bars.push(["income", pair ? -barW / 2 - 1 : 0]);
                if (show("expenses"))
                  bars.push(["expenses", pair ? barW / 2 + 1 : 0]);
                return (
                  <g
                    key={p.from}
                    className={active === null || active === i ? "" : "dim"}
                  >
                    {bars.map(([k, off]) => {
                      const v = p[k];
                      const top = Math.min(y(v), zero),
                        h = Math.abs(zero - y(v));
                      return (
                        <rect
                          key={k}
                          className={"bar bar-" + k}
                          x={cx(i) + (rtl ? -off : off) - barW / 2}
                          y={top}
                          width={barW}
                          height={Math.max(v ? 2 : 0, h)}
                          rx={Math.min(5, barW / 2)}
                        />
                      );
                    })}
                  </g>
                );
              })
            ) : (
              <>
                {show("income") && (
                  <path
                    className="area area-income"
                    d={area("income")}
                    style={{ fill: `url(#${id}-income)` }}
                  />
                )}
                {show("expenses") && (
                  <path
                    className="area area-expense"
                    d={area("expenses")}
                    style={{ fill: `url(#${id}-expense)` }}
                  />
                )}
                {show("income") && (
                  <path
                    className="line line-income"
                    d={smooth(line("income"))}
                  />
                )}
                {show("expenses") && (
                  <path
                    className="line line-expense"
                    d={smooth(line("expenses"))}
                  />
                )}
              </>
            )}
            {show("flow") && (
              <>
                <path className="line line-flow" d={smooth(line("flow"))} />
                {points.map((p, i) => (
                  <circle
                    key={p.from}
                    className={"dot-flow" + (active === i ? " active" : "")}
                    cx={cx(i)}
                    cy={y(p.flow)}
                    r={active === i ? 5 : n > 40 ? 0 : 2.5}
                  />
                ))}
              </>
            )}
            {points.map((p, i) =>
              i % every === 0 ? (
                <text
                  key={p.from}
                  className="chart-x"
                  x={cx(i)}
                  y={height - 10}
                  textAnchor="middle"
                >
                  {tick(p)}
                </text>
              ) : null,
            )}
            {points.map((p, i) => (
              <rect
                key={p.from}
                className="chart-hit"
                x={cx(i) - band / 2}
                y={m.top}
                width={band}
                height={plotH}
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
                onClick={() => onOpen(p)}
              />
            ))}
          </svg>
          {current && (
            <div
              className="chart-tooltip"
              style={{ insetInlineStart: rtl ? width - tipLeft : tipLeft }}
              role="status"
            >
              <strong>{label(current)}</strong>
              {show("income") && (
                <span>
                  <i style={{ background: "var(--chart-income)" }} />
                  {t("Income")} <bdi>{fmt(current.income)}</bdi>
                </span>
              )}
              {show("expenses") && (
                <span>
                  <i style={{ background: "var(--chart-expense)" }} />
                  {t("Net expenses")} <bdi>{fmt(current.expenses)}</bdi>
                </span>
              )}
              {show("flow") && (
                <span>
                  <i
                    className="line"
                    style={{ background: "var(--chart-flow)" }}
                  />
                  {t("Net flow")} <bdi>{fmt(current.flow)}</bdi>
                </span>
              )}
              <small>
                <Icon name="arrow" size={12} />{" "}
                {t("Click or press Enter to see the records")}
              </small>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface DonutItem {
  id: string;
  label: string;
  amount: number;
  color: string;
}

/**
 * Spending by category donut: hovering a slice or its legend row shows that category in the centre;
 * a click opens its records. The legend lists every category (the accessible equivalent).
 */
export function DonutChart({
  items,
  fmt,
  t,
  lang,
  title,
  subtitle,
  onOpen,
}: {
  items: DonutItem[];
  fmt: (n: number) => string;
  t: T;
  lang: string;
  title: string;
  subtitle: string;
  onOpen: (id: string) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const r = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(r);
  }, []);
  const total = items.reduce((s, i) => s + i.amount, 0);
  const size = 220,
    r = 84,
    C = 2 * Math.PI * r;
  const pct = (v: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en", {
      style: "percent",
      maximumFractionDigits: 0,
    }).format(total ? v / total : 0);
  let offset = 0;
  const focus = items.find((i) => i.id === active);
  return (
    <div className="donut-v2">
      <div className="donut-figure">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          width={size}
          height={size}
          aria-hidden="true"
        >
          <circle cx={size / 2} cy={size / 2} r={r} className="donut-track" />
          {items.map((item) => {
            const len = total ? (item.amount / total) * C : 0;
            const gap = items.length > 1 ? Math.min(3, len / 3) : 0;
            const seg = (
              <circle
                key={item.id}
                cx={size / 2}
                cy={size / 2}
                r={r}
                className={
                  "donut-seg" +
                  (active === item.id ? " active" : active ? " dim" : "")
                }
                style={{
                  stroke: item.color,
                  strokeDasharray: `${ready ? Math.max(0, len - gap) : 0} ${C}`,
                  strokeDashoffset: -offset,
                }}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                onPointerEnter={() => setActive(item.id)}
                onPointerLeave={() => setActive(null)}
                onClick={() => onOpen(item.id)}
              />
            );
            offset += len;
            return seg;
          })}
        </svg>
        <div className="donut-label" aria-live="polite">
          <small>{focus ? focus.label : title}</small>
          <strong>
            <bdi>{fmt(focus ? focus.amount : total)}</bdi>
          </strong>
          <span>
            {focus ? pct(focus.amount) + " " + t("of spending") : subtitle}
          </span>
        </div>
      </div>
      {items.length ? (
        <ul className="donut-legend">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={active === item.id ? "active" : ""}
                onMouseEnter={() => setActive(item.id)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(item.id)}
                onBlur={() => setActive(null)}
                onClick={() => onOpen(item.id)}
              >
                <i style={{ background: item.color }} />
                <span>{item.label}</span>
                <strong>
                  <bdi>{fmt(item.amount)}</bdi>
                </strong>
                <small>{pct(item.amount)}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t("Nothing posted in this period.")}</p>
      )}
    </div>
  );
}
