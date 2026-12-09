import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
const args = process.argv.slice(2),
  shot = args.includes("--screenshot")
    ? args[args.indexOf("--screenshot") + 1]
    : null,
  self = args.includes("--self-test")
    ? args[args.indexOf("--self-test") + 1]
    : null,
  root = path.resolve("out");
const server = createServer((req, res) => {
  let file = path.resolve(
    root,
    "." + new URL(req.url, "http://localhost").pathname,
  );
  if (!file.startsWith(root + path.sep) && file !== root) {
    res.writeHead(403);
    return res.end();
  }
  if (!path.extname(file)) file = path.join(file, "index.html");
  if (!existsSync(file)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    file.endsWith(".html")
      ? "text/html"
      : file.endsWith(".js")
        ? "application/javascript"
        : file.endsWith(".css")
          ? "text/css"
          : "application/octet-stream",
  );
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
let browser;
try {
  browser = await chromium.launch({
    headless: !!(shot || self),
    ...(process.platform === "win32" ? { channel: "msedge" } : {}),
  });
  const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      colorScheme: "light",
    }),
    page = await context.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/?demo=1`);
  await page.getByRole("heading", { name: "Overview.", exact: true }).waitFor();
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        function tick() {
          if (++frames >= 120) resolve(true);
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }),
  );
  if (shot) {
    mkdirSync(path.dirname(path.resolve(shot)), { recursive: true });
    await page.screenshot({ path: path.resolve(shot), fullPage: true });
  }
  if (self) {
    const steps = [];
    await page.locator('.nav-item[aria-label="Transactions"]').click();
    steps.push({
      step: "move",
      passed: await page
        .getByRole("heading", { name: "Transactions.", exact: true })
        .isVisible(),
      detail: "Navigated from overview to the transaction ledger.",
    });
    const before = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("pem-demo-v1") || "null"),
    );
    await page.locator(".add-main").click();
    await page.locator('input[name="amount"]').fill("25.50");
    await page.locator('select[name="category"]').selectOption("food");
    await page
      .locator('input[name="payee"]')
      .fill("Synthetic self-test purchase");
    await page
      .getByRole("button", { name: "Save transaction", exact: true })
      .click();
    await page.locator("dialog").waitFor({ state: "detached" });
    await page.reload();
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("pem-demo-v1")),
    );
    const record = saved.transactions.find(
      (t) => t.payee === "Synthetic self-test purchase",
    );
    steps.push({
      step: "act",
      passed:
        record?.amount === 2550 &&
        record.entries.reduce((s, e) => s + e.amount, 0) === 0,
      detail:
        "Saved a 25.50 expense, reloaded, and verified the persisted balanced entries in the isolated demo.",
    });
    await page.locator('.nav-item[aria-label="Overview"]').click();
    steps.push({
      step: "hud",
      passed:
        (await page.locator(".summary-card").count()) === 3 &&
        (await page.locator(".metric-value").first().isVisible()),
      detail: "Income, net expenses and net flow are drawn in the dashboard.",
    });
    mkdirSync(path.dirname(path.resolve(self)), { recursive: true });
    writeFileSync(
      self,
      JSON.stringify(
        {
          version: 1,
          application: "Personal Expense Manager synthetic preview",
          steps,
        },
        null,
        2,
      ),
    );
    if (steps.some((s) => !s.passed)) process.exitCode = 1;
  }
  if (!shot && !self) await new Promise((r) => browser.on("disconnected", r));
} finally {
  await browser?.close();
  server.close();
}
