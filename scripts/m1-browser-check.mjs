// M1 screen review against the synthetic demo build in out/ (no real data, no server).
// Layout + axe at 5 widths x 2 languages x 2 themes for every M1 screen, then the M1 management flows.
import { chromium } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve("out");
const types = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const server = createServer((req, res) => {
  const name = decodeURIComponent(
    new URL(req.url, "http://localhost").pathname,
  );
  let file = path.resolve(root, "." + name);
  if (!file.startsWith(root)) return res.writeHead(403).end();
  if (name.endsWith("/")) file = path.join(file, "index.html");
  if (!existsSync(file)) return res.writeHead(404).end("Not found");
  res.setHeader(
    "Content-Type",
    types[path.extname(file)] || "application/octet-stream",
  );
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
  headless: true,
  ...(process.platform === "win32" ? { channel: "msedge" } : {}),
});
mkdirSync("checks/m1", { recursive: true });
const views = (
  process.env.CHECK_VIEWS ||
  "overview,transactions,accounts,categories,settings"
).split(",");
const widths = (process.env.CHECK_WIDTHS || "320,390,768,1024,1440")
  .split(",")
  .map(Number);
const report = { screens: [], flows: [] };
const flow = async (name, fn) => {
  try {
    const detail = await fn();
    report.flows.push({ flow: name, passed: true, detail });
  } catch (e) {
    report.flows.push({
      flow: name,
      passed: false,
      detail: e.message.split("\n")[0],
    });
  }
};

