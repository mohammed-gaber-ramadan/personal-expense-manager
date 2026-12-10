import { chromium } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
const root = path.resolve("out"),
  server = createServer((req, res) => {
    let name = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    let file = path.resolve(root, "." + name);
    if (!file.startsWith(root + path.sep) && file !== root) {
      res.writeHead(403);
      return res.end();
    }
    if (name.endsWith("/")) file = path.join(file, "index.html");
    if (!existsSync(file)) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not found");
    }
    res.setHeader(
      "Content-Type",
      file.endsWith(".html")
        ? "text/html"
        : file.endsWith(".js")
          ? "application/javascript"
          : file.endsWith(".css")
            ? "text/css"
            : file.endsWith(".svg")
              ? "image/svg+xml"
              : "application/octet-stream",
    );
    res.end(readFileSync(file));
  });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
  headless: true,
  ...(process.platform === "win32" ? { channel: "msedge" } : {}),
});
mkdirSync("checks", { recursive: true });
const report = [];
try {
  for (const width of (process.env.CHECK_WIDTHS || "320,390,768,1024,1440")
    .split(",")
    .map(Number))
    for (const language of ["en", "ar"])
      for (const theme of ["light", "dark"]) {
        const context = await browser.newContext({
          viewport: { width, height: 1000 },
          colorScheme: theme,
        });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(base + "/?demo=1");
        await page
          .getByRole("heading", { name: "Overview.", exact: true })
          .waitFor();
        if (language === "ar")
          await page
            .getByRole("button", { name: "Change language", exact: true })
            .click();
        if (
          theme === "dark" &&
          (await page.locator("html").getAttribute("data-theme")) !== "dark"
        )
          await page
            .getByRole("button", {
              name: language === "ar" ? "المظهر الداكن" : "Dark theme",
              exact: true,
            })
            .click();
        await page.screenshot({
          path: `checks/overview-${width}-${language}-${theme}.png`,
          fullPage: true,
        });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        );
        const a11y = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze();
        report.push({
          width,
          language,
          theme,
          overflow,
          errors,
          violations: a11y.violations.map((x) => ({
            id: x.id,
            impact: x.impact,
            nodes: x.nodes.map((n) => ({
              target: n.target,
              summary: n.failureSummary,
            })),
          })),
        });
        await context.close();
      }
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  await page.goto(base + "/?demo=1");
  await page.getByRole("heading", { name: "Overview.", exact: true }).waitFor();
  await page.locator(".add-main").click();
  await page.locator('input[name="amount"]').fill("12.34");
  await page.locator('select[name="category"]').selectOption("food");
  await page.locator('input[name="payee"]').fill("Browser persistence check");
  await page
    .getByRole("button", { name: "Save transaction", exact: true })
    .click();
  await page.getByRole("status").waitFor();
  await page.reload();
  await page.locator(".nav-item").filter({ hasText: "Transactions" }).click();
  await page
    .getByRole("textbox", { name: "Search", exact: true })
    .fill("Browser persistence check");
  await page.getByText("Browser persistence check", { exact: true }).waitFor();
  report.push({ flow: "create expense and verify after reload", passed: true });
  writeFileSync("checks/browser-report.json", JSON.stringify(report, null, 2));
  if (
    report.some((r) => r.overflow || r.errors?.length || r.violations?.length)
  )
    throw Error(
      "Browser review has failures; inspect checks/browser-report.json.",
    );
} finally {
  await browser.close();
  server.close();
}
