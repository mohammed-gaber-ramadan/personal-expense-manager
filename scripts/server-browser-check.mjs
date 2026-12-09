import next from "next";
import { createServer } from "node:http";
import { chromium } from "@playwright/test";
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
process.env.DATABASE_PATH = `data/test/browser-${randomBytes(8).toString("hex")}.sqlite`;
process.env.BETTER_AUTH_SECRET =
  "synthetic-browser-test-secret-do-not-use-in-deployment-0000";
process.env.DEPLOYMENT_KEY = "24".repeat(32);
delete process.env.SMTP_HOST;
let handle;
const server = createServer((req, res) =>
  handle ? handle(req, res) : (res.writeHead(503), res.end()),
);
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
process.env.BETTER_AUTH_URL = base;
const app = next({
  dev: false,
  dir: process.cwd(),
  hostname: "127.0.0.1",
  port: server.address().port,
});
let browser;
const evidence = [];
try {
  await app.prepare();
  handle = app.getRequestHandler();
  browser = await chromium.launch({
    headless: true,
    ...(process.platform === "win32" ? { channel: "msedge" } : {}),
  });
  const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    }),
    page = await context.newPage();
  const email = `browser-${randomBytes(6).toString("hex")}@example.test`;
  await page.goto(base + "/signup/");
  await page.locator('input[name="name"]').fill("Browser tester");
  await page.locator('input[name="email"]').fill(email);
  await page
    .locator('input[name="password"]')
    .fill("synthetic-password-for-test-123");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await page.getByRole("status").waitFor();
  const mail = readdirSync("data/mail")
    .map((f) => JSON.parse(readFileSync("data/mail/" + f, "utf8")))
    .find((m) => m.to === email && m.subject === "Verify your email");
  if (!mail) throw Error("Verification email not captured");
  await page.goto(mail.url);
  await page.locator("dialog").waitFor();
  await page
    .getByRole("button", { name: "Save preferences", exact: true })
    .click();
  await page
    .locator("dialog")
    .getByRole("heading", { name: "New account", exact: true })
    .waitFor();
  await page.locator('dialog input[name="name"]').fill("Test cash");
  await page.locator('dialog input[name="opening"]').fill("1000");
  await page
    .locator("dialog")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  try {
    await page.locator("dialog").waitFor({ state: "detached", timeout: 8000 });
  } catch {
    await page.screenshot({
      path: "checks/server-setup-error.png",
      fullPage: true,
    });
    throw Error(
      "Initial account failed: " + (await page.locator("dialog").innerText()),
    );
  }
  await page.locator('.nav-item[aria-label="Accounts"]').click();
  await page.getByRole("button", { name: "New account", exact: true }).click();
  await page.locator('dialog input[name="name"]').fill("Test card");
  await page.locator('dialog select[name="type"]').selectOption("credit");
  await page
    .locator("dialog")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  try {
    await page.locator("dialog").waitFor({ state: "detached", timeout: 8000 });
  } catch {
    await page.screenshot({
      path: "checks/server-setup-error.png",
      fullPage: true,
    });
    throw Error(
      "Card account failed: " + (await page.locator("dialog").innerText()),
    );
  }
  let data = await (await context.request.get(base + "/api/workspace/")).json();
  const cash = data.state.accounts.find((a) => a.name === "Test cash").id,
    card = data.state.accounts.find((a) => a.name === "Test card").id;
  async function add(type, amount, account, category, payee, extra) {
    await page.locator(".add-main").click();
    await page
      .locator(".entry-tabs")
      .getByRole("button", { name: type, exact: true })
      .click();
    await page.locator('input[name="amount"]').fill(amount);
    await page.locator('select[name="account"]').selectOption(account);
    if (category)
      await page.locator('select[name="category"]').selectOption(category);
    if (extra) await extra();
    await page.locator('input[name="payee"]').fill(payee);
    await page
      .getByRole("button", { name: "Save transaction", exact: true })
      .click();
    try {
      await page
        .locator("dialog")
        .waitFor({ state: "detached", timeout: 8000 });
    } catch {
      await page.screenshot({
        path: "checks/server-form-error.png",
        fullPage: true,
      });
      throw Error(
        "Entry " +
          type +
          " failed: " +
          (await page.locator("dialog").innerText()),
      );
    }
  }
  await add("Income", "500", cash, "salary", "Salary");
  await add("Expense", "100", cash, "food", "Groceries");
  await add("Expense", "80", card, "shopping", "Card purchase");
  await add("Transfer", "50", cash, null, "Card repayment", () =>
    page.locator('select[name="toAccount"]').selectOption(card),
  );
  const postedState = await (
    await context.request.get(base + "/api/workspace/")
  ).json();
  const purchaseId = postedState.state.transactions.find(
    (t) => t.payee === "Card purchase",
  ).id;
  await add("Refund", "20", card, null, "Purchase refund", () =>
    page.locator('select[name="original"]').selectOption(purchaseId),
  );
  await page.locator('.nav-item[aria-label="Overview"]').click();
  await page.reload();
  await page.locator(".summary-grid").waitFor();
  data = await (await context.request.get(base + "/api/workspace/")).json();
  const state = data.state,
    posted = state.transactions.filter(
      (t) => !t.trashed && t.status === "posted",
    ),
    sum = (type) =>
      posted.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
  const bal = (id) =>
    posted
      .flatMap((t) => t.entries)
      .filter((e) => e.accountId === id)
      .reduce((s, e) => s + e.amount, 0);
  const actual = {
    cash: bal(cash),
    cardDebt: -bal(card),
    income: sum("income"),
    gross: sum("expense"),
    refunds: sum("refund"),
    netExpenses: sum("expense") - sum("refund"),
    netFlow: sum("income") - sum("expense") + sum("refund"),
  };
  const expected = {
    cash: 135000,
    cardDebt: 1000,
    income: 50000,
    gross: 18000,
    refunds: 2000,
    netExpenses: 16000,
    netFlow: 34000,
  };
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    throw Error("Browser fixture totals mismatch");
  mkdirSync("checks", { recursive: true });
  await page.screenshot({
    path: "checks/server-sanity-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "checks/server-sanity-phone.png",
    fullPage: true,
  });
  evidence.push({
    flow: "Signup, local email verification, onboarding, two accounts, salary, cash purchase, card purchase, repayment, refund, reload",
    passed: true,
    actual,
  });
  writeFileSync(
    "checks/server-browser-report.json",
    JSON.stringify(evidence, null, 2),
  );
} finally {
  await browser?.close();
  server.close();
  await app.close();
}
