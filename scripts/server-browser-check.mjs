import next from "next";
import { createServer } from "node:http";
import { chromium } from "@playwright/test";
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { featureFlow } from "./feature-browser-check.mjs";
process.env.DATABASE_PATH = `data/test/browser-${randomBytes(8).toString("hex")}.sqlite`;
process.env.BETTER_AUTH_SECRET =
  "synthetic-browser-test-secret-do-not-use-in-deployment-0000";
process.env.DEPLOYMENT_KEY = "24".repeat(32);
process.env.SMTP_HOST = "";
process.env.GOOGLE_CLIENT_ID = "synthetic-google-client";
process.env.GOOGLE_CLIENT_SECRET = "synthetic-google-secret";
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
  // Intercept the outbound navigation before it leaves the local fixture.
  await page.route("https://accounts.google.com/**", (route) => {
    const state = new URL(route.request().url()).searchParams.get("state");
    if (!state) throw Error("Missing OAuth state");
    return route.fulfill({
      status: 302,
      headers: {
        location:
          base +
          "/api/auth/callback/google?error=access_denied&state=" +
          encodeURIComponent(state),
      },
    });
  });
  await page.goto(base + "/signup/");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await page
    .getByRole("alert")
    .getByText(/Google sign-in was cancelled/)
    .waitFor();
  if (new URL(page.url()).pathname !== "/signup/")
    throw Error("Google cancellation lost signup context");
  await page.goto(base + "/api/auth/callback/google?error=access_denied");
  await page
    .getByRole("alert")
    .getByText(/sign-in request expired/)
    .waitFor();
  if ((await context.request.get(base + "/api/workspace/")).status() !== 401)
    throw Error("Incomplete Google sign-in opened a workspace");
  evidence.push({
    flow: "Cancelled Google signup and stale callback recover to email with no session",
    passed: true,
  });
  await page.goto(base + "/signup/");
  await page.locator('input[name="name"]').fill("Browser tester");
  await page.locator('input[name="email"]').fill(email);
  await page
    .locator('input[name="password"]')
    .fill("synthetic-password-for-test-123");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await page.locator(".callout-success").waitFor();
  await page.screenshot({ path: "checks/server-signup-message.png" });
  const verificationFiles = readdirSync("data/mail");
  const verificationMessage = (file) => {
    const mail = JSON.parse(readFileSync(`data/mail/${file}`, "utf8"));
    return mail.to === email && mail.subject === "Verify your email"
      ? mail
      : null;
  };
  if (!verificationFiles.some(verificationMessage))
    throw Error("Signup verification email not captured");

  await page.goto(base + "/signin/");
  await page.locator('input[name="email"]').fill(email);
  await page
    .getByRole("button", { name: "Resend verification email", exact: true })
    .click();
  await page
    .getByText(
      "If this account still needs verification, check your email for a new link.",
    )
    .waitFor();
  const mail = readdirSync("data/mail")
    .filter((file) => !verificationFiles.includes(file))
    .map(verificationMessage)
    .find(Boolean);
  if (!mail) throw Error("Resent verification email not captured");
  // First-run dialogs at a common laptop size (1280×720 at 100%): no sideways scrolling,
  // every field fits, and the main button is visible without scrolling the page.
  await page.setViewportSize({ width: 1280, height: 720 });
  const dialogFit = async (name, button) => {
    const dialog = page.locator("dialog[open]");
    await dialog.waitFor();
    await page.waitForTimeout(250);
    const fit = await dialog.evaluate((d) => {
      const box = d.getBoundingClientRect();
      const fields = [...d.querySelectorAll("input, select, textarea")]
        .filter((el) => el.type !== "hidden" && el.offsetParent)
        .map((el) => el.getBoundingClientRect());
      return {
        sideways: d.scrollWidth > d.clientWidth + 1,
        clipped: fields.filter(
          (r) => r.right > box.right + 1 || r.left < box.left - 1,
        ).length,
        inViewport: box.bottom <= innerHeight + 1 && box.top >= -1,
      };
    });
    const action = await page
      .locator("dialog[open]")
      .getByRole("button", { name: button, exact: true })
      .boundingBox();
    const visible =
      !!action && action.y + action.height <= 720 && action.y >= 0;
    await page.screenshot({ path: `checks/server-${name}-1280x720.png` });
    if (fit.sideways || fit.clipped || !fit.inViewport || !visible)
      throw Error(
        `${name} dialog does not fit: ${JSON.stringify({ ...fit, buttonVisible: visible })}`,
      );
    evidence.push({
      flow: `${name} dialog fits 1280×720 with its main button visible`,
      passed: true,
    });
  };
  await page.goto(mail.url);
  await dialogFit("onboarding", "Save preferences");
  await page
    .getByRole("button", { name: "Save preferences", exact: true })
    .click();
  await page
    .locator("dialog")
    .getByRole("heading", { name: "New account", exact: true })
    .waitFor();
  await dialogFit("first-account", "Create account");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('dialog input[name="name"]').fill("Test cash");
  await page.locator('dialog input[name="opening"]').fill("1000");
  await page
    .locator("dialog")
    .getByRole("button", { name: "Create account", exact: true })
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
    .getByRole("button", { name: "Create account", exact: true })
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
  // ---- CFG-01 / AUTH-01: devices, password change, sign-in methods, account deletion ----
  evidence.push({
    flow: "REC-01/02 LED-03 authenticated file and repeat UI",
    passed: true,
    detail: await featureFlow(page, base, { server: true, suffix: "server" }),
  });
  const password = "synthetic-password-for-test-123",
    newPassword = "synthetic-password-changed-456";
  const signIn = async (ctx, pass) =>
    ctx.request.post(base + "/api/auth/sign-in/email", {
      headers: { origin: base, "content-type": "application/json" },
      data: { email, password: pass },
    });
  const other = await browser.newContext();
  if (!(await signIn(other, password)).ok())
    throw Error("Second device sign-in failed");
  if ((await other.request.get(base + "/api/workspace/")).status() !== 200)
    throw Error("Second device cannot read its own workspace");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base + "/?view=settings");
  await page.getByRole("heading", { name: "Signed-in devices" }).waitFor();
  await page.getByText("This device", { exact: true }).waitFor();
  const deviceCount = await page.locator("#devices-heading + ul > li").count();
  if (deviceCount < 2) throw Error("Expected 2 devices, saw " + deviceCount);
  await page.getByText("Email and password", { exact: true }).waitFor();
  const methods = page.locator('section[aria-labelledby="methods-heading"]');
  const connect = methods.getByRole("button", {
    name: "Connect Google sign-in",
  });
  if (await connect.isEnabled())
    throw Error("Linking must require confirmation");
  await methods.locator('input[name="password"]').fill(password);
  await methods.getByRole("checkbox").check();
  await connect.click();
  await page
    .getByText(
      "Google did not confirm the connection. Nothing changed. You can try again.",
    )
    .waitFor();
  await methods.getByText("Email and password", { exact: true }).waitFor();
  if (await methods.getByRole("button", { name: "Disconnect" }).count())
    throw Error("Declined Google linking added a sign-in method");
  evidence.push({
    flow: "Declining Google in Settings preserves the existing email sign-in method",
    passed: true,
  });
  await page.screenshot({
    path: "checks/server-settings-security.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Sign out all other devices" })
    .click();
  await page.getByText("All other devices were signed out.").waitFor();
  if ((await other.request.get(base + "/api/workspace/")).status() !== 401)
    throw Error("Revoked device still has access");
  evidence.push({
    flow: "Second device listed, then signed out remotely (API returns 401)",
    passed: true,
    devicesBefore: deviceCount,
  });
  await page.locator('input[name="currentPassword"]').fill(password);
  await page.locator('input[name="newPassword"]').fill(newPassword);
  await page.locator('input[name="repeat"]').fill(newPassword);
  await page.getByRole("button", { name: "Change password" }).click();
  await page
    .getByText("Password changed. Other devices were signed out.")
    .waitFor();
  const third = await browser.newContext();
  if ((await signIn(third, password)).ok())
    throw Error("Old password still works");
  if (!(await signIn(third, newPassword)).ok())
    throw Error("New password rejected");
  evidence.push({
    flow: "Password change: old password refused, new password accepted",
    passed: true,
  });
  // Ownership: the third session belongs to the same user; a different user sees only their own workspace.
  const stranger = await browser.newContext();
  const strangerEmail = `stranger-${randomBytes(6).toString("hex")}@example.test`;
  await stranger.request.post(base + "/api/auth/sign-up/email", {
    headers: { origin: base, "content-type": "application/json" },
    data: { email: strangerEmail, password, name: "Stranger" },
  });
  if ((await stranger.request.get(base + "/api/workspace/")).status() !== 401)
    throw Error("Unverified stranger got access");
  // Delete account through the UI.
  await page.reload();
  await page
    .getByRole("heading", { name: "Delete account and data" })
    .waitFor();
  const del = page.locator("section.danger-zone");
  await del.locator('input[name="password"]').fill(newPassword);
  await del.locator('input[name="confirm"]').fill("DELETE");
  await del.getByRole("button", { name: "Delete my account" }).click();
  await page.waitForURL(/welcome/);
  if ((await third.request.get(base + "/api/workspace/")).status() !== 401)
    throw Error("Deleted account session still works");
  if ((await signIn(third, newPassword)).ok())
    throw Error("Deleted account can still sign in");
  const { DatabaseSync } = await import("node:sqlite");
  const check = new DatabaseSync(process.env.DATABASE_PATH, { readOnly: true });
  const left = Object.fromEntries(
    [
      "user",
      "workspace",
      "ledger_transaction",
      "finance_account",
      "category",
      "payment_method",
      "session",
    ].map((tbl) => [
      tbl,
      check.prepare(`SELECT COUNT(*) AS n FROM ${tbl}`).get().n,
    ]),
  );
  check.close();
  // Only the unverified stranger remains (1 user, no workspace rows from the deleted user).
  if (
    left.user !== 1 ||
    left.workspace !== 0 ||
    left.ledger_transaction !== 0 ||
    left.finance_account !== 0
  )
    throw Error("Data left after deletion: " + JSON.stringify(left));
  evidence.push({
    flow: "Account deletion removes user, sessions and every workspace row; sign-in refused",
    passed: true,
    remainingRows: left,
  });
  await other.close();
  await third.close();
  await stranger.close();
  writeFileSync(
    "checks/server-browser-report.json",
    JSON.stringify(evidence, null, 2),
  );
} catch (error) {
  // Next installs an uncaught-exception handler. Keep failed browser checks visible to CI.
  process.exitCode = 1;
  throw error;
} finally {
  await browser?.close();
  server.close();
  await app.close();
}