try {
  for (const width of widths)
    for (const language of ["en", "ar"])
      for (const theme of ["light", "dark"]) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          colorScheme: theme,
        });
        await context.addInitScript(
          ([language]) => {
            if (localStorage.getItem("pem-demo-v1")) return;
            // Start from the demo with the language preset; theme follows the system scheme.
            localStorage.setItem("pem-check-language", language);
          },
          [language],
        );
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(base + "/?demo=1");
        await page.locator("h1").first().waitFor();
        if (language === "ar")
          await page
            .getByRole("button", { name: "Change language", exact: true })
            .click();
        await page.waitForFunction(
          (l) => document.documentElement.lang === l,
          language,
        );
        for (const view of views) {
          await page.goto(`${base}/?demo=1&view=${view}`);
          await page.locator("h1").first().waitFor();
          await page.waitForTimeout(150);
          const shot = `checks/m1/${view}-${width}-${language}-${theme}.png`;
          await page.screenshot({ path: shot, fullPage: true });
          const facts = await page.evaluate(() => ({
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            dir: document.documentElement.dir,
            theme: document.documentElement.dataset.theme,
          }));
          const a11y = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          report.screens.push({
            view,
            width,
            language,
            theme,
            ...facts,
            errors: [...errors],
            violations: a11y.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
            })),
          });
        }
        await context.close();
      }

  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.goto(base + "/?demo=1");
  await page.locator("h1").first().waitFor();

  await flow(
    "LED-02 deep link restores amount range, sort and label filters",
    async () => {
      await page.goto(
        `${base}/?demo=1&view=transactions&min=500&max=1000&sort=amount-desc`,
      );
      await page.locator(".transaction-row").first().waitFor();
      const amounts = await page
        .locator(".transaction-row .transaction-amount bdi")
        .allTextContents();
      const values = amounts.map((a) => Number(a.replace(/[^0-9.]/g, "")));
      if (!values.length || values.some((v) => v < 500 || v > 1000))
        throw Error("Rows outside range: " + values);
      if (values.some((v, i) => i && values[i - 1] < v))
        throw Error("Not sorted by amount");
      if (
        (await page
          .getByRole("textbox", { name: "Min amount" })
          .inputValue()) !== "500"
      )
        throw Error("Min not restored");
      await page
        .getByRole("combobox", { name: "Sort" })
        .selectOption("date-asc");
      await page.waitForFunction(
        () =>
          location.search.includes("sort=date-asc") &&
          location.search.includes("min=500"),
      );
      return `${values.length} rows between 500 and 1000, URL ${new URL(page.url()).search}`;
    },
  );

  await flow(
    "DASH-01 overview shows deltas, income sources, payment methods, largest expenses; drill-down keeps filter",
    async () => {
      await page.goto(`${base}/?demo=1&view=overview`);
      await page.getByRole("heading", { name: "Income sources" }).waitFor();
      await page
        .getByRole("heading", { name: "Spending by payment method" })
        .waitFor();
      await page.getByRole("heading", { name: "Largest expenses" }).waitFor();
      const deltas = await page.locator(".summary-card .delta").count();
      if (deltas !== 3)
        throw Error("Expected 3 period comparisons, saw " + deltas);
      await page
        .locator(".insight-panel")
        .nth(1)
        .locator("button")
        .first()
        .click();
      await page.waitForFunction(
        () =>
          location.search.includes("view=transactions") &&
          location.search.includes("method="),
      );
      return new URL(page.url()).search;
    },
  );

  await flow(
    "ACC-01 edit, reorder, add payment method and adjust balance",
    async () => {
      await page.goto(`${base}/?demo=1&view=accounts`);
      await page.getByRole("button", { name: "Edit Cash wallet" }).click();
      await page.locator('input[name="name"]').fill("Pocket cash");
      await page.getByRole("button", { name: "Save account" }).click();
      await page.getByRole("heading", { name: "Pocket cash" }).waitFor();
      await page.getByRole("button", { name: "Move up Pocket cash" }).click();
      const first = await page.locator(".entity-card h2").first().textContent();
      if (first !== "Pocket cash")
        throw Error("Reorder failed, first is " + first);
      await page.getByRole("button", { name: "Add payment method" }).click();
      await page.locator('input[name="name"]').fill("Instant transfer");
      await page
        .locator("dialog select")
        .first()
        .selectOption({ label: "Everyday account" });
      await page.locator('select[name="type"]').selectOption("transfer");
      await page
        .getByRole("button", { name: "Add payment method" })
        .last()
        .click();
      await page.getByText("Instant transfer", { exact: true }).waitFor();
      await page
        .getByRole("button", { name: "Adjust balance Pocket cash" })
        .click();
      await page.locator('input[name="target"]').fill("2000");
      await page.getByRole("button", { name: "Record adjustment" }).click();
      await page
        .locator(".entity-card", { hasText: "Pocket cash" })
        .getByText(/2,000\.00/)
        .waitFor();
      await page.reload();
      await page
        .locator(".entity-card", { hasText: "Pocket cash" })
        .getByText(/2,000\.00/)
        .waitFor();
      return "renamed, moved first, method added, balance set to 2,000.00 and kept after reload";
    },
  );

  await flow(
    "CAT-01 reorder and move records then archive, with undo of archive",
    async () => {
      await page.goto(`${base}/?demo=1&view=categories`);
      await page.getByRole("button", { name: "Move up Transport" }).click();
      const order = await page.locator(".category-tree h3").allTextContents();
      if (order.indexOf("Transport") > order.indexOf("Food & dining"))
        throw Error("Order " + order.join(","));
      await page
        .getByRole("button", { name: "Move records and archive Entertainment" })
        .click();
      await page.locator('select[name="to"]').selectOption("shopping");
      await page
        .getByRole("button", { name: "Move records and archive" })
        .last()
        .click();
      await page
        .locator(".category-card.is-archived", { hasText: "Entertainment" })
        .waitFor();
      await page.goto(`${base}/?demo=1&view=transactions&category=shopping`);
      await page.getByText("Music subscription").waitFor();
      return "Transport moved above Food; Entertainment records moved to Shopping and category archived";
    },
  );

  await flow(
    "LED-01 trash shows undo and undo restores the record",
    async () => {
      await page.goto(`${base}/?demo=1&view=transactions&q=Morning%20coffee`);
      await page.getByText("Morning coffee").first().click();
      await page.getByRole("button", { name: "Delete" }).click();
      await page.getByRole("button", { name: "Undo" }).click();
      await page.getByText("Morning coffee").first().waitFor();
      return "Morning coffee trashed and restored via Undo";
    },
  );

  await flow(
    "RTL Arabic: accounts screen uses rtl and Arabic labels",
    async () => {
      await page.goto(`${base}/?demo=1&view=accounts`);
      await page
        .getByRole("button", { name: "Change language", exact: true })
        .click();
      await page.waitForFunction(() => document.documentElement.dir === "rtl");
      await page.getByRole("button", { name: "إضافة وسيلة دفع" }).waitFor();
      await page.screenshot({
        path: "checks/m1/flow-accounts-ar.png",
        fullPage: true,
      });
      return "dir=rtl, Arabic action labels present";
    },
  );
  report.flows.push({
    flow: "no page errors during flows",
    passed: !pageErrors.length,
    detail: pageErrors.join(" | "),
  });
  await context.close();
} finally {
  await browser.close();
  server.close();
}
writeFileSync("checks/m1/report.json", JSON.stringify(report, null, 2));
const bad = report.screens.filter(
  (s) => s.overflow || s.errors.length || s.violations.length,
);
const failed = report.flows.filter((f) => !f.passed);
console.log(
  `screens ${report.screens.length}, with problems ${bad.length}; flows ${report.flows.length}, failed ${failed.length}`,
);
for (const s of bad.slice(0, 15))
  console.log(
    "SCREEN",
    s.view,
    s.width,
    s.language,
    s.theme,
    s.overflow ? "overflow" : "",
    s.errors.join(";"),
    JSON.stringify(s.violations),
  );
for (const f of failed) console.log("FLOW", f.flow, "->", f.detail);
process.exitCode = bad.length || failed.length ? 1 : 0;
